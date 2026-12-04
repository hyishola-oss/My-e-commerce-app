import { ArrowRight, Heart, MapPin, Package } from 'lucide-react';
import { Link } from 'react-router-dom';
import { OrderRow } from './Orders';
import { ErrorBox, PageSpinner } from '../../components/ui/Feedback';
import { useApi } from '../../hooks/useApi';
import { useDocumentTitle } from '../../hooks/misc';
import { addressService, orderService } from '../../services';
import { useAuthStore } from '../../store/authStore';
import { useWishlistStore } from '../../store/wishlistStore';

export default function Overview() {
  useDocumentTitle('My account');
  const user = useAuthStore((s) => s.user);
  const wishCount = useWishlistStore((s) => s.items.length);
  const orders = useApi(() => orderService.list({ limit: 3 }), []);
  const addresses = useApi(() => addressService.list(), []);
  const def = addresses.data?.addresses.find((a) => a.isDefault);

  if (orders.loading && !orders.data) return <PageSpinner />;
  if (orders.error) return <ErrorBox error={orders.error} onRetry={orders.reload} />;
  const stat = 'card flex items-center gap-4 p-5 transition hover:shadow-md';

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-gradient-to-br from-brand-800 to-brand-600 p-6 text-white sm:p-8">
        <p className="text-sm text-brand-100">Welcome back</p>
        <h2 className="mt-1 text-2xl font-bold sm:text-3xl">{user?.fullName}</h2>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Link to="/account/orders" className={stat}><span className="rounded-xl bg-brand-50 p-3 text-brand-700"><Package className="h-5 w-5" /></span>
          <span><span className="block text-2xl font-bold">{orders.data.pagination.total}</span><span className="text-sm text-slate-500">Orders</span></span></Link>
        <Link to="/wishlist" className={stat}><span className="rounded-xl bg-red-50 p-3 text-red-500"><Heart className="h-5 w-5" /></span>
          <span><span className="block text-2xl font-bold">{wishCount}</span><span className="text-sm text-slate-500">Saved items</span></span></Link>
        <Link to="/account/addresses" className={stat}><span className="rounded-xl bg-sky-50 p-3 text-sky-600"><MapPin className="h-5 w-5" /></span>
          <span><span className="block text-2xl font-bold">{addresses.data?.addresses.length ?? '–'}</span><span className="text-sm text-slate-500">Saved addresses</span></span></Link>
      </div>

      <section className="card p-5 sm:p-6">
        <div className="flex items-center justify-between"><h2 className="font-bold">Recent orders</h2>
          {orders.data.items.length > 0 && <Link to="/account/orders" className="flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline">View all <ArrowRight className="h-4 w-4" /></Link>}</div>
        {orders.data.items.length === 0
          ? <p className="mt-4 text-sm text-slate-500">You have not placed any orders yet. <Link to="/shop" className="link">Start shopping</Link></p>
          : <ul className="mt-2 divide-y divide-slate-100">{orders.data.items.map((o) => <OrderRow key={o.id} order={o} />)}</ul>}
      </section>

      <section className="card p-5 sm:p-6">
        <div className="flex items-center justify-between"><h2 className="font-bold">Default delivery address</h2>
          <Link to="/account/addresses" className="text-sm font-semibold text-brand-700 hover:underline">{def ? 'Manage' : 'Add one'}</Link></div>
        {def ? <p className="mt-3 text-sm text-slate-600"><b className="text-ink">{def.recipientName}</b> · {def.phone}<br />{def.addressLine}, {def.city}, {def.state}</p>
          : <p className="mt-3 text-sm text-slate-500">No address saved yet. Save one to check out faster.</p>}
      </section>
    </div>
  );
}
