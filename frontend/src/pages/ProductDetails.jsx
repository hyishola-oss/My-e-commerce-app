import { Check, RotateCcw, ShieldCheck, ShoppingCart, Truck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import Button from '../components/ui/Button';
import { ErrorBox, PageSpinner } from '../components/ui/Feedback';
import QuantitySelector from '../components/ui/QuantitySelector';
import { ProductGrid } from '../components/product/ProductCard';
import ReviewsSection from '../components/product/ReviewsSection';
import { PriceTag, ProductImage, RatingStars, StockBadge, WishlistButton } from '../components/product/parts';
import { FREE_DELIVERY_FROM } from '../config/site';
import { useApi } from '../hooks/useApi';
import { useDocumentTitle } from '../hooks/misc';
import { formatNaira } from '../lib/format';
import { productService } from '../services';
import { useCartStore } from '../store/cartStore';
import { toast } from '../store/toastStore';
import NotFound from './NotFound';

export default function ProductDetails() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const addToCart = useCartStore((s) => s.add);
  const { data, loading, error, reload } = useApi(() => productService.get(slug), [slug]);
  const product = data?.product;

  const [selected, setSelected] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [busy, setBusy] = useState(false);
  useEffect(() => { setSelected(0); setQuantity(1); }, [slug]);
  useDocumentTitle(product?.name);
  // A link like /product/abc#reviews should land on the reviews once the page has loaded.
  useEffect(() => {
    if (product && location.hash === '#reviews') document.getElementById('reviews')?.scrollIntoView?.({ behavior: 'smooth' });
  }, [product?.id, location.hash]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading && !product) return <PageSpinner />;
  if (error?.status === 404) return <NotFound title="Product not found" text="This product may have been removed or is no longer available." />;
  if (error) return <div className="container-page py-10"><ErrorBox error={error} onRetry={reload} /></div>;
  if (!product) return null;

  const soldOut = product.stockStatus === 'out_of_stock';
  const maxQty = Math.max(1, Math.min(product.stockQuantity, 100));
  const images = product.images.length ? product.images : [{ id: 'none', url: null, altText: product.name }];
  const specs = Object.entries(product.specifications ?? {});

  const add = async (goToCart = false) => {
    setBusy(true);
    try {
      await addToCart(product, quantity);
      if (goToCart) navigate('/cart');
      else toast.success(`${quantity} × ${product.name} added to cart`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container-page py-6 sm:py-10">
      <nav aria-label="Breadcrumb" className="mb-5 flex flex-wrap items-center gap-1.5 text-sm text-slate-500">
        <Link to="/" className="hover:text-brand-700">Home</Link><span>/</span>
        <Link to="/shop" className="hover:text-brand-700">Shop</Link>
        {product.category && <><span>/</span><Link to={`/shop?category=${product.category.slug}`} className="hover:text-brand-700">{product.category.name}</Link></>}
        <span>/</span><span className="line-clamp-1 text-ink">{product.name}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-2 lg:gap-14">
        <div>
          <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-slate-50">
            <ProductImage src={images[selected]?.url} alt={images[selected]?.altText || product.name} className="aspect-square w-full" />
            {product.discountPercent > 0 && <span className="absolute left-4 top-4 rounded-lg bg-red-600 px-3 py-1.5 text-sm font-bold text-white">-{Math.round(product.discountPercent)}%</span>}
          </div>
          {images.length > 1 && (
            <div className="mt-3 grid grid-cols-5 gap-2.5 sm:gap-3">
              {images.map((img, i) => (
                <button key={img.id} onClick={() => setSelected(i)} aria-label={`Show image ${i + 1}`} aria-current={i === selected}
                  className={`overflow-hidden rounded-xl border-2 bg-slate-50 transition ${i === selected ? 'border-brand-700' : 'border-transparent hover:border-slate-300'}`}>
                  <ProductImage src={img.url} alt="" className="aspect-square w-full" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          {product.category && <p className="text-sm font-semibold uppercase tracking-wide text-brand-700">{product.category.name}</p>}
          <h1 className="mt-1 text-2xl font-extrabold leading-tight tracking-tight sm:text-4xl">{product.name}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            {product.reviewCount > 0
              ? <a href="#reviews" className="rounded hover:opacity-80"><RatingStars rating={product.avgRating} count={product.reviewCount} size="h-5 w-5" showNumber /></a>
              : <span className="text-sm text-slate-500">No reviews yet</span>}
            <span className="text-slate-300">|</span><StockBadge product={product} />
          </div>
          <div className="mt-5"><PriceTag product={product} large /></div>
          {product.description && <p className="mt-5 whitespace-pre-line leading-7 text-slate-600">{product.description}</p>}

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <QuantitySelector value={quantity} onChange={setQuantity} max={maxQty} disabled={soldOut} />
            <Button size="lg" className="flex-1 sm:flex-none sm:px-10" loading={busy} disabled={soldOut} onClick={() => add(false)}>
              <ShoppingCart className="h-5 w-5" />{soldOut ? 'Out of stock' : 'Add to cart'}
            </Button>
            <WishlistButton productId={product.id} className="!h-12 !w-12 !bg-white" />
          </div>
          {!soldOut && <Button variant="dark" size="lg" full className="mt-3" disabled={busy} onClick={() => add(true)}>Buy now</Button>}

          <ul className="mt-7 space-y-3 rounded-2xl bg-slate-50 p-5 text-sm">
            <li className="flex items-center gap-3"><Truck className="h-5 w-5 text-brand-700" />Free delivery on orders over {formatNaira(FREE_DELIVERY_FROM)}</li>
            <li className="flex items-center gap-3"><ShieldCheck className="h-5 w-5 text-brand-700" />Secure payment with Paystack</li>
            <li className="flex items-center gap-3"><RotateCcw className="h-5 w-5 text-brand-700" />Easy returns, see our <Link className="link" to="/policies/returns">return policy</Link></li>
          </ul>
        </div>
      </div>

      {specs.length > 0 && (
        <section className="mt-14">
          <h2 className="text-xl font-bold">Specifications</h2>
          <dl className="mt-4 overflow-hidden rounded-2xl border border-slate-200">
            {specs.map(([k, v], i) => (
              <div key={k} className={`grid grid-cols-3 gap-4 px-5 py-3.5 text-sm ${i % 2 ? 'bg-white' : 'bg-slate-50'}`}>
                <dt className="font-medium text-slate-500">{k}</dt><dd className="col-span-2 flex items-center gap-2">{v === true ? <Check className="h-4 w-4 text-brand-700" /> : String(v)}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      <ReviewsSection product={product} onChanged={reload} />

      {product.related?.length > 0 && (
        <section className="mt-16">
          <h2 className="mb-6 text-xl font-bold sm:text-2xl">You may also like</h2>
          <ProductGrid products={product.related} />
        </section>
      )}
    </div>
  );
}
