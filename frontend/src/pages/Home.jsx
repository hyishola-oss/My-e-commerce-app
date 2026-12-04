import { ArrowRight, Headphones, Quote, RotateCcw, ShieldCheck, Star, Truck } from 'lucide-react';
import { Link } from 'react-router-dom';
import Newsletter from '../components/layout/Newsletter';
import Button from '../components/ui/Button';
import { ErrorBox } from '../components/ui/Feedback';
import { ProductGrid } from '../components/product/ProductCard';
import { ProductImage } from '../components/product/parts';
import { FREE_DELIVERY_FROM, TESTIMONIALS } from '../config/site';
import { useApi } from '../hooks/useApi';
import { useDocumentTitle } from '../hooks/misc';
import { formatNaira } from '../lib/format';
import { productService } from '../services';

function Section({ title, subtitle, to, children }) {
  return (
    <section className="container-page mt-16">
      <div className="mb-6 flex items-end justify-between gap-4">
        <div><h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h2>{subtitle && <p className="mt-1 text-slate-500">{subtitle}</p>}</div>
        {to && <Link to={to} className="hidden shrink-0 items-center gap-1 text-sm font-semibold text-brand-700 hover:underline sm:flex">View all <ArrowRight className="h-4 w-4" /></Link>}
      </div>
      {children}
    </section>
  );
}

function ProductRow({ query, title, subtitle, to, count = 4 }) {
  const { data, loading, error, reload } = useApi(() => productService.list(query), [JSON.stringify(query)]);
  if (!loading && !error && data?.items.length === 0) return null; // hide empty sections
  return (
    <Section title={title} subtitle={subtitle} to={to}>
      {error ? <ErrorBox error={error} onRetry={reload} /> : <ProductGrid products={data?.items ?? []} loading={loading} skeletons={count} />}
    </Section>
  );
}

const perks = [
  { icon: Truck, title: 'Fast delivery', text: `Free over ${formatNaira(FREE_DELIVERY_FROM)}` },
  { icon: ShieldCheck, title: 'Secure payments', text: 'Protected by Paystack' },
  { icon: RotateCcw, title: 'Easy returns', text: 'Hassle-free policy' },
  { icon: Headphones, title: 'Real support', text: 'We answer quickly' },
];
const tileColors = ['from-brand-700 to-brand-900', 'from-slate-700 to-slate-900', 'from-amber-600 to-orange-800', 'from-sky-700 to-indigo-900', 'from-rose-600 to-red-900', 'from-teal-600 to-cyan-900'];

