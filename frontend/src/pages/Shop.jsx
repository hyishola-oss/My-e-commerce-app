import { SlidersHorizontal, Search, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Button from '../components/ui/Button';
import { EmptyState, ErrorBox } from '../components/ui/Feedback';
import Pagination from '../components/ui/Pagination';
import { ProductGrid } from '../components/product/ProductCard';
import { useApi } from '../hooks/useApi';
import { useDocumentTitle } from '../hooks/misc';
import { formatNaira, plural } from '../lib/format';
import { productService } from '../services';

const SORTS = [
  ['newest', 'Newest arrivals'], ['popular', 'Most popular'], ['price_asc', 'Price: low to high'],
  ['price_desc', 'Price: high to low'], ['rating', 'Top rated'],
];

function FilterPanel({ params, update, categories, clearAll, hasFilters }) {
  const category = params.get('category') ?? '';
  const [min, setMin] = useState(params.get('minPrice') ?? '');
  const [max, setMax] = useState(params.get('maxPrice') ?? '');
  useEffect(() => { setMin(params.get('minPrice') ?? ''); setMax(params.get('maxPrice') ?? ''); }, [params]);

  const applyPrice = (e) => { e?.preventDefault(); update({ minPrice: min, maxPrice: max }); };
  const group = 'border-b border-slate-100 py-5 first:pt-0';
  const title = 'mb-3 text-sm font-semibold';
  const row = 'flex cursor-pointer items-center gap-2.5 py-1 text-sm text-slate-700 hover:text-ink';

  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <h2 className="text-base font-bold">Filters</h2>
        {hasFilters && <button onClick={clearAll} className="text-sm font-medium text-brand-700 hover:underline">Clear all</button>}
      </div>
      <div className={group}>
        <h3 className={title}>Category</h3>
        <label className={row}><input type="radio" name="cat" checked={!category} onChange={() => update({ category: '' })} className="accent-brand-700" />All categories</label>
        {categories.map((c) => (
          <div key={c.id}>
            <label className={`${row} font-medium`}><input type="radio" name="cat" checked={category === c.slug} onChange={() => update({ category: c.slug })} className="accent-brand-700" />{c.name}</label>
            {c.children.map((k) => (
              <label key={k.id} className={`${row} pl-6`}><input type="radio" name="cat" checked={category === k.slug} onChange={() => update({ category: k.slug })} className="accent-brand-700" />{k.name}</label>
            ))}
          </div>
        ))}
      </div>
      <form onSubmit={applyPrice} className={group}>
        <h3 className={title}>Price (₦)</h3>
        <div className="flex items-center gap-2">
          <input aria-label="Minimum price" inputMode="numeric" placeholder="Min" value={min} onChange={(e) => setMin(e.target.value.replace(/\D/g, ''))} className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-brand-600" />
          <span className="text-slate-400">–</span>
          <input aria-label="Maximum price" inputMode="numeric" placeholder="Max" value={max} onChange={(e) => setMax(e.target.value.replace(/\D/g, ''))} className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-brand-600" />
        </div>
        <Button type="submit" variant="secondary" size="sm" full className="mt-3">Apply</Button>
      </form>
      <div className={group}>
        <h3 className={title}>Availability</h3>
        <label className={row}><input type="checkbox" checked={params.get('inStock') === 'true'} onChange={(e) => update({ inStock: e.target.checked ? 'true' : '' })} className="h-4 w-4 accent-brand-700" />In stock only</label>
        <label className={row}><input type="checkbox" checked={params.get('onSale') === 'true'} onChange={(e) => update({ onSale: e.target.checked ? 'true' : '' })} className="h-4 w-4 accent-brand-700" />On sale</label>
      </div>
      <div className={`${group} border-b-0`}>
        <h3 className={title}>Customer rating</h3>
        {[4, 3, 2].map((r) => (
          <label key={r} className={row}><input type="radio" name="rating" checked={params.get('minRating') === String(r)} onChange={() => update({ minRating: String(r) })} className="accent-brand-700" />{r}★ &amp; up</label>
        ))}
        <label className={row}><input type="radio" name="rating" checked={!params.get('minRating')} onChange={() => update({ minRating: '' })} className="accent-brand-700" />Any rating</label>
      </div>
    </div>
  );
}

