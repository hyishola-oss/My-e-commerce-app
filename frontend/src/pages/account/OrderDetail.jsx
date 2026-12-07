import { ArrowLeft, CreditCard, MapPin, Star } from 'lucide-react';
import { useCallback, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { OrderTimeline, PaymentBadge, StatusBadge } from '../../components/order/OrderParts';
import { ProductImage } from '../../components/product/parts';
import Button from '../../components/ui/Button';
import { Alert, ErrorBox, PageSpinner } from '../../components/ui/Feedback';
import { useApi } from '../../hooks/useApi';
import { unstickAfter, useDocumentTitle, useResetOnPageShow } from '../../hooks/misc';
import { formatDate, formatNaira } from '../../lib/format';
import { redirectExternal } from '../../lib/navigate';
import { orderService, paymentService } from '../../services';
import { toast } from '../../store/toastStore';

// "Track an order by its reference": looks it up, then shows the normal order page.
export function OrderTrack() {
  const { reference } = useParams();
  const { data, error, loading } = useApi(() => orderService.track(reference), [reference]);
  if (loading) return <PageSpinner />;
  if (error) return (
    <div className="card p-8 text-center"><h2 className="text-lg font-bold">Order not found</h2>
      <p className="mt-1 text-sm text-slate-500">We could not find an order with the reference <b>{reference}</b> on your account.</p>
      <Button to="/account/orders" className="mt-5" variant="secondary">Back to my orders</Button></div>
  );
  return <Navigate to={`/account/orders/${data.order.id}`} replace />;
}

export default function OrderDetail() {
  const { id } = useParams();
  const { data, loading, error, reload } = useApi(() => orderService.get(id), [id]);
  const [busy, setBusy] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const unstick = useCallback(() => setBusy(false), []);
  useResetOnPageShow(unstick);
  const order = data?.order;
  useDocumentTitle(order ? `Order ${order.reference}` : 'Order');

  if (loading && !order) return <PageSpinner />;
  if (error?.status === 404) return (
    <div className="card p-8 text-center"><h2 className="text-lg font-bold">Order not found</h2><Button to="/account/orders" className="mt-5" variant="secondary">Back to my orders</Button></div>
  );
  if (error) return <ErrorBox error={error} onRetry={reload} />;

  const unpaid = order.status === 'pending_payment' && order.paymentStatus !== 'success';
  const payNow = async () => {
    setBusy(true);
    try { const p = await paymentService.initialize(order.id); redirectExternal(p.authorizationUrl); unstickAfter(unstick); }
    catch (err) { toast.error(err.message); setBusy(false); }
  };
  const cancel = async () => {
    setBusy(true);
    try { await orderService.cancel(order.id); toast.success('Your order was cancelled'); setConfirmCancel(false); await reload(); }
    catch (err) { toast.error(err.message); } finally { setBusy(false); }
  };

  return (
    <div className="space-y-6">
      <Link to="/account/orders" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-brand-700"><ArrowLeft className="h-4 w-4" />All orders</Link>

      <div className="card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div><p className="text-sm text-slate-500">Order</p><h2 className="text-2xl font-bold tracking-tight">{order.reference}</h2>
            <p className="mt-1 text-sm text-slate-500">Placed on {formatDate(order.createdAt, true)}</p></div>
          <div className="flex flex-wrap gap-2"><StatusBadge status={order.status} /><PaymentBadge status={order.paymentStatus} /></div>
        </div>

        {unpaid && (
          <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4">
            <p className="text-sm font-medium text-amber-900">This order is waiting for payment. Items are only reserved for you once it is paid.</p>
            <div className="mt-3 flex flex-wrap gap-3">
              <Button onClick={payNow} loading={busy}><CreditCard className="h-4 w-4" />Pay {formatNaira(order.totalAmount)} now</Button>
              {!confirmCancel
                ? <Button variant="ghost" onClick={() => setConfirmCancel(true)}>Cancel order</Button>
                : <span className="flex items-center gap-2 text-sm">Cancel this order?
                    <Button size="sm" variant="danger" onClick={cancel} loading={busy}>Yes, cancel</Button>
                    <Button size="sm" variant="secondary" onClick={() => setConfirmCancel(false)}>Keep it</Button></span>}
            </div>
          </div>
        )}
        {order.trackingNumber && <p className="mt-4 text-sm"><b>Tracking number:</b> {order.trackingNumber}{order.carrier ? ` (${order.carrier})` : ''}</p>}
        {order.estimatedDelivery && <p className="mt-1 text-sm"><b>Estimated delivery:</b> {formatDate(order.estimatedDelivery)}</p>}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <section className="card p-5 sm:p-6"><h3 className="mb-5 font-bold">Order progress</h3><OrderTimeline timeline={order.timeline} /></section>
          <section className="card p-5 sm:p-6">
            <h3 className="mb-2 font-bold">Items</h3>
            <ul className="divide-y divide-slate-100">
              {order.items.map((i) => (
                <li key={i.id} className="flex gap-4 py-4">
                  <span className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-slate-100"><ProductImage src={i.productImage} alt="" className="h-full w-full" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{i.productName}</p>
                    <p className="text-sm text-slate-500">{formatNaira(i.unitPrice)} × {i.quantity}</p>
                    {order.paymentStatus === 'success' && order.status !== 'cancelled' && i.productId && (
                      <Link to={`/product/${i.productId}#reviews`} className="mt-1 inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline"><Star className="h-3.5 w-3.5" />Write a review</Link>
                    )}
                  </div>
                  <p className="font-semibold">{formatNaira(i.lineTotal)}</p>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <div className="space-y-6">
          <section className="card p-5">
            <h3 className="mb-3 font-bold">Summary</h3>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-slate-500">Subtotal</dt><dd>{formatNaira(order.subtotal)}</dd></div>
              {order.discountAmount > 0 && <div className="flex justify-between text-brand-700"><dt>Discount{order.couponCode ? ` (${order.couponCode})` : ''}</dt><dd>-{formatNaira(order.discountAmount)}</dd></div>}
              <div className="flex justify-between"><dt className="text-slate-500">Delivery</dt><dd>{order.deliveryFee === 0 ? 'Free' : formatNaira(order.deliveryFee)}</dd></div>
              <div className="flex justify-between border-t border-slate-100 pt-3 text-base font-bold"><dt>Total</dt><dd>{formatNaira(order.totalAmount)}</dd></div>
            </dl>
          </section>
          <section className="card p-5">
            <h3 className="mb-3 flex items-center gap-2 font-bold"><MapPin className="h-4 w-4" />Delivery</h3>
            <p className="text-sm text-slate-600"><b className="text-ink">{order.customerName}</b><br />{order.phone}<br />{order.deliveryAddress}<br />{order.deliveryCity}, {order.deliveryState}{order.postalCode ? ` ${order.postalCode}` : ''}</p>
            {order.deliveryInstructions && <p className="mt-2 text-sm text-slate-500">Note: {order.deliveryInstructions}</p>}
          </section>
          {order.payments.length > 0 && (
            <section className="card p-5">
              <h3 className="mb-3 flex items-center gap-2 font-bold"><CreditCard className="h-4 w-4" />Payments</h3>
              <ul className="space-y-3 text-sm">
                {order.payments.map((p) => (
                  <li key={p.reference} className="flex items-start justify-between gap-3">
                    <span><span className="block font-medium">{formatNaira(p.amount)}{p.channel ? ` · ${p.channel.replace('_', ' ')}` : ''}</span>
                      <span className="text-xs text-slate-400">{formatDate(p.paidAt ?? p.createdAt, true)}</span></span>
                    <PaymentBadge status={p.status} />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
      {order.status === 'cancelled' && order.cancelledReason && <Alert type="info">Reason: {order.cancelledReason}</Alert>}
    </div>
  );
}