export default function Home() {
  useDocumentTitle();
  const hero = useApi(() => productService.list({ featured: true, limit: 4 }), []);
  const cats = useApi(() => productService.categories(), []);
  const offers = useApi(() => productService.list({ onSale: true, sort: 'price_desc', limit: 4 }), []);
  const heroImages = (hero.data?.items ?? []).filter((p) => p.image).slice(0, 4);
  const topDiscount = Math.max(0, ...(offers.data?.items ?? []).map((p) => p.discountPercent));

  return (
    <>
      <section className="relative overflow-hidden bg-gradient-to-br from-brand-900 via-brand-800 to-brand-700 text-white">
        <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-brand-500/20 blur-3xl" aria-hidden />
        <div className="container-page grid items-center gap-10 py-14 sm:py-20 lg:grid-cols-2">
          <div className="animate-fade-in">
            <span className="inline-flex rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-semibold ring-1 ring-white/20">New season · New arrivals</span>
            <h1 className="mt-5 text-4xl font-extrabold leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl">Everything you need,<br />delivered to your door.</h1>
            <p className="mt-5 max-w-lg text-lg text-brand-100">Discover quality products at honest prices, with secure payment and tracking from checkout to delivery.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button to="/shop" variant="light" size="lg">Shop now <ArrowRight className="h-5 w-5" /></Button>
              <Link to="/shop?onSale=true" className="inline-flex h-12 items-center rounded-xl border border-white/30 px-7 font-semibold hover:bg-white/10">See offers</Link>
            </div>
          </div>
          {heroImages.length > 0 && (
            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              {heroImages.map((p, i) => (
                <Link key={p.id} to={`/product/${p.slug}`} className={`group relative overflow-hidden rounded-2xl bg-white/10 shadow-xl ring-1 ring-white/20 ${i % 2 ? 'translate-y-4' : ''}`}>
                  <ProductImage src={p.image} alt={p.name} className="aspect-square w-full transition duration-500 group-hover:scale-105" />
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-3 text-sm font-semibold">{p.name}</span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      <div className="container-page relative z-10 -mt-6 sm:-mt-8">
        <div className="card grid grid-cols-2 gap-4 p-5 lg:grid-cols-4">
          {perks.map(({ icon: Icon, title, text }) => (
            <div key={title} className="flex items-center gap-3">
              <span className="rounded-xl bg-brand-50 p-2.5 text-brand-700"><Icon className="h-5 w-5" /></span>
              <div><p className="text-sm font-semibold">{title}</p><p className="text-xs text-slate-500">{text}</p></div>
            </div>
          ))}
        </div>
      </div>

      {(cats.data?.categories ?? []).length > 0 && (
        <Section title="Shop by category" subtitle="Find exactly what you're looking for" to="/categories">
          <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            {cats.data.categories.slice(0, 4).map((c, i) => (
              <Link key={c.id} to={`/shop?category=${c.slug}`} className={`group relative flex h-36 flex-col justify-end overflow-hidden rounded-2xl bg-gradient-to-br p-5 text-white shadow-sm transition hover:shadow-lg sm:h-44 ${tileColors[i % tileColors.length]}`}>
                <span className="absolute -right-4 -top-6 text-[8rem] font-black leading-none text-white/10" aria-hidden>{c.name[0]}</span>
                <h3 className="relative text-lg font-bold">{c.name}</h3>
                <p className="relative flex items-center gap-1 text-sm text-white/80 group-hover:gap-2">Browse <ArrowRight className="h-4 w-4" /></p>
              </Link>
            ))}
          </div>
        </Section>
      )}

      <ProductRow query={{ featured: true, limit: 8 }} title="Featured products" subtitle="Hand-picked favourites" to="/shop?featured=true" count={8} />

      {topDiscount > 0 && (
        <section className="container-page mt-16">
          <div className="flex flex-col items-center justify-between gap-5 rounded-3xl bg-gradient-to-r from-red-600 to-orange-500 p-8 text-white sm:flex-row sm:p-10">
            <div><p className="text-sm font-semibold uppercase tracking-wider text-white/80">Special offers</p>
              <h2 className="mt-1 text-3xl font-extrabold sm:text-4xl">Save up to {Math.round(topDiscount)}% today</h2>
              <p className="mt-1 text-white/90">Limited-time discounts on selected products.</p></div>
            <Button to="/shop?onSale=true" variant="light" size="lg">Shop the offers</Button>
          </div>
        </section>
      )}

      <ProductRow query={{ sort: 'popular', bestSeller: true, limit: 4 }} title="Best sellers" subtitle="What everyone is buying" to="/shop?bestSeller=true" />
      <ProductRow query={{ sort: 'newest', limit: 4 }} title="New arrivals" subtitle="Fresh in this week" to="/shop?sort=newest" />
      <ProductRow query={{ onSale: true, sort: 'price_desc', limit: 4 }} title="On sale now" subtitle="Great products, lower prices" to="/shop?onSale=true" />

      <Section title="What our customers say">
        <div className="grid gap-5 md:grid-cols-3">
          {TESTIMONIALS.map((t) => (
            <figure key={t.name} className="card p-6">
              <Quote className="h-7 w-7 text-brand-200" />
              <div className="mt-3 flex">{Array.from({ length: 5 }, (_, i) => <Star key={i} className="h-4 w-4 fill-amber-400 text-amber-400" />)}</div>
              <blockquote className="mt-3 text-sm leading-6 text-slate-600">{t.text}</blockquote>
              <figcaption className="mt-4 text-sm font-semibold">{t.name} <span className="font-normal text-slate-400">· {t.city}</span></figcaption>
            </figure>
          ))}
        </div>
      </Section>

      <section className="container-page mt-16">
        <div className="rounded-3xl bg-brand-50 px-6 py-12 text-center sm:px-12">
          <h2 className="text-2xl font-bold sm:text-3xl">Get 10% off your first order</h2>
          <p className="mx-auto mt-2 max-w-md text-slate-600">Join our newsletter for new arrivals, exclusive offers and shopping tips.</p>
          <div className="mt-6 flex justify-center"><Newsletter /></div>
        </div>
      </section>
    </>
  );
}