export default function Shop() {
  const [params, setParams] = useSearchParams();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const page = Math.max(1, Number(params.get('page')) || 1);
  const sort = params.get('sort') || 'newest';
  const search = params.get('search') || '';
  const category = params.get('category') || '';

  const { data: catData } = useApi(() => productService.categories(), []);
  const categories = catData?.categories ?? [];
  const activeCategory = categories.flatMap((c) => [c, ...c.children]).find((c) => c.slug === category);
  useDocumentTitle(search ? `Search: ${search}` : activeCategory?.name ?? 'Shop');

  // The URL is the single source of truth for filters: shareable links, working back button.
  const query = useMemo(() => {
    const q = { page, limit: 12, sort };
    for (const k of ['search', 'category', 'minPrice', 'maxPrice', 'minRating']) if (params.get(k)) q[k] = params.get(k);
    for (const k of ['inStock', 'onSale', 'featured', 'bestSeller']) if (params.get(k) === 'true') q[k] = true;
    return q;
  }, [params, page, sort]);

  const { data, loading, error, reload } = useApi(() => productService.list(query), [JSON.stringify(query)]);
  const products = data?.items ?? [];
  const pagination = data?.pagination;

  const update = (changes) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) (v === '' || v == null) ? next.delete(k) : next.set(k, v);
    if (!('page' in changes)) next.delete('page'); // any filter change goes back to page 1
    setParams(next);
  };
  const clearAll = () => setParams(search ? { search } : {});
  const filterKeys = ['category', 'minPrice', 'maxPrice', 'minRating', 'inStock', 'onSale', 'featured', 'bestSeller'];
  const hasFilters = filterKeys.some((k) => params.get(k));

  const chips = [
    search && ['search', `“${search}”`], activeCategory && ['category', activeCategory.name],
    params.get('minPrice') && ['minPrice', `From ${formatNaira(params.get('minPrice'))}`],
    params.get('maxPrice') && ['maxPrice', `Up to ${formatNaira(params.get('maxPrice'))}`],
    params.get('minRating') && ['minRating', `${params.get('minRating')}★ & up`],
    params.get('inStock') && ['inStock', 'In stock'], params.get('onSale') && ['onSale', 'On sale'],
    params.get('featured') && ['featured', 'Featured'], params.get('bestSeller') && ['bestSeller', 'Best sellers'],
  ].filter(Boolean);

  return (
    <div className="container-page py-8">
      <h1 className="text-2xl font-bold sm:text-3xl">{search ? <>Results for “{search}”</> : activeCategory?.name ?? 'All products'}</h1>
      {activeCategory?.description && <p className="mt-1 text-slate-500">{activeCategory.description}</p>}

      <div className="mt-6 flex items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <p className="text-sm text-slate-500" aria-live="polite">{pagination ? plural(pagination.total, 'product') : '\u00A0'}</p>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" className="lg:hidden" onClick={() => setFiltersOpen(true)}><SlidersHorizontal className="h-4 w-4" />Filters</Button>
          <label className="flex items-center gap-2 text-sm"><span className="hidden text-slate-500 sm:inline">Sort by</span>
            <select value={sort} onChange={(e) => update({ sort: e.target.value })} className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-sm outline-none focus:border-brand-600">
              {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
        </div>
      </div>

      {chips.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {chips.map(([key, label]) => (
            <button key={key} onClick={() => update({ [key]: '' })} className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1.5 text-xs font-medium text-brand-800 hover:bg-brand-100">
              {label}<X className="h-3.5 w-3.5" aria-label="Remove filter" />
            </button>
          ))}
        </div>
      )}

      <div className="mt-6 grid gap-8 lg:grid-cols-[250px_1fr]">
        <aside className="hidden lg:block"><FilterPanel params={params} update={update} categories={categories} clearAll={clearAll} hasFilters={hasFilters} /></aside>
        <div className={loading && products.length ? 'opacity-60 transition' : 'transition'}>
          {error ? <ErrorBox error={error} onRetry={reload} />
            : !loading && products.length === 0 ? (
              <EmptyState icon={Search} title="No products found" text="Try a different search or remove some filters."
                action={<Button variant="secondary" onClick={() => setParams({})}>Clear search &amp; filters</Button>} />
            ) : (
              <>
                <ProductGrid products={products} loading={loading} skeletons={12} className="lg:grid-cols-3" />
                <Pagination page={pagination?.page ?? page} totalPages={pagination?.totalPages ?? 1} onChange={(p) => { update({ page: p }); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />
              </>
            )}
        </div>
      </div>

      {filtersOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Filters">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setFiltersOpen(false)} />
          <div className="absolute inset-y-0 right-0 flex w-[88%] max-w-sm flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 p-4"><span className="font-semibold">Filter products</span>
              <button onClick={() => setFiltersOpen(false)} aria-label="Close filters" className="rounded-lg p-2 hover:bg-slate-100"><X className="h-5 w-5" /></button></div>
            <div className="flex-1 overflow-y-auto p-5"><FilterPanel params={params} update={update} categories={categories} clearAll={clearAll} hasFilters={hasFilters} /></div>
            <div className="border-t border-slate-100 p-4"><Button full onClick={() => setFiltersOpen(false)}>Show {pagination ? plural(pagination.total, 'result') : 'results'}</Button></div>
          </div>
        </div>
      )}
    </div>
  );
}
