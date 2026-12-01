import { AlertTriangle, ShoppingBag, Tag, Trash2, Truck, X } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Button from '../components/ui/Button';
import { Alert, EmptyState, PageSpinner } from '../components/ui/Feedback';
import { Select } from '../components/ui/Input';
import QuantitySelector from '../components/ui/QuantitySelector';
import { ProductImage } from '../components/product/parts';
import { useApi } from '../hooks/useApi';
import { useDocumentTitle } from '../hooks/misc';
import { formatNaira, plural } from '../lib/format';
import { hasSession } from '../lib/tokens';
import { deliveryService } from '../services';
import { useAuthStore } from '../store/authStore';
import { useCartStore } from '../store/cartStore';
import { toast } from '../store/toastStore';

const issueText = {
  out_of_stock: 'Out of stock. Remove it to continue.',
  unavailable: 'No longer available. Remove it to continue.',
  insufficient_stock: (l) => `Only ${l.maxQuantity} left. Reduce the quantity to continue.`,
};

function CartLine({ line }) {
  const setQuantity = useCartStore((s) => s.setQuantity);
  const remove = useCartStore((s) => s.remove);
  const [busy, setBusy] = useState(false);
  const run = async (fn) => {
    setBusy(true);
    try { await fn(); } catch (err) { toast.error(err.message); } finally { setBusy(false); }
  };
  const problem = line.status !== 'ok' ? (typeof issueText[line.status] === 'function' ? issueText[line.status](line) : issueText[line.status]) : null;

  return (
    <li className={`flex gap-4 p-4 sm:p-5 ${busy ? 'opacity-60' : ''}`}>
      <Link to={`/product/${line.product.slug}`} className="h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-slate-100 sm:h-28 sm:w-28">
        <ProductImage src={line.product.image} alt={line.product.name} className="h-full w-full" />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex justify-between gap-3">
          <Link to={`/product/${line.product.slug}`} className="line-clamp-2 font-semibold hover:text-brand-700">{line.product.name}</Link>
          <p className="shrink-0 font-bold">{formatNaira(line.lineTotal)}</p>
        </div>
        <p className="mt-0.5 text-sm text-slate-500">
          {formatNaira(line.unitPrice)} each{line.product.discountPercent > 0 && <span className="ml-2 text-red-600">-{Math.round(line.product.discountPercent)}%</span>}
        </p>
        {problem && <p className="mt-1.5 flex items-center gap-1.5 text-sm font-medium text-red-600"><AlertTriangle className="h-4 w-4" />{problem}</p>}
        <div className="mt-auto flex items-center justify-between pt-3">
          <QuantitySelector size="sm" value={line.quantity} max={Math.max(1, line.maxQuantity)} disabled={busy || line.status === 'unavailable'}
            onChange={(q) => run(() => setQuantity(line, q))} />
          <button disabled={busy} onClick={() => run(() => remove(line))} className="flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-red-600">
            <Trash2 className="h-4 w-4" /><span className="hidden sm:inline">Remove</span>
          </button>
        </div>
      </div>
    </li>
  );
}

