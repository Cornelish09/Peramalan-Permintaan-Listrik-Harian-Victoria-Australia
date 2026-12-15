import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
}

export function ModalDialog({ open, onClose, title, subtitle, children }: ModalDialogProps) {
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      prev?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div
      className="overlay-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="overlay-dialog">
        <div className="overlay-head">
          <div>
            <h2 className="overlay-title">{title}</h2>
            {subtitle && (
              <div style={{ fontSize: 13.5, color: 'var(--muted)', marginTop: 2 }}>{subtitle}</div>
            )}
          </div>
          <button
            ref={closeRef}
            type="button"
            className="tb-btn tb-btn-icon"
            onClick={onClose}
            aria-label="Tutup jendela"
          >
            <X size={18} />
          </button>
        </div>
        <div className="overlay-body">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
