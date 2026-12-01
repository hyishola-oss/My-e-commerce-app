import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ErrorBox, PageSpinner } from '../components/ui/Feedback';
import { useApi } from '../hooks/useApi';
import { useDocumentTitle } from '../hooks/misc';
import { productService } from '../services';

const colors = ['from-brand-700 to-brand-900', 'from-slate-700 to-slate-900', 'from-amber-600 to-orange-800', 'from-sky-700 to-indigo-900', 'from-rose-600 to-red-900', 'from-teal-600 to-cyan-900'];

export default function Categories() {
  useDocumentTitle('Categories');
  const { data, loading, error, reload } = useApi(() => productService.categories(), []);
  if (loading && !data) return <PageSpinner />;
  if (error) return <div className="container-page py-10"><ErrorBox error={error} onRetry={reload} /></div>;

  return (
    <div className="container-page py-8 sm:py-10">
      <h1 className="text-2xl font-bold sm:text-3xl">Shop by category</h1>
      <p className="mt-1 text-slate-500">Browse everything we sell, organised for you.</p>
      <div className="mt-8 grid gap-6 md:grid-cols-2">
        {data.categories.map((c, i) => (
          <section key={c.id} className="card overflow-hidden">
            <Link to={`/shop?category=${c.slug}`} className={`group relative flex h-32 items-end bg-gradient-to-br p-6 text-white ${colors[i % colors.length]}`}>
              <span className="absolute -right-3 -top-8 text-[9rem] font-black leading-none text-white/10" aria-hidden>{c.name[0]}</span>
              <div className="relative"><h2 className="text-xl font-bold">{c.name}</h2>
                {c.description && <p className="text-sm text-white/80">{c.description}</p>}</div>
              <ArrowRight className="relative ml-auto h-5 w-5 transition group-hover:translate-x-1" />
            </Link>
            {c.children.length > 0 && (
              <div className="flex flex-wrap gap-2 p-5">
                {c.children.map((k) => (
                  <Link key={k.id} to={`/shop?category=${k.slug}`} className="rounded-full border border-slate-200 px-4 py-2 text-sm font-medium hover:border-brand-600 hover:bg-brand-50 hover:text-brand-800">{k.name}</Link>
                ))}
              </div>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
