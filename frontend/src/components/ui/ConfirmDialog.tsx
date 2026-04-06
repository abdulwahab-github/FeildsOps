import { AlertTriangle } from 'lucide-react';
import { Modal } from './Modal';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  isLoading?: boolean;
  variant?: 'danger' | 'warning';
}

export const ConfirmDialog: React.FC<Props> = ({
  isOpen, onClose, onConfirm, title, message,
  confirmLabel = 'Confirm', isLoading, variant = 'danger',
}) => (
  <Modal isOpen={isOpen} onClose={onClose} title={title} size="sm">
    <div className="flex gap-3 mb-6">
      <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${variant === 'danger' ? 'bg-red-100' : 'bg-amber-100'}`}>
        <AlertTriangle className={`w-5 h-5 ${variant === 'danger' ? 'text-red-600' : 'text-amber-600'}`} />
      </div>
      <p className="text-sm text-slate-600 mt-2">{message}</p>
    </div>
    <div className="flex gap-3 justify-end">
      <button onClick={onClose} className="btn-secondary">Cancel</button>
      <button
        onClick={onConfirm}
        disabled={isLoading}
        className={variant === 'danger' ? 'btn-danger' : 'btn btn-warning bg-amber-600 text-white hover:bg-amber-700'}
      >
        {isLoading ? 'Processing…' : confirmLabel}
      </button>
    </div>
  </Modal>
);
