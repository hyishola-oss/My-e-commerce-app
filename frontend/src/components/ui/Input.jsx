import { forwardRef, useId } from 'react';

const Input = forwardRef(function Input({ label, error, hint, className = '', right, ...props }, ref) {
  const id = useId();
  return (
    <div className={className}>
      {label && <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-slate-700">{label}</label>}
      <div className="relative">
        <input
          ref={ref}
          id={id}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-err` : hint ? `${id}-hint` : undefined}
          className={`h-11 w-full rounded-xl border bg-white px-3.5 text-sm outline-none transition placeholder:text-slate-400 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20 disabled:bg-slate-50 ${error ? 'border-red-400' : 'border-slate-300'} ${right ? 'pr-11' : ''}`}
          {...props}
        />
        {right && <div className="absolute inset-y-0 right-0 flex items-center pr-2">{right}</div>}
      </div>
      {error ? <p id={`${id}-err`} role="alert" className="mt-1 text-xs text-red-600">{error}</p>
        : hint ? <p id={`${id}-hint`} className="mt-1 text-xs text-slate-500">{hint}</p> : null}
    </div>
  );
});
export default Input;

export function Select({ label, error, className = '', children, ...props }) {
  const id = useId();
  return (
    <div className={className}>
      {label && <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-slate-700">{label}</label>}
      <select id={id} className={`h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20 ${error ? 'border-red-400' : 'border-slate-300'}`} {...props}>
        {children}
      </select>
      {error && <p role="alert" className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}
