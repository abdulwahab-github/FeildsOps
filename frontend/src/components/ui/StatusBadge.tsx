import { JobStatus, STATUS_CONFIG } from '../../types';

interface Props {
  status: JobStatus;
  size?: 'sm' | 'md';
}

export const StatusBadge: React.FC<Props> = ({ status, size = 'md' }) => {
  const cfg = STATUS_CONFIG[status];
  return (
    <span className={`badge border ${cfg.bg} ${cfg.color} ${size === 'sm' ? 'text-xs px-2 py-0.5' : ''}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
};