export default function Cart() {
  useDocumentTitle('Cart');
  const navigate = useNavigate();
  const cart = useCartStore((s) => s.cart);
  const ready = useCartStore((s) => s.ready);
  const stateName = useCartStore((s) => s.stateName);
  const applyCoupon = useCartStore((s) => s.applyCoupon);
  const removeCoupon = useCartStore((s) => s.removeCoupon);
  const setStateName = useCartStore((s) => s.setStateName);
  const status = useAuthStore((s) => s.status);
  const { data: delivery } = useApi(() => deliveryService.states(), []);
  const [code, setCode] = useState('');
  const [applying, setApplying] = useState(false);
  const loggedIn = status === 'authenticated' && hasSession();

  if (!ready) return <PageSpinner />;
  if (cart.items.length === 0) {
    return (
      <div className="container-page py-10">
        <EmptyState icon={ShoppingBag} title="Your cart is empty" text="Looks like you haven't added anything yet."
          action={<Button to="/shop" size="lg">Continue shopping</Button>} />
      </div>
    );
  }

  const payable = cart.subtotal - cart.discount;
  const remaining = Math.max(0, cart.freeDeliveryThreshold - payable);
  const progress = Math.min(100, (payable / cart.freeDeliveryThreshold) * 100);
  const coupon = cart.coupon;

  const onApply = async (e) => {
    e.preventDefault();
    if (!code.trim()) return;
    setApplying(true);
    try {
      const result = await applyCoupon(code);
      if (result?.valid) { toast.success(`Coupon ${result.code} applied`); setCode(''); } else toast.error(result?.message ?? 'Could not apply that coupon');
    } catch (err) { toast.error(err.message); } finally { setApplying(false); }
  };

  return (
    <div className="container-page py-8 sm:py-10">
      <h1 className="text-2xl font-bold sm:text-3xl">Shopping cart <span className="text-base font-normal text-slate-500">({plural(cart.itemCount, 'item')})</span></h1>
      <div className="mt-6 grid items-start gap-8 lg:grid-cols-[1fr_380px]">
        <div>
          <ul className="card divide-y divide-slate-100 overflow-hidden">{cart.items.map((line) => <CartLine key={line.id} line={line} />)}</ul>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <Link to="/shop" className="link text-sm">← Continue shopping</Link>
            <button onClick={() => useCartStore.getState().clear().catch((e) => toast.error(e.message))} className="text-sm font-medium text-slate-500 hover:text-red-600">Clear cart</button>
          </div>
        </div>

        <aside className="card p-5 sm:p-6 lg:sticky lg:top-32">
          <h2 className="text-lg font-bold">Order summary</h2>

          <div className="mt-4 rounded-xl bg-brand-50 p-3.5 text-sm">
            <p className="flex items-center gap-2 font-medium text-brand-900"><Truck className="h-4 w-4" />
              {remaining > 0 ? <>Add <b>{formatNaira(remaining)}</b> more for free delivery</> : 'You qualify for free delivery!'}</p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-brand-100"><div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${progress}%` }} /></div>
          </div>

          {loggedIn ? (
            <form onSubmit={onApply} className="mt-5">
              <label htmlFor="coupon" className="mb-1.5 block text-sm font-medium">Discount code</label>
              {coupon?.valid ? (
                <div className="flex items-center justify-between rounded-xl border border-brand-200 bg-brand-50 px-3.5 py-2.5 text-sm">
                  <span className="flex items-center gap-2 font-semibold text-brand-800"><Tag className="h-4 w-4" />{coupon.code} applied</span>
                  <button type="button" onClick={() => removeCoupon()} aria-label="Remove coupon"><X className="h-4 w-4 text-slate-500" /></button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <input id="coupon" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Enter code" maxLength={40} autoComplete="off"
                    className="h-11 min-w-0 flex-1 rounded-xl border border-slate-300 px-3.5 text-sm uppercase outline-none placeholder:normal-case focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20" />
                  <Button type="submit" variant="secondary" loading={applying}>Apply</Button>
                </div>
              )}
            </form>
          ) : (
            <p className="mt-5 text-sm text-slate-500"><Link to="/login" state={{ from: '/cart' }} className="link">Log in</Link> to apply a discount code and see your final delivery fee.</p>
          )}

          <Select label="Delivery state" className="mt-5" value={stateName} onChange={(e) => setStateName(e.target.value)} disabled={!loggedIn}>
            <option value="">{loggedIn ? 'Select your state' : 'Log in to estimate delivery'}</option>
            {(delivery?.states ?? []).map((s) => <option key={s.name} value={s.name}>{s.name}</option>)}
          </Select>

          <dl className="mt-6 space-y-3 text-sm">
            <div className="flex justify-between"><dt className="text-slate-600">Subtotal</dt><dd className="font-medium">{formatNaira(cart.subtotal)}</dd></div>
            {cart.discount > 0 && <div className="flex justify-between text-brand-700"><dt>Discount ({cart.coupon?.code})</dt><dd className="font-medium">-{formatNaira(cart.discount)}</dd></div>}
            <div className="flex justify-between"><dt className="text-slate-600">Delivery</dt>
              <dd className="font-medium">{cart.deliveryFee === null ? <span className="text-slate-400">Choose a state</span> : cart.deliveryFee === 0 ? <span className="text-brand-700">Free</span> : formatNaira(cart.deliveryFee)}</dd></div>
            <div className="flex justify-between border-t border-slate-200 pt-4 text-lg font-bold"><dt>Total</dt><dd>{formatNaira(cart.total)}</dd></div>
          </dl>

          {loggedIn && coupon && !coupon.valid && <div className="mt-4"><Alert type="warning">{coupon.message}</Alert></div>}
          {loggedIn && !cart.canCheckout && <div className="mt-4"><Alert type="error">Some items need your attention before you can check out.</Alert></div>}

          {loggedIn
            ? <Button size="lg" full className="mt-5" disabled={!cart.canCheckout} onClick={() => navigate('/checkout')}>Proceed to checkout</Button>
            : <Button size="lg" full className="mt-5" onClick={() => navigate('/login', { state: { from: '/checkout' } })}>Log in to check out</Button>}
          <p className="mt-3 text-center text-xs text-slate-400">Secure checkout · Powered by Paystack</p>
        </aside>
      </div>
    </div>
  );
}
