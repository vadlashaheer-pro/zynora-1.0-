import { X } from 'lucide-react';
import { useZynora } from '../../context/ZynoraContext';

export function ToastContainer() {
  const { toasts, dismissToast } = useZynora();
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-20 lg:bottom-6 right-4 lg:right-6 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto flex items-center justify-between gap-3 rounded-xl bg-[#12162A] border border-white/[0.14] px-4 py-3 text-sm text-[#EEF2FF] shadow-[0_14px_40px_rgba(0,0,0,0.5)]"
        >
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            aria-label="Dismiss notification"
            className="text-[#8B96B5] hover:text-white transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
