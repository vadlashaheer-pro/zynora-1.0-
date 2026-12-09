import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}

export function Modal({
  open,
  onClose,
  title,
  description,
  maxWidthClass = 'max-w-lg',
  children,
}: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#03040A]/78"
      role="dialog"
      aria-modal="true"
      aria-labelledby="zynora-modal-title"
      onClick={onClose}
    >
      <div
        className={`w-full ${maxWidthClass} rounded-2xl bg-[#0F1325] border border-white/[0.11] shadow-[0_24px_80px_rgba(0,0,0,0.65)] overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-white/[0.08]">
          <div>
            <h2
              id="zynora-modal-title"
              className="font-display text-lg font-semibold text-white"
            >
              {title}
            </h2>
            {description && (
              <p className="mt-1 text-sm text-[#9AA5C4]">{description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="min-w-[38px] min-h-[38px] inline-flex items-center justify-center rounded-lg text-[#9AA5C4] hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 max-h-[78vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}
