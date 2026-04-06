import { Priority, PRIORITY_CONFIG } from '../../types';

interface Props { priority: Priority }

export const PriorityBadge: React.FC<Props> = ({ priority }) => {
  const cfg = PRIORITY_CONFIG[priority];
  return (
    <span className={`badge ${cfg.bg} ${cfg.color}`}>
      {cfg.label}
    </span>
  );
};
