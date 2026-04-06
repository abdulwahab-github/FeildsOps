import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft, Edit, Trash2, User, Calendar, MapPin, Clock, MessageSquare,
  ChevronDown, UserCheck, UserX, Lock,
} from 'lucide-react';
import { jobsApi, usersApi } from '../services/api';
import { Job, JobStatus, Priority } from '../types';
import { StatusBadge } from '../components/ui/StatusBadge';
import { PriorityBadge } from '../components/ui/PriorityBadge';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { JobFormModal } from '../components/ui/JobFormModal';
import { PageLoader } from '../components/ui/Spinner';
import { useAuth } from '../context/AuthContext';
import { format, formatDistanceToNow } from 'date-fns';
import toast from 'react-hot-toast';

const TECHNICIAN_STATUSES: JobStatus[] = ['IN_PROGRESS', 'ON_HOLD', 'COMPLETED'];
const ADMIN_STATUSES: JobStatus[] = ['PENDING', 'ASSIGNED', 'IN_PROGRESS', 'ON_HOLD', 'COMPLETED', 'CANCELLED'];

export const JobDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { isAdmin, isTechnician, user } = useAuth();

  const [showEdit, setShowEdit] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [showAssign, setShowAssign] = useState(false);
  const [showStatusMenu, setShowStatusMenu] = useState(false);
  const [noteContent, setNoteContent] = useState('');
  const [isInternal, setIsInternal] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['job', id],
    queryFn: () => jobsApi.get(id!),
  });

  const { data: techData } = useQuery({
    queryKey: ['technicians'],
    queryFn: () => usersApi.getTechnicians(),
    enabled: isAdmin,
  });

  const job: Job | undefined = data?.data?.data;
  const technicians = techData?.data?.data || [];

  const [selectedTech, setSelectedTech] = useState('');

  const statusMutation = useMutation({
    mutationFn: (status: string) => jobsApi.updateStatus(id!, status),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['job', id] }); qc.invalidateQueries({ queryKey: ['jobs'] }); toast.success('Status updated'); setShowStatusMenu(false); },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed'),
  });

  const assignMutation = useMutation({
    mutationFn: (techId: string) => jobsApi.assign(id!, techId),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['job', id] }); qc.invalidateQueries({ queryKey: ['jobs'] }); toast.success('Job assigned'); setShowAssign(false); },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed'),
  });

  const unassignMutation = useMutation({
    mutationFn: () => jobsApi.unassign(id!),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['job', id] }); toast.success('Job unassigned'); },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed'),
  });

  const deleteMutation = useMutation({
    mutationFn: () => jobsApi.delete(id!),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['jobs'] }); toast.success('Job deleted'); navigate('/jobs'); },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed'),
  });

  const noteMutation = useMutation({
    mutationFn: () => jobsApi.addNote(id!, noteContent, isInternal),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['job', id] }); setNoteContent(''); toast.success('Note added'); },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed'),
  });

  if (isLoading) return <PageLoader />;
  if (!job) return <div className="card p-8 text-center text-slate-500">Job not found.</div>;

  const allowedStatuses = isTechnician ? TECHNICIAN_STATUSES : ADMIN_STATUSES;
  const canChangeStatus = isAdmin || (isTechnician && job.technician?.id === user?.id);
  const canAddNote = isAdmin || (isTechnician && job.technician?.id === user?.id) || job.client.id === user?.id;

  return (
    <div className="animate-fade-in max-w-4xl">
      {/* Back button */}
      <button onClick={() => navigate('/jobs')} className="btn-ghost mb-6 -ml-2">
        <ArrowLeft className="w-4 h-4" /> Back to Jobs
      </button>

      {/* Header */}
      <div className="card p-6 mb-6">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <StatusBadge status={job.status as JobStatus} />
              <PriorityBadge priority={job.priority as Priority} />
            </div>
            <h1 className="text-xl font-bold text-slate-900 mb-1">{job.title}</h1>
            <p className="text-sm text-slate-500">
              Created {formatDistanceToNow(new Date(job.createdAt), { addSuffix: true })} by {job.createdBy.name}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            {canChangeStatus && (
              <div className="relative">
                <button onClick={() => setShowStatusMenu(!showStatusMenu)} className="btn-secondary">
                  Update Status <ChevronDown className="w-3.5 h-3.5" />
                </button>
                {showStatusMenu && (
                  <div className="absolute right-0 top-full mt-1 w-48 bg-white rounded-xl border border-slate-200 shadow-card-hover z-20 overflow-hidden animate-fade-in">
                    {allowedStatuses.filter(s => s !== job.status).map((s) => (
                      <button
                        key={s}
                        onClick={() => statusMutation.mutate(s)}
                        disabled={statusMutation.isPending}
                        className="w-full text-left px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                      >
                        <StatusBadge status={s} size="sm" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            {isAdmin && (
              <>
                <button onClick={() => setShowEdit(true)} className="btn-secondary"><Edit className="w-4 h-4" /></button>
                <button onClick={() => setShowDelete(true)} className="btn-danger"><Trash2 className="w-4 h-4" /></button>
              </>
            )}
          </div>
        </div>

        <p className="text-sm text-slate-700 leading-relaxed mb-6">{job.description}</p>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <InfoItem icon={<User className="w-4 h-4" />} label="Client" value={job.client.name} />
          <InfoItem icon={<UserCheck className="w-4 h-4" />} label="Technician" value={job.technician?.name || 'Unassigned'} muted={!job.technician} />
          {job.scheduledAt && <InfoItem icon={<Calendar className="w-4 h-4" />} label="Scheduled" value={format(new Date(job.scheduledAt), 'MMM d, yyyy h:mm a')} />}
          {job.address && <InfoItem icon={<MapPin className="w-4 h-4" />} label="Location" value={job.address} />}
          {job.completedAt && <InfoItem icon={<Clock className="w-4 h-4" />} label="Completed" value={format(new Date(job.completedAt), 'MMM d, yyyy')} />}
        </div>

        {/* Assignment controls */}
        {isAdmin && (
          <div className="flex gap-2 mt-5 pt-4 border-t border-slate-100">
            <button onClick={() => setShowAssign(true)} className="btn-secondary text-xs">
              <UserCheck className="w-3.5 h-3.5" /> {job.technician ? 'Reassign' : 'Assign'} Technician
            </button>
            {job.technician && (
              <button onClick={() => unassignMutation.mutate()} disabled={unassignMutation.isPending} className="btn-ghost text-xs text-red-500 hover:text-red-600 hover:bg-red-50">
                <UserX className="w-3.5 h-3.5" /> Unassign
              </button>
            )}
          </div>
        )}
      </div>

      {/* Notes */}
      <div className="card overflow-hidden mb-6">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-slate-400" />
          <h2 className="font-semibold text-slate-800">Notes & Updates</h2>
          <span className="text-xs text-slate-400 ml-auto">{job.notes?.length || 0} note{job.notes?.length !== 1 ? 's' : ''}</span>
        </div>

        <div className="divide-y divide-slate-50">
          {!job.notes?.length && (
            <p className="text-sm text-slate-400 px-6 py-6">No notes yet. Add the first one below.</p>
          )}
          {job.notes?.map((note) => (
            <div key={note.id} className={`px-6 py-4 ${note.isInternal ? 'bg-amber-50/50' : ''}`}>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-full bg-brand-100 flex items-center justify-center text-brand-700 text-xs font-bold">
                    {note.author.name.charAt(0)}
                  </div>
                  <span className="text-sm font-medium text-slate-700">{note.author.name}</span>
                  <span className="text-xs text-slate-400 capitalize">({note.author.role.toLowerCase()})</span>
                  {note.isInternal && (
                    <span className="flex items-center gap-1 text-xs text-amber-600 bg-amber-100 px-1.5 py-0.5 rounded-full">
                      <Lock className="w-2.5 h-2.5" /> Internal
                    </span>
                  )}
                </div>
                <span className="text-xs text-slate-400">{formatDistanceToNow(new Date(note.createdAt), { addSuffix: true })}</span>
              </div>
              <p className="text-sm text-slate-700 leading-relaxed pl-8">{note.content}</p>
            </div>
          ))}
        </div>

        {/* Add note */}
        {canAddNote && (
          <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/50">
            <textarea
              className="input resize-none mb-3"
              rows={3}
              placeholder="Add a note or update…"
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
            />
            <div className="flex items-center justify-between">
              {(isAdmin || isTechnician) && (
                <label className="flex items-center gap-2 text-sm text-slate-600 cursor-pointer">
                  <input type="checkbox" checked={isInternal} onChange={(e) => setIsInternal(e.target.checked)} className="rounded" />
                  <Lock className="w-3.5 h-3.5" />
                  Internal note (hidden from client)
                </label>
              )}
              <button
                onClick={() => noteMutation.mutate()}
                disabled={!noteContent.trim() || noteMutation.isPending}
                className="btn-primary ml-auto"
              >
                {noteMutation.isPending ? 'Adding…' : 'Add Note'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modals */}
      <JobFormModal isOpen={showEdit} onClose={() => setShowEdit(false)} job={job} />

      <ConfirmDialog
        isOpen={showDelete}
        onClose={() => setShowDelete(false)}
        onConfirm={() => deleteMutation.mutate()}
        isLoading={deleteMutation.isPending}
        title="Delete Job"
        message={`Are you sure you want to delete "${job.title}"? This action cannot be undone.`}
        confirmLabel="Delete Job"
      />

      <Modal isOpen={showAssign} onClose={() => setShowAssign(false)} title="Assign Technician" size="sm">
        <div className="space-y-4">
          <div>
            <label className="label">Select Technician</label>
            <select className="input" value={selectedTech} onChange={(e) => setSelectedTech(e.target.value)}>
              <option value="">Choose a technician…</option>
              {technicians.map((t: any) => (
                <option key={t.id} value={t.id}>{t.name} – {t.email}</option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-3">
            <button onClick={() => setShowAssign(false)} className="btn-secondary">Cancel</button>
            <button onClick={() => assignMutation.mutate(selectedTech)} disabled={!selectedTech || assignMutation.isPending} className="btn-primary">
              {assignMutation.isPending ? 'Assigning…' : 'Assign'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

const InfoItem: React.FC<{ icon: React.ReactNode; label: string; value: string; muted?: boolean }> = ({ icon, label, value, muted }) => (
  <div className="flex items-start gap-2">
    <div className="text-slate-400 mt-0.5">{icon}</div>
    <div>
      <p className="text-xs text-slate-400 mb-0.5">{label}</p>
      <p className={`text-sm font-medium ${muted ? 'text-slate-400 italic' : 'text-slate-800'}`}>{value}</p>
    </div>
  </div>
);
