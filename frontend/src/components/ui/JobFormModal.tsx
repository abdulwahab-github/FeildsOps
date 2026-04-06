import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { jobsApi, usersApi } from '../../services/api';
import { Modal } from '../ui/Modal';
import { Job } from '../../types';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  job?: Job | null;
}

export const JobFormModal: React.FC<Props> = ({ isOpen, onClose, job }) => {
  const qc = useQueryClient();
  const { isAdmin, isClient } = useAuth();
  const isEdit = !!job;

  const [form, setForm] = useState({
    title: '',
    description: '',
    clientId: '',
    technicianId: '',
    scheduledAt: '',
    address: '',
    priority: 'NORMAL',
  });

  useEffect(() => {
    if (job) {
      setForm({
        title: job.title,
        description: job.description,
        clientId: job.client.id,
        technicianId: job.technician?.id || '',
        scheduledAt: job.scheduledAt ? new Date(job.scheduledAt).toISOString().slice(0, 16) : '',
        address: job.address || '',
        priority: job.priority,
      });
    } else {
      setForm({ title: '', description: '', clientId: '', technicianId: '', scheduledAt: '', address: '', priority: 'NORMAL' });
    }
  }, [job, isOpen]);

  const { data: techData } = useQuery({
    queryKey: ['technicians'],
    queryFn: () => usersApi.getTechnicians(),
    enabled: isAdmin,
  });

  const { data: clientData } = useQuery({
    queryKey: ['clients'],
    queryFn: () => usersApi.getClients(),
    enabled: isAdmin,
  });

  const technicians = techData?.data?.data || [];
  const clients = clientData?.data?.data || [];

  const mutation = useMutation({
    mutationFn: (data: Record<string, unknown>) =>
      isEdit ? jobsApi.update(job!.id, data) : jobsApi.create(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['jobs'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success(isEdit ? 'Job updated' : 'Job created');
      onClose();
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Failed to save job');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload: Record<string, unknown> = {
      title: form.title,
      description: form.description,
      address: form.address || undefined,
      priority: form.priority,
      scheduledAt: form.scheduledAt || undefined,
    };
    if (isAdmin) {
      payload.clientId = form.clientId || undefined;
      payload.technicianId = form.technicianId || undefined;
    }
    mutation.mutate(payload);
  };

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={isEdit ? 'Edit Job' : 'Create New Job'} size="lg">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label">Job Title *</label>
          <input className="input" value={form.title} onChange={set('title')} placeholder="e.g. HVAC Repair – Floor 3" required />
        </div>

        <div>
          <label className="label">Description *</label>
          <textarea className="input min-h-[100px] resize-none" value={form.description} onChange={set('description')} placeholder="Describe the work to be done…" required />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Priority</label>
            <select className="input" value={form.priority} onChange={set('priority')}>
              <option value="LOW">Low</option>
              <option value="NORMAL">Normal</option>
              <option value="HIGH">High</option>
              <option value="URGENT">Urgent</option>
            </select>
          </div>

          <div>
            <label className="label">Scheduled Date & Time</label>
            <input type="datetime-local" className="input" value={form.scheduledAt} onChange={set('scheduledAt')} />
          </div>
        </div>

        <div>
          <label className="label">Site Address</label>
          <input className="input" value={form.address} onChange={set('address')} placeholder="123 Main St, City, State" />
        </div>

        {isAdmin && (
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Client *</label>
              <select className="input" value={form.clientId} onChange={set('clientId')} required={!isEdit}>
                <option value="">Select client…</option>
                {clients.map((c: any) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Assign Technician</label>
              <select className="input" value={form.technicianId} onChange={set('technicianId')}>
                <option value="">Unassigned</option>
                {technicians.map((t: any) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </div>
          </div>
        )}

        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" disabled={mutation.isPending} className="btn-primary">
            {mutation.isPending ? 'Saving…' : isEdit ? 'Update Job' : 'Create Job'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
