import { Minus, Plus } from 'lucide-react';

export default function QuantitySelector({ value, onChange, min = 1, max = 100, disabled = false, size = 'md' }) {
  const h = size === 'sm' ? 'h-9' : 'h-11';
  const btn = `${h} w-9 flex items-center justify-center text-slate-600 hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent`;
  return (
    <div className={`inline-flex items-center overflow-hidden rounded-xl border border-slate-300 ${disabled ? 'opacity-60' : ''}`}>
      <button type="button" className={btn} disabled={disabled || value <= min} onClick={() => onChange(value - 1)} aria-label="Decrease quantity">
        <Minus className="h-4 w-4" />
      </button>
      <span className={`${h} flex w-10 items-center justify-center text-sm font-semibold tabular-nums`} aria-live="polite">{value}</span>
      <button type="button" className={btn} disabled={disabled || value >= max} onClick={() => onChange(value + 1)} aria-label="Increase quantity">
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
}
