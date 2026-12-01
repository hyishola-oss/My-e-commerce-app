import { Heart, ImageOff, Star } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { formatNaira } from '../../lib/format';
import { hasSession } from '../../lib/tokens';
import { useWishlistStore } from '../../store/wishlistStore';
import { toast } from '../../store/toastStore';

export function RatingStars({ rating = 0, count, size = 'h-4 w-4', showNumber = false }) {
  const rounded = Math.round(rating * 2) / 2;
  return (
    <div className="inline-flex items-center gap-1" aria-label={`Rated ${rating} out of 5`}>
      <div className="flex">
        {[1, 2, 3, 4, 5].map((i) => (
          <Star key={i} className={`${size} ${i <= rounded ? 'fill-amber-400 text-amber-400' : i - 0.5 === rounded ? 'fill-amber-200 text-amber-400' : 'text-slate-300'}`} />
        ))}
      </div>
      {showNumber && rating > 0 && <span className="text-sm font-medium">{Number(rating).toFixed(1)}</span>}
      {count !== undefined && <span className="text-xs text-slate-500">({count})</span>}
    </div>
  );
}

export function PriceTag({ product, large = false }) {
  const onSale = product.discountPercent > 0;
  return (
    <div className="flex flex-wrap items-baseline gap-x-2">
      <span className={`font-bold ${large ? 'text-3xl' : 'text-base'}`}>{formatNaira(product.salePrice)}</span>
      {onSale && <span className={`text-slate-400 line-through ${large ? 'text-lg' : 'text-sm'}`}>{formatNaira(product.price)}</span>}
      {onSale && large && <span className="rounded-md bg-red-50 px-2 py-0.5 text-sm font-semibold text-red-600">Save {Math.round(product.discountPercent)}%</span>}
    </div>
  );
}

export function StockBadge({ product }) {
  if (product.stockStatus === 'out_of_stock') return <span className="text-sm font-medium text-red-600">Out of stock</span>;
  if (product.stockStatus === 'low_stock') return <span className="text-sm font-medium text-amber-600">Only {product.stockQuantity} left</span>;
  return <span className="text-sm font-medium text-brand-700">In stock</span>;
}

export function ProductImage({ src, alt, className = '' }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return <div className={`flex items-center justify-center bg-slate-100 text-slate-300 ${className}`}><ImageOff className="h-10 w-10" /></div>;
  }
  return <img src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} className={`object-cover ${className}`} />;
}

// The heart. Guests get sent to login; logged-in users toggle instantly.
export function WishlistButton({ productId, className = '' }) {
  const saved = useWishlistStore((s) => s.items.some((i) => i.product.id === productId));
  const toggle = useWishlistStore((s) => s.toggle);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const onClick = async (e) => {
    e.preventDefault(); // the card around it is a link
    e.stopPropagation();
    if (!hasSession()) {
      toast.info('Log in to save items to your wishlist');
      return navigate('/login', { state: { from: location.pathname + location.search } });
    }
    setBusy(true);
    try {
      const added = await toggle(productId);
      toast.success(added ? 'Added to wishlist' : 'Removed from wishlist');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <button onClick={onClick} disabled={busy} aria-pressed={saved} aria-label={saved ? 'Remove from wishlist' : 'Add to wishlist'}
      className={`flex h-9 w-9 items-center justify-center rounded-full bg-white/95 shadow-sm ring-1 ring-slate-200 transition hover:scale-105 ${className}`}>
      <Heart className={`h-[18px] w-[18px] ${saved ? 'fill-red-500 text-red-500' : 'text-slate-600'}`} />
    </button>
  );
}
