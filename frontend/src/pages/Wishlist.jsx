import { Heart, ShoppingCart, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import Button from '../components/ui/Button';
import { EmptyState } from '../components/ui/Feedback';
import { PriceTag, ProductImage, StockBadge } from '../components/product/parts';
import { useDocumentTitle } from '../hooks/misc';
import { useCartStore } from '../store/cartStore';
import { toast } from '../store/toastStore';
import { useWishlistStore } from '../store/wishlistStore';

function WishlistItem({ item }) {
  const { product } = item;
  const remove = useWishlistStore((s) => s.remove);
  const moveToCart = useWishlistStore((s) => s.moveToCart);
  const [busy, setBusy] = useState(false);
  const soldOut = product.stockStatus === 'out_of_stock';

  const run = async (fn, okMessage) => {
    setBusy(true);
    try { await fn(); toast.success(okMessage); } catch (err) { toast.error(err.message); setBusy(false); }
  };

  return (
    <li className={`card flex gap-4 p-4 ${busy ? 'opacity-60' : ''}`}>
      <Link to={`/product/${product.slug}`} className="h-28 w-28 shrink-0 overflow-hidden rounded-xl bg-slate-100">
        <ProductImage src={product.image} alt={product.name} className="h-full w-full" />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <Link to={`/product/${product.slug}`} className="line-clamp-2 font-semibold hover:text-brand-700">{product.name}</Link>
        <div className="mt-1"><PriceTag product={product} /></div>
        <div className="mt-0.5"><StockBadge product={product} /></div>
        <div className="mt-auto flex flex-wrap gap-2 pt-3">
          <Button size="sm" disabled={soldOut || busy} onClick={() => run(async () => { await moveToCart(item.id, 1); await useCartStore.getState().load(); }, 'Moved to your cart')}>
            <ShoppingCart className="h-4 w-4" />Move to cart
          </Button>
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => run(() => remove(item.id), 'Removed from wishlist')}>
            <Trash2 className="h-4 w-4" />Remove
          </Button>
        </div>
      </div>
    </li>
  );
}

export default function Wishlist() {
  useDocumentTitle('Wishlist');
  const items = useWishlistStore((s) => s.items);
  const loaded = useWishlistStore((s) => s.loaded);

  return (
    <div className="container-page py-8 sm:py-10">
      <h1 className="text-2xl font-bold sm:text-3xl">My wishlist {items.length > 0 && <span className="text-base font-normal text-slate-500">({items.length})</span>}</h1>
      {loaded && items.length === 0 ? (
        <EmptyState icon={Heart} title="Your wishlist is empty" text="Tap the heart on any product to save it for later."
          action={<Button to="/shop" size="lg">Browse products</Button>} />
      ) : (
        <ul className="mt-6 grid gap-4 md:grid-cols-2">{items.map((i) => <WishlistItem key={i.id} item={i} />)}</ul>
      )}
    </div>
  );
}
