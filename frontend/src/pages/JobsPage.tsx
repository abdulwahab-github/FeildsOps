import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Plus, Search, Filter, Briefcase, Calendar, MapPin, User } from 'lucide-react';
import { jobsApi } from '../services/api';
import { Job, JobStatus, Priority } from '../types';
import { StatusBadge } from '../components/ui/StatusBadge';
import { PriorityBadge } from '../components/ui/PriorityBadge';
import { PageLoader } from '../components/ui/Spinner';
import { EmptyState } from '../components/ui/EmptyState';
import { JobFormModal } from '../components/ui/JobFormModal';
import { useAuth } from '../context/AuthContext';
import { formatDistanceToNow, format } from 'date-fns';

export const JobsPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { isAdmin, isTechnician } = useAuth();

  const [showCreate, setShowCreate] = useState(false);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState(searchParams.get('status') || '');
  const [priority, setPriority] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['jobs', { search, status, priority, page }],
    queryFn: () => jobsApi.list({ search: search || undefined, status: status || undefined, priority: priority || undefined, page, limit: 20 }),
  });

  const jobs: Job[] = data?.data?.data || [];
  const pagination = data?.data?.pagination;

  const canCreate = isAdmin || true; // Clients can also create jobs

  return (
    <div className="animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="page-title">Jobs</h1>
          <p className="text-slate-500 mt-1 text-sm">
            {pagination ? `${pagination.total} total job${pagination.total !== 1 ? 's' : ''}` : ''}
          </p>
        </div>
        {canCreate && (
          <button onClick={() => setShowCreate(true)} className="btn-primary">
            <Plus className="w-4 h-4" /> New Job
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="card p-4 mb-6 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            className="input pl-9"
            placeholder="Search jobs…"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          />
        </div>

        <select className="input w-auto" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">All Statuses</option>
          <option value="PENDING">Pending</option>
          <option value="ASSIGNED">Assigned</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="ON_HOLD">On Hold</option>
          <option value="COMPLETED">Completed</option>
          <option value="CANCELLED">Cancelled</option>
        </select>

        <select className="input w-auto" value={priority} onChange={(e) => { setPriority(e.target.value); setPage(1); }}>
          <option value="">All Priorities</option>
          <option value="LOW">Low</option>
          <option value="NORMAL">Normal</option>
          <option value="HIGH">High</option>
          <option value="URGENT">Urgent</option>
        </select>
      </div>

      {/* Jobs List */}
      {isLoading ? (
        <PageLoader />
      ) : jobs.length === 0 ? (
        <EmptyState
          icon={Briefcase}
          title="No jobs found"
          description="Try adjusting your filters or create a new job."
          action={canCreate ? <button onClick={() => setShowCreate(true)} className="btn-primary"><Plus className="w-4 h-4" /> Create Job</button> : undefined}
        />
      ) : (
        <div className="space-y-3">
          {jobs.map((job) => (
            <div
              key={job.id}
              onClick={() => navigate(`/jobs/${job.id}`)}
              className="card p-5 cursor-pointer hover:shadow-card-hover transition-all duration-200 hover:-translate-y-0.5"
            >
              <div className="flex items-start gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1.5">
                    <h3 className="text-sm font-semibold text-slate-900">{job.title}</h3>
                    <StatusBadge status={job.status as JobStatus} size="sm" />
                    <PriorityBadge priority={job.priority as Priority} />
                  </div>

                  <p className="text-sm text-slate-500 line-clamp-1 mb-3">{job.description}</p>

                  <div className="flex flex-wrap gap-4 text-xs text-slate-400">
                    <span className="flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5" />
                      Client: <span className="text-slate-600 font-medium">{job.client.name}</span>
                    </span>
                    {job.technician && (
                      <span className="flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5" />
                        Tech: <span className="text-slate-600 font-medium">{job.technician.name}</span>
                      </span>
                    )}
                    {job.scheduledAt && (
                      <span className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5" />
                        {format(new Date(job.scheduledAt), 'MMM d, yyyy')}
                      </span>
                    )}
                    {job.address && (
                      <span className="flex items-center gap-1.5 truncate max-w-xs">
                        <MapPin className="w-3.5 h-3.5 flex-shrink-0" />
                        <span className="truncate">{job.address}</span>
                      </span>
                    )}
                  </div>
                </div>

                <div className="text-right text-xs text-slate-400 flex-shrink-0">
                  <p>{formatDistanceToNow(new Date(job.createdAt), { addSuffix: true })}</p>
                  {job._count && <p className="mt-1">{job._count.notes} note{job._count.notes !== 1 ? 's' : ''}</p>}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 mt-6">
          <button onClick={() => setPage(p => p - 1)} disabled={!pagination.hasPrev} className="btn-secondary px-3">← Prev</button>
          <span className="text-sm text-slate-600">Page {pagination.page} of {pagination.totalPages}</span>
          <button onClick={() => setPage(p => p + 1)} disabled={!pagination.hasNext} className="btn-secondary px-3">Next →</button>
        </div>
      )}

      <JobFormModal isOpen={showCreate} onClose={() => setShowCreate(false)} />
    </div>
  );
};
