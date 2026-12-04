import { PackageSearch, Search } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { PaymentBadge, StatusBadge } from '../../components/order/OrderParts';
import { ProductImage } from '../../components/product/parts';
import Button from '../../components/ui/Button';
import { EmptyState, ErrorBox, PageSpinner } from '../../components/ui/Feedback';
import Pagination from '../../components/ui/Pagination';
import { useApi } from '../../hooks/useApi';
import { useDocumentTitle } from '../../hooks/misc';
import { formatDate, formatNaira, plural } from '../../lib/format';
import { orderService } from '../../services';

export function OrderRow({ order }) {
  return (
    <li>
      <Link to={`/account/orders/${order.id}`} className="flex flex-col gap-3 py-4 hover:bg-slate-50/60 sm:flex-row sm:items-center sm:gap-5">
        <div className="flex -space-x-3">
          {order.items.slice(0, 3).map((i, n) => (
            <span key={n} className="h-12 w-12 overflow-hidden rounded-lg border-2 border-white bg-slate-100"><ProductImage src={i.productImage} alt="" className="h-full w-full" /></span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{order.reference}</p>
          <p className="truncate text-sm text-slate-500">{formatDate(order.createdAt)} · {plural(order.itemCount, 'item')} · {order.items.map((i) => i.productName).join(', ')}</p>
        </div>
        <div className="flex items-center gap-3 sm:flex-col sm:items-end sm:gap-1.5">
          <StatusBadge status={order.status} />
          <span className="font-bold">{formatNaira(order.totalAmount)}</span>
        </div>
      </Link>
    </li>
  );
}

const FILTERS = [['', 'All orders'], ['pending_payment', 'Pending payment'], ['processing', 'Processing'], ['confirmed', 'Confirmed'], ['shipped', 'Shipped'], ['out_for_delivery', 'Out for delivery'], ['delivered', 'Delivered'], ['cancelled', 'Cancelled']];

export default function Orders() {
  useDocumentTitle('My orders');
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const [ref, setRef] = useState('');
  const page = Math.max(1, Number(params.get('page')) || 1);
  const status = params.get('status') || '';
  const { data, loading, error, reload } = useApi(() => orderService.list({ page, limit: 8, ...(status ? { status } : {}) }), [page, status]);

  const update = (changes) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) (v ? next.set(k, v) : next.delete(k));
    if (!('page' in changes)) next.delete('page');
    setParams(next);
  };
  const track = (e) => { e.preventDefault(); if (ref.trim()) navigate(`/account/orders/track/${encodeURIComponent(ref.trim())}`); };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-xl font-bold">My orders</h2>
        <form onSubmit={track} className="flex gap-2" role="search" aria-label="Track an order">
          <label htmlFor="track-ref" className="sr-only">Order reference</label>
          <input id="track-ref" value={ref} onChange={(e) => setRef(e.target.value)} placeholder="Track by reference (ORD-…)" className="h-10 w-full min-w-0 rounded-xl border border-slate-300 px-3.5 text-sm outline-none focus:border-brand-600 sm:w-64" />
          <Button type="submit" variant="secondary" size="sm" aria-label="Track order"><Search className="h-4 w-4" /></Button>
        </form>
      </div>
      <label className="flex items-center gap-2 text-sm"><span className="text-slate-500">Show</span>
        <select value={status} onChange={(e) => update({ status: e.target.value })} className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 outline-none focus:border-brand-600">
          {FILTERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </label>

      {loading && !data ? <PageSpinner /> : error ? <ErrorBox error={error} onRetry={reload} /> : data.items.length === 0 ? (
        <div className="card"><EmptyState icon={PackageSearch} title={status ? 'No orders with this status' : 'No orders yet'} text={status ? 'Try another filter.' : 'When you place an order it will show up here.'}
          action={!status && <Button to="/shop">Start shopping</Button>} /></div>
      ) : (
        <>
          <ul className="card divide-y divide-slate-100 px-4 sm:px-5">{data.items.map((o) => <OrderRow key={o.id} order={o} />)}</ul>
          <Pagination page={data.pagination.page} totalPages={data.pagination.totalPages} onChange={(p) => update({ page: p })} />
        </>
      )}
    </div>
  );
}
