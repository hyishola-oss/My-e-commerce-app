import { ShoppingCart } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useCartStore } from '../../store/cartStore';
import { toast } from '../../store/toastStore';
import { PriceTag, ProductImage, RatingStars, WishlistButton } from './parts';

export function ProductCardSkeleton() {
  return (
    <div className="card overflow-hidden" aria-hidden>
      <div className="skeleton aspect-square w-full rounded-none" />
      <div className="space-y-2.5 p-4">
        <div className="skeleton h-3 w-1/3" /><div className="skeleton h-4 w-5/6" /><div className="skeleton h-4 w-1/2" />
        <div className="skeleton mt-3 h-10 w-full rounded-xl" />
      </div>
    </div>
  );
}

export function ProductGrid({ products, loading, skeletons = 8, className = '' }) {
  return (
    <div className={`grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4 ${className}`}>
      {loading && !products?.length
        ? Array.from({ length: skeletons }, (_, i) => <ProductCardSkeleton key={i} />)
        : products.map((p) => <ProductCard key={p.id} product={p} />)}
    </div>
  );
}

export default function ProductCard({ product }) {
  const add = useCartStore((s) => s.add);
  const [adding, setAdding] = useState(false);
  const soldOut = product.stockStatus === 'out_of_stock';

  const onAdd = async () => {
    setAdding(true);
    try {
      await add(product, 1);
      toast.success(`${product.name} added to cart`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setAdding(false);
    }
  };

  return (
    <article className="group card flex flex-col overflow-hidden transition hover:shadow-lg">
      <Link to={`/product/${product.slug}`} className="relative block aspect-square overflow-hidden bg-slate-100">
        <ProductImage src={product.image} alt={product.name} className="h-full w-full transition duration-500 group-hover:scale-105" />
        {product.discountPercent > 0 && !soldOut && (
          <span className="absolute left-2.5 top-2.5 rounded-md bg-red-600 px-2 py-1 text-xs font-bold text-white">-{Math.round(product.discountPercent)}%</span>
        )}
        {soldOut && <span className="absolute inset-0 flex items-center justify-center bg-white/70 text-sm font-bold uppercase tracking-wide text-slate-700">Sold out</span>}
        <WishlistButton productId={product.id} className="absolute right-2.5 top-2.5" />
      </Link>
      <div className="flex flex-1 flex-col p-3.5 sm:p-4">
        {product.category && <p className="text-xs font-medium uppercase tracking-wide text-slate-400">{product.category.name}</p>}
        <Link to={`/product/${product.slug}`} className="mt-1 line-clamp-2 min-h-10 text-sm font-semibold leading-5 hover:text-brand-700">{product.name}</Link>
        <div className="mt-1.5 min-h-5">
          {product.reviewCount > 0 && <RatingStars rating={product.avgRating} count={product.reviewCount} size="h-3.5 w-3.5" />}
        </div>
        <div className="mt-2"><PriceTag product={product} /></div>
        {product.stockStatus === 'low_stock' && <p className="mt-1 text-xs font-medium text-amber-600">Only {product.stockQuantity} left</p>}
        <button onClick={onAdd} disabled={soldOut || adding}
          className="mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-ink text-sm font-semibold text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400">
          <ShoppingCart className="h-4 w-4" />{soldOut ? 'Unavailable' : adding ? 'Adding…' : 'Add to cart'}
        </button>
      </div>
    </article>
  );
}
