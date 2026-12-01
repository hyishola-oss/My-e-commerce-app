import { ChevronLeft, ChevronRight } from 'lucide-react';

// Shows: 1 … 4 5 [6] 7 8 … 20
function pageWindow(page, total) {
  const pages = new Set([1, total, page, page - 1, page + 1, page - 2, page + 2]);
  const list = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  return list.flatMap((p, i) => (i > 0 && p - list[i - 1] > 1 ? ['…' + p, p] : [p]));
}

export default function Pagination({ page, totalPages, onChange }) {
  if (totalPages <= 1) return null;
  const btn = 'inline-flex h-10 min-w-10 items-center justify-center rounded-lg border px-3 text-sm font-medium transition';
  return (
    <nav aria-label="Pagination" className="mt-10 flex flex-wrap items-center justify-center gap-1.5">
      <button className={`${btn} border-slate-300 hover:bg-slate-50 disabled:opacity-40`} disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Previous page">
        <ChevronLeft className="h-4 w-4" />
      </button>
      {pageWindow(page, totalPages).map((p) =>
        typeof p === 'string' ? <span key={p} className="px-1 text-slate-400">…</span> : (
          <button key={p} onClick={() => onChange(p)} aria-current={p === page ? 'page' : undefined}
            className={`${btn} ${p === page ? 'border-brand-700 bg-brand-700 text-white' : 'border-slate-300 hover:bg-slate-50'}`}>{p}</button>
        ))}
      <button className={`${btn} border-slate-300 hover:bg-slate-50 disabled:opacity-40`} disabled={page >= totalPages} onClick={() => onChange(page + 1)} aria-label="Next page">
        <ChevronRight className="h-4 w-4" />
      </button>
    </nav>
  );
}
