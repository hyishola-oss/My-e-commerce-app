import { ProductImage } from '../product/parts';
import { formatNaira } from '../../lib/format';

// Read-only summary of what is being bought and what it costs. Used on every checkout step.
export default function OrderSummaryCard({ cart }) {
  return (
    <aside className="card p-5 sm:p-6 lg:sticky lg:top-32" aria-label="Order summary">
      <h2 className="text-lg font-bold">Order summary</h2>
      <ul className="mt-4 divide-y divide-slate-100">
        {cart.items.map((l) => (
          <li key={l.id} className="flex gap-3 py-3 first:pt-0">
            <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-slate-100">
              <ProductImage src={l.product.image} alt="" className="h-full w-full" />
              <span className="absolute -right-0 -top-0 flex h-5 min-w-5 items-center justify-center rounded-bl-lg bg-ink px-1 text-[11px] font-bold text-white">{l.quantity}</span>
            </div>
            <p className="line-clamp-2 min-w-0 flex-1 text-sm font-medium">{l.product.name}</p>
            <p className="shrink-0 text-sm font-semibold">{formatNaira(l.lineTotal)}</p>
          </li>
        ))}
      </ul>
      <dl className="mt-4 space-y-2.5 border-t border-slate-100 pt-4 text-sm">
        <div className="flex justify-between"><dt className="text-slate-600">Subtotal</dt><dd className="font-medium">{formatNaira(cart.subtotal)}</dd></div>
        {cart.discount > 0 && <div className="flex justify-between text-brand-700"><dt>Discount ({cart.coupon?.code})</dt><dd className="font-medium">-{formatNaira(cart.discount)}</dd></div>}
        <div className="flex justify-between"><dt className="text-slate-600">Delivery</dt>
          <dd className="font-medium">{cart.deliveryFee === null ? <span className="text-slate-400">Calculated next</span> : cart.deliveryFee === 0 ? <span className="text-brand-700">Free</span> : formatNaira(cart.deliveryFee)}</dd></div>
        <div className="flex justify-between border-t border-slate-200 pt-3 text-base font-bold"><dt>Total</dt><dd>{formatNaira(cart.total)}</dd></div>
      </dl>
    </aside>
  );
}
