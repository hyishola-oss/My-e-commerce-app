import { Check, Lock, MapPin, Tag } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import AddressForm, { EMPTY_ADDRESS } from '../components/forms/AddressForm';
import OrderSummaryCard from '../components/order/OrderSummaryCard';
import Button from '../components/ui/Button';
import { Alert, PageSpinner } from '../components/ui/Feedback';
import Input from '../components/ui/Input';
import { unstickAfter, useDocumentTitle, useResetOnPageShow } from '../hooks/misc';
import { formatNaira } from '../lib/format';
import { redirectExternal } from '../lib/navigate';
import { addressService, orderService, paymentService } from '../services';
import { useAuthStore } from '../store/authStore';
import { useCartStore } from '../store/cartStore';
import { toast } from '../store/toastStore';

const STEPS = ['Your details', 'Delivery', 'Review & pay'];

export function validateCustomer(c) {
  const e = {};
  if (c.name.trim().length < 2) e.name = 'Enter your full name';
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c.email.trim())) e.email = 'Enter a valid email address';
  if (!/^\+?[0-9]{7,15}$/.test(c.phone.replace(/[\s-]/g, ''))) e.phone = 'Enter a valid phone number';
  return e;
}

function Stepper({ step }) {
  return (
    <ol className="mb-8 flex items-center" aria-label="Checkout progress">
      {STEPS.map((label, i) => {
        const n = i + 1; const done = step > n; const current = step === n;
        return (
          <li key={label} className={`flex items-center ${i < STEPS.length - 1 ? 'flex-1' : ''}`} aria-current={current ? 'step' : undefined}>
            <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${done ? 'bg-brand-600 text-white' : current ? 'bg-brand-700 text-white ring-4 ring-brand-100' : 'bg-slate-100 text-slate-400'}`}>
              {done ? <Check className="h-4 w-4" /> : n}
            </span>
            <span className={`ml-2 hidden text-sm font-semibold sm:inline ${current ? 'text-ink' : 'text-slate-400'}`}>{label}</span>
            {i < STEPS.length - 1 && <span className={`mx-3 h-0.5 flex-1 ${done ? 'bg-brand-600' : 'bg-slate-200'}`} aria-hidden />}
          </li>
        );
      })}
    </ol>
  );
}

export default function Checkout() {
  useDocumentTitle('Checkout');
  const user = useAuthStore((s) => s.user);
  const cart = useCartStore((s) => s.cart);
  const ready = useCartStore((s) => s.ready);
  const { setStateName, applyCoupon, removeCoupon } = useCartStore.getState();

  const [step, setStep] = useState(1);
  const [customer, setCustomer] = useState({ name: user?.fullName ?? '', email: user?.email ?? '', phone: user?.phone ?? '' });
  const [errors, setErrors] = useState({});
  const [addresses, setAddresses] = useState(null);       // null = still loading
  const [mode, setMode] = useState('new');                // 'saved' | 'new'
  const [selectedId, setSelectedId] = useState(null);
  const [newAddress, setNewAddress] = useState(null);     // filled when the delivery form is submitted
  const [saveForLater, setSaveForLater] = useState(true);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [applying, setApplying] = useState(false);
  const [problem, setProblem] = useState(null);
  const [addressSaved, setAddressSaved] = useState(false); // so retrying a failed payment doesn't save the address again

  const unstick = useCallback(() => setBusy(false), []);
  useResetOnPageShow(unstick);

  useEffect(() => {
    addressService.list().then(({ addresses: list }) => {
      setAddresses(list);
      const def = list.find((a) => a.isDefault) ?? list[0];
      if (def) { setMode('saved'); setSelectedId(def.id); }
    }).catch(() => setAddresses([]));
  }, []);

  if (!ready || addresses === null) return <PageSpinner />;
  if (cart.items.length === 0) return <Navigate to="/cart" replace />;

  const chosen = mode === 'saved' ? addresses.find((a) => a.id === selectedId) : newAddress;
  const set = (k) => (e) => setCustomer({ ...customer, [k]: e.target.value });

  const goStep2 = (e) => {
    e.preventDefault();
    const found = validateCustomer(customer);
    setErrors(found);
    if (Object.keys(found).length === 0) setStep(2);
  };

  // Moving to step 3: tell the server which state we're delivering to so the delivery fee is exact.
  const goStep3 = async (address) => {
    setProblem(null);
    try {
      await setStateName(address.state);
      setStep(3);
    } catch (err) { setProblem(err.message); }
  };

  const useSaved = () => { if (chosen) goStep3(chosen); };
  const useNew = (values) => { setNewAddress(values); setAddressSaved(false); goStep3(values); };

  const onApply = async (e) => {
    e.preventDefault();
    if (!code.trim()) return;
    setApplying(true);
    try {
      const result = await applyCoupon(code);
      if (result?.valid) { toast.success(`Coupon ${result.code} applied`); setCode(''); } else toast.error(result?.message ?? 'Could not apply that coupon');
    } catch (err) { toast.error(err.message); } finally { setApplying(false); }
  };

  // 1) create the order on the server  2) start the payment  3) hand over to Paystack.
  const pay = async () => {
    setBusy(true); setProblem(null);
    try {
      let address = chosen;
      if (mode === 'new' && saveForLater && !addressSaved) {
        // Saving the address is a convenience; if it fails the order should still go through.
        await addressService.create({ ...newAddress, recipientName: customer.name.trim(), phone: customer.phone, label: newAddress.label || 'Home' })
          .then(() => setAddressSaved(true)).catch(() => {});
      }
      const body = {
        customerName: customer.name.trim(), email: customer.email.trim(), phone: customer.phone,
        ...(mode === 'saved' ? { addressId: address.id } : { address: { addressLine: address.addressLine, city: address.city, state: address.state, postalCode: address.postalCode ?? null, instructions: address.instructions ?? null } }),
        ...(cart.coupon?.valid ? { couponCode: cart.coupon.code } : {}),
      };
      const { order } = await orderService.create(body);
      const payment = await paymentService.initialize(order.id);
      redirectExternal(payment.authorizationUrl);
      // We stay "busy" because the browser is about to leave for Paystack. If the person comes back
      // (Back button), pageshow or this timer lets them try again instead of staring at a spinner.
      unstickAfter(unstick);
    } catch (err) {
      setBusy(false);
      if (err.code === 'CART_HAS_ISSUES') {
        setProblem(`${err.message}: ${err.details.map((d) => d.productName).join(', ')}.`);
        useCartStore.getState().load();
      } else setProblem(err.message);
    }
  };

  const savedLabel = (a) => `${a.addressLine}, ${a.city}, ${a.state}`;
  const reviewAddress = chosen;

  return (
    <div className="container-page py-8 sm:py-10">
      <h1 className="text-2xl font-bold sm:text-3xl">Checkout</h1>
      <div className="mt-6"><Stepper step={step} /></div>

      <div className="grid items-start gap-8 lg:grid-cols-[1fr_380px]">
        <div>
          {problem && <div className="mb-5"><Alert type="error">{problem} {problem.includes('cart') && <Link to="/cart" className="font-semibold underline">Back to cart</Link>}</Alert></div>}

          {step === 1 && (
            <form onSubmit={goStep2} className="card space-y-4 p-5 sm:p-7" noValidate>
              <h2 className="text-lg font-bold">Your details</h2>
              <p className="text-sm text-slate-500">We will send your order updates to this email, and the courier may call this number.</p>
              <Input label="Full name" autoComplete="name" value={customer.name} onChange={set('name')} error={errors.name} />
              <div className="grid gap-4 sm:grid-cols-2">
                <Input label="Email address" type="email" autoComplete="email" value={customer.email} onChange={set('email')} error={errors.email} />
                <Input label="Phone number" type="tel" autoComplete="tel" placeholder="0801 234 5678" value={customer.phone} onChange={set('phone')} error={errors.phone} />
              </div>
              <Button type="submit" size="lg">Continue to delivery</Button>
            </form>
          )}

          {step === 2 && (
            <div className="card space-y-5 p-5 sm:p-7">
              <h2 className="text-lg font-bold">Delivery address</h2>
              {addresses.length > 0 && (
                <fieldset className="space-y-3">
                  <legend className="sr-only">Choose an address</legend>
                  {addresses.map((a) => (
                    <label key={a.id} className={`flex cursor-pointer gap-3 rounded-xl border p-4 text-sm transition ${mode === 'saved' && selectedId === a.id ? 'border-brand-600 bg-brand-50' : 'border-slate-200 hover:border-slate-300'}`}>
                      <input type="radio" name="address" className="mt-1 accent-brand-700" checked={mode === 'saved' && selectedId === a.id} onChange={() => { setMode('saved'); setSelectedId(a.id); }} />
                      <span><b>{a.label}</b>{a.isDefault && <span className="ml-2 rounded-full bg-brand-100 px-2 py-0.5 text-xs font-semibold text-brand-800">Default</span>}
                        <span className="mt-0.5 block text-slate-600">{a.recipientName} · {a.phone}</span>
                        <span className="block text-slate-600">{savedLabel(a)}</span></span>
                    </label>
                  ))}
                  <label className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 text-sm font-semibold transition ${mode === 'new' ? 'border-brand-600 bg-brand-50' : 'border-slate-200 hover:border-slate-300'}`}>
                    <input type="radio" name="address" className="accent-brand-700" checked={mode === 'new'} onChange={() => setMode('new')} />Use a different address
                  </label>
                </fieldset>
              )}

              {mode === 'saved' && addresses.length > 0 ? (
                <div className="flex gap-3"><Button type="button" variant="secondary" onClick={() => setStep(1)}>Back</Button><Button type="button" size="lg" disabled={!chosen} onClick={useSaved}>Continue to review</Button></div>
              ) : (
                <>
                  <AddressForm initial={newAddress ?? EMPTY_ADDRESS} showRecipient={false} showLabel={false} showDefault={false} submitLabel="Continue to review" onSubmit={useNew}
                    onCancel={() => setStep(1)} />
                  <label className="flex cursor-pointer items-center gap-2.5 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand-700" checked={saveForLater} onChange={(e) => setSaveForLater(e.target.checked)} />Save this address to my account</label>
                </>
              )}
            </div>
          )}

          {step === 3 && reviewAddress && (
            <div className="space-y-5">
              <div className="card grid gap-6 p-5 sm:grid-cols-2 sm:p-7">
                <div><div className="flex items-center justify-between"><h3 className="text-sm font-semibold uppercase tracking-wide text-slate-400">Contact</h3>
                  <button className="text-sm font-medium text-brand-700 hover:underline" onClick={() => setStep(1)}>Edit</button></div>
                  <p className="mt-2 text-sm font-medium">{customer.name}</p><p className="text-sm text-slate-600">{customer.email}</p><p className="text-sm text-slate-600">{customer.phone}</p></div>
                <div><div className="flex items-center justify-between"><h3 className="text-sm font-semibold uppercase tracking-wide text-slate-400">Deliver to</h3>
                  <button className="text-sm font-medium text-brand-700 hover:underline" onClick={() => setStep(2)}>Edit</button></div>
                  <p className="mt-2 flex gap-1.5 text-sm text-slate-600"><MapPin className="mt-0.5 h-4 w-4 shrink-0" /><span>{reviewAddress.addressLine}, {reviewAddress.city}, {reviewAddress.state}{reviewAddress.postalCode ? ` ${reviewAddress.postalCode}` : ''}</span></p>
                  {reviewAddress.instructions && <p className="mt-1 text-sm text-slate-500">Note: {reviewAddress.instructions}</p>}</div>
              </div>

              <form onSubmit={onApply} className="card p-5 sm:p-7">
                <label htmlFor="co-coupon" className="mb-1.5 block text-sm font-semibold">Discount code</label>
                {cart.coupon?.valid ? (
                  <div className="flex items-center justify-between rounded-xl border border-brand-200 bg-brand-50 px-3.5 py-2.5 text-sm">
                    <span className="flex items-center gap-2 font-semibold text-brand-800"><Tag className="h-4 w-4" />{cart.coupon.code} applied (-{formatNaira(cart.discount)})</span>
                    <button type="button" className="text-sm font-medium text-slate-600 hover:underline" onClick={() => removeCoupon()}>Remove</button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <input id="co-coupon" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Enter code" maxLength={40} autoComplete="off"
                      className="h-11 min-w-0 flex-1 rounded-xl border border-slate-300 px-3.5 text-sm uppercase outline-none placeholder:normal-case focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20" />
                    <Button type="submit" variant="secondary" loading={applying}>Apply</Button>
                  </div>
                )}
                {cart.coupon && !cart.coupon.valid && <p className="mt-2 text-sm text-red-600">{cart.coupon.message}</p>}
              </form>

              <div className="card p-5 sm:p-7">
                <h2 className="text-lg font-bold">Payment</h2>
                <p className="mt-1 text-sm text-slate-500">You will pay on Paystack&apos;s secure page using your card, bank transfer or USSD. We never see your card details.</p>
                <Button size="lg" full className="mt-5" loading={busy} onClick={pay} disabled={!cart.canCheckout || cart.deliveryFee === null}>
                  <Lock className="h-4 w-4" />Pay {formatNaira(cart.total)} securely
                </Button>
                <button className="mt-3 w-full text-center text-sm font-medium text-slate-500 hover:underline" onClick={() => setStep(2)}>Back</button>
              </div>
            </div>
          )}
        </div>
        <OrderSummaryCard cart={cart} />
      </div>
    </div>
  );
}
