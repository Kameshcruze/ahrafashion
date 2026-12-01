import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { useToast } from '../../context/ToastContext';

export function ToastContainer() {
  const { toasts, dismissToast } = useToast();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-label="Notifications"
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2.5rem)] pointer-events-none"
    >
      {toasts.map((toast) => {
        const icon =
          toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-success shrink-0 mt-0.5" aria-hidden="true" />
          ) : toast.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-error shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <Info className="w-4 h-4 text-gold shrink-0 mt-0.5" aria-hidden="true" />
          );

        const borderClass =
          toast.type === 'success'
            ? 'border-success/35'
            : toast.type === 'error'
              ? 'border-error/35'
              : 'border-gold/45';

        return (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto flex items-start gap-3 bg-card border ${borderClass} rounded-[6px] px-4 py-3 shadow-[var(--shadow-dropdown)] text-espresso transition-all duration-200`}
          >
            {icon}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-espresso leading-snug">{toast.title}</p>
              {toast.description && (
                <p className="text-xs text-muted mt-0.5 leading-relaxed">{toast.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label={`Dismiss notification: ${toast.title}`}
              className="p-1 -mr-1 text-muted hover:text-espresso transition-colors rounded-[4px]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
