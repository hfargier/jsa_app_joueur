import { useEffect } from 'react';
import './ConfirmModal.css';

interface ConfirmModalProps {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmModal({
  title,
  message,
  confirmLabel = 'Confirmer',
  cancelLabel  = 'Annuler',
  danger       = false,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  // Fermer sur Échap
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onCancel(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onCancel]);

  return (
    <div className="cm-overlay" onClick={onCancel}>
      <div className="cm-box" onClick={e => e.stopPropagation()}>
        <p className="cm-title">{title}</p>
        {message && <p className="cm-message">{message}</p>}
        <div className="cm-actions">
          <button className="cm-btn cm-btn--cancel" onClick={onCancel}>
            {cancelLabel}
          </button>
          <button
            className={`cm-btn ${danger ? 'cm-btn--danger' : 'cm-btn--confirm'}`}
            onClick={onConfirm}
            autoFocus
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
