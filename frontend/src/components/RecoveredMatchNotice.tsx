import React from 'react';
import './VariantModals.css';

interface RecoveredMatchNoticeProps {
  open: boolean;
  title: string;
  message: string;
  actionLabel: string;
  onResume: () => void;
}

/**
 * Explicit resume after a saved match is restored.
 * It is not the control that starts the next trick.
 */
export const RecoveredMatchNotice: React.FC<RecoveredMatchNoticeProps> = ({
  open,
  title,
  message,
  actionLabel,
  onResume
}) => {
  if (!open) return null;
  return (
    <div className="variant-modal-overlay" data-testid="recovered-match" data-recovery-hold="paused">
      <div
        className="variant-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="recovered-match-title"
        aria-describedby="recovered-match-body"
      >
        <h2 id="recovered-match-title">{title}</h2>
        <p id="recovered-match-body" className="variant-modal-hint">
          {message}
        </p>
        <button
          type="button"
          className="sueca-btn sueca-btn--primary sueca-btn--block"
          data-testid="resume-match"
          onClick={onResume}
        >
          {actionLabel}
        </button>
      </div>
    </div>
  );
};
