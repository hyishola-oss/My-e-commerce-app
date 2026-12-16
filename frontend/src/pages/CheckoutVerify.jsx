import { CheckCircle2, Clock, Info, XCircle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Button from '../components/ui/Button';
import { ErrorBox, PageSpinner } from '../components/ui/Feedback';
import { useDocumentTitle } from '../hooks/misc';
import { formatNaira } from '../lib/format';
import { paymentService } from '../services';
import { useCartStore } from '../store/cartStore';

const MAX_AUTO_CHECKS = 4;   // a bank transfer can take a few seconds to be confirmed

// Paystack sends the shopper back here with ?reference=...  We ask OUR server, which asks Paystack.
export default function CheckoutVerify() {
  useDocumentTitle('Payment');
  const [params] = useSearchParams();
  const reference = params.get('reference') || params.get('trxref');
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [checking, setChecking] = useState(Boolean(reference));
  const attempts = useRef(0);
  const started = useRef(false);

  const check = async () => {
    setChecking(true); setError(null);
    try {
      const r = await paymentService.verify(reference);
      setResult(r);
      if (r.status === 'success') useCartStore.getState().load().catch(() => {}); // purchased items left the saved cart
      return r;
    } catch (err) { setError(err); return null; } finally { setChecking(false); }
  };

  useEffect(() => {
    if (!reference || started.current) return;
    started.current = true;
    let timer;
    const loop = async () => {
      const r = await check();
      if (r?.status === 'pending' && ++attempts.current < MAX_AUTO_CHECKS) timer = setTimeout(loop, 4000);
    };
    loop();
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reference]);

  if (!reference) {
    return <div className="container-page max-w-xl py-14"><ErrorBox error={{ message: 'We could not find a payment reference in this link. If you paid, check your orders for the result.' }} /><Button to="/account/orders" className="mt-5">Go to my orders</Button></div>;
  }
  if (checking && !result) return <div className="container-page py-10"><PageSpinner /><p className="text-center text-sm text-slate-500">Confirming your payment…</p></div>;
  if (error && !result) return <div className="container-page max-w-xl py-14"><ErrorBox error={error} onRetry={check} /><p className="mt-4 text-sm text-slate-500">Your payment is safe. If you were charged, your order will update automatically.</p></div>;

  const { status, message, order } = result;
  const view = {
    success: { icon: CheckCircle2, tone: 'text-brand-600 bg-brand-50', title: 'Payment successful' },
    pending: { icon: Clock, tone: 'text-amber-600 bg-amber-50', title: 'Waiting for your payment' },
    failed: { icon: XCircle, tone: 'text-red-600 bg-red-50', title: 'Payment not completed' },
    needs_review: { icon: Info, tone: 'text-sky-600 bg-sky-50', title: 'Payment received' },
    refunded: { icon: Info, tone: 'text-sky-600 bg-sky-50', title: 'Payment refunded' },
  }[status];
  const Icon = view.icon;

  return (
    <div className="container-page max-w-xl py-12 sm:py-16">
      <div className="card p-6 text-center sm:p-9">
        <span className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full ${view.tone}`}><Icon className="h-9 w-9" /></span>
        <h1 className="mt-5 text-2xl font-bold">{view.title}</h1>
        <p className="mt-2 text-slate-600">{message}</p>

        <dl className="mx-auto mt-6 max-w-sm space-y-2 rounded-xl bg-slate-50 p-4 text-left text-sm">
          <div className="flex justify-between gap-4"><dt className="text-slate-500">Order reference</dt><dd className="font-semibold">{order.reference}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-slate-500">Amount</dt><dd className="font-semibold">{formatNaira(order.totalAmount)}</dd></div>
        </dl>

        <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center">
          {status === 'success' && <><Button to={`/account/orders/${order.id}`}>Track my order</Button><Button to="/shop" variant="secondary">Continue shopping</Button></>}
          {status === 'pending' && <><Button onClick={check} loading={checking}>Check again</Button><Button to={`/account/orders/${order.id}`} variant="secondary">View order</Button></>}
          {status === 'failed' && <><Button to={`/account/orders/${order.id}`}>Try paying again</Button><Button to="/cart" variant="secondary">Back to cart</Button></>}
          {(status === 'needs_review' || status === 'refunded') && <Button to="/contact">Contact support</Button>}
        </div>
        {status === 'success' && <p className="mt-5 text-xs text-slate-400">You can follow every step of your delivery from the order page.</p>}
      </div>
    </div>
  );
}
