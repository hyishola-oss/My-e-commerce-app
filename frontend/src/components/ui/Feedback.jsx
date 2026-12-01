import { AlertCircle, CheckCircle2, Info, Loader2, X } from 'lucide-react';
import { useToastStore } from '../../store/toastStore';

export const Spinner = ({ className = 'h-6 w-6' }) => <Loader2 className={`animate-spin text-brand-700 ${className}`} aria-label="Loading" />;

export const PageSpinner = () => (
  <div className="flex min-h-[40vh] items-center justify-center"><Spinner className="h-8 w-8" /></div>
);

export function EmptyState({ icon: Icon, title, text, action }) {
  return (
    <div className="flex flex-col items-center px-4 py-16 text-center">
      {Icon && <div className="mb-4 rounded-full bg-brand-50 p-4 text-brand-700"><Icon className="h-8 w-8" /></div>}
      <h2 className="text-lg font-semibold">{title}</h2>
      {text && <p className="mt-1 max-w-md text-sm text-slate-500">{text}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function ErrorBox({ error, onRetry }) {
  return (
    <div role="alert" className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
      <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
      <div className="flex-1">
        <p>{error?.message ?? 'Something went wrong.'}</p>
        {onRetry && <button onClick={onRetry} className="mt-1 font-semibold underline">Try again</button>}
      </div>
    </div>
  );
}

export function Alert({ type = 'info', children }) {
  const styles = {
    info: 'border-blue-200 bg-blue-50 text-blue-900',
    success: 'border-brand-200 bg-brand-50 text-brand-900',
    error: 'border-red-200 bg-red-50 text-red-800',
    warning: 'border-amber-200 bg-amber-50 text-amber-900',
  };
  const Icon = type === 'success' ? CheckCircle2 : type === 'info' ? Info : AlertCircle;
  return (
    <div role={type === 'error' ? 'alert' : 'status'} className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-sm ${styles[type]}`}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" /><div>{children}</div>
    </div>
  );
}

// Toasts appear top-center on phones, bottom-right on larger screens.
export function Toaster() {
  const toasts = useToastStore((s) => s.toasts);
  const dismiss = useToastStore((s) => s.dismiss);
  const color = { success: 'bg-brand-800', error: 'bg-red-700', info: 'bg-slate-800' };
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-4 z-[100] flex flex-col items-center gap-2 px-4 sm:inset-x-auto sm:bottom-6 sm:right-6 sm:top-auto sm:items-end">
      {toasts.map((t) => (
        <div key={t.id} className={`pointer-events-auto flex max-w-sm animate-fade-in items-start gap-3 rounded-xl px-4 py-3 text-sm text-white shadow-lg ${color[t.type]}`}>
          <span className="flex-1">{t.message}</span>
          <button onClick={() => dismiss(t.id)} aria-label="Dismiss" className="opacity-70 hover:opacity-100"><X className="h-4 w-4" /></button>
        </div>
      ))}
    </div>
  );
}
