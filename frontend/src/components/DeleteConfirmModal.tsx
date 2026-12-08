import React, { useEffect, useRef } from 'react';
import { Equipment } from '../types/equipment';
import { AlertIcon, CloseIcon } from './Icons';

interface DeleteConfirmModalProps {
  target: Equipment | null;
  onCancel: () => void;
  onConfirm: (item: Equipment) => void;
}

export const DeleteConfirmModal: React.FC<DeleteConfirmModalProps> = ({
  target,
  onCancel,
  onConfirm,
}) => {
  const cancelBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!target) return;
    const timer = window.setTimeout(() => {
      cancelBtnRef.current?.focus();
    }, 0);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [target, onCancel]);

  if (!target) return null;

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div
        className="modal-panel modal-confirm"
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-modal-title"
        aria-describedby="delete-modal-desc"
      >
        <div className="modal-header">
          <div className="confirm-title-wrap">
            <span className="danger-icon-badge">
              <AlertIcon className="icon" />
            </span>
            <h2 id="delete-modal-title">Confirm Equipment Deletion</h2>
          </div>
          <button
            type="button"
            className="btn-icon"
            onClick={onCancel}
            aria-label="Close confirmation modal"
          >
            <CloseIcon className="icon" />
          </button>
        </div>

        <p id="delete-modal-desc" className="confirm-copy">
          Are you sure you want to permanently remove{' '}
          <strong>{target.name}</strong>? This action cannot be undone.
        </p>

        <dl className="confirm-details">
          <div>
            <dt>Equipment ID</dt>
            <dd>
              <code>{target.id}</code>
            </dd>
          </div>
          <div>
            <dt>Serial Number</dt>
            <dd>
              <code>{target.serialNumber}</code>
            </dd>
          </div>
          <div>
            <dt>Location</dt>
            <dd>{target.location}</dd>
          </div>
        </dl>

        <div className="modal-actions">
          <button
            ref={cancelBtnRef}
            type="button"
            className="btn btn-secondary"
            onClick={onCancel}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => onConfirm(target)}
          >
            Delete Equipment
          </button>
        </div>
      </div>
    </div>
  );
};
