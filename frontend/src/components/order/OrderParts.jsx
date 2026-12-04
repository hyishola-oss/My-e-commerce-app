import { Check, X } from 'lucide-react';
import { formatDate } from '../../lib/format';

const STATUS = {
  pending_payment: ['Pending payment', 'bg-amber-50 text-amber-800 ring-amber-200'],
  processing: ['Processing', 'bg-sky-50 text-sky-800 ring-sky-200'],
  confirmed: ['Confirmed', 'bg-indigo-50 text-indigo-800 ring-indigo-200'],
  shipped: ['Shipped', 'bg-violet-50 text-violet-800 ring-violet-200'],
  out_for_delivery: ['Out for delivery', 'bg-orange-50 text-orange-800 ring-orange-200'],
  delivered: ['Delivered', 'bg-brand-50 text-brand-800 ring-brand-200'],
  cancelled: ['Cancelled', 'bg-slate-100 text-slate-600 ring-slate-200'],
};
const PAYMENT = {
  pending: ['Awaiting payment', 'bg-amber-50 text-amber-800 ring-amber-200'],
  success: ['Paid', 'bg-brand-50 text-brand-800 ring-brand-200'],
  failed: ['Payment failed', 'bg-red-50 text-red-700 ring-red-200'],
  abandoned: ['Not completed', 'bg-slate-100 text-slate-600 ring-slate-200'],
  refunded: ['Refunded', 'bg-slate-100 text-slate-600 ring-slate-200'],
};

const pill = 'inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset';

export function StatusBadge({ status }) {
  const [label, color] = STATUS[status] ?? [status, 'bg-slate-100 text-slate-600 ring-slate-200'];
  return <span className={`${pill} ${color}`}>{label}</span>;
}

export function PaymentBadge({ status }) {
  const [label, color] = PAYMENT[status] ?? [status, 'bg-slate-100 text-slate-600 ring-slate-200'];
  return <span className={`${pill} ${color}`}>{label}</span>;
}

// The visual order tracker. Steps come from the server (order.timeline), so the rules live in one place.
export function OrderTimeline({ timeline }) {
  const { steps, cancelled, cancelledAt } = timeline;
  return (
    <div>
      {cancelled && (
        <div role="status" className="mb-5 flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
          <X className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
          <p><b>This order was cancelled</b>{cancelledAt ? ` on ${formatDate(cancelledAt, true)}` : ''}.</p>
        </div>
      )}
      <ol aria-label="Order progress" className="space-y-0">
        {steps.map((step, i) => {
          const last = i === steps.length - 1;
          const done = step.reached && !step.current;
          return (
            <li key={step.status} className="relative flex gap-4 pb-6 last:pb-0" aria-current={step.current ? 'step' : undefined}>
              {!last && <span aria-hidden className={`absolute left-[15px] top-8 h-[calc(100%-2rem)] w-0.5 ${done ? 'bg-brand-600' : 'bg-slate-200'}`} />}
              <span className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                done ? 'bg-brand-600 text-white' : step.current ? 'bg-brand-700 text-white ring-4 ring-brand-100' : 'bg-slate-100 text-slate-400'}`}>
                {done ? <Check className="h-4 w-4" /> : i + 1}
              </span>
              <div className="pt-1">
                <p className={`text-sm font-semibold ${step.reached ? 'text-ink' : 'text-slate-400'}`}>
                  {step.label}{step.current && !cancelled && <span className="ml-2 rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-700">Current</span>}
                </p>
                {step.at && <p className="text-xs text-slate-500">{formatDate(step.at, true)}</p>}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
