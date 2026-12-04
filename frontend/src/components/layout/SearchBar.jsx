import { Search } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

export default function SearchBar({ className = '', onDone }) {
  const [params] = useSearchParams();
  const id = useId(); // the page has two search boxes (header + mobile menu): each needs its own id
  const [term, setTerm] = useState(params.get('search') ?? '');
  const navigate = useNavigate();

  // keep the box in sync when the URL changes (e.g. "clear filters")
  useEffect(() => { setTerm(params.get('search') ?? ''); }, [params]);

  const submit = (e) => {
    e.preventDefault();
    const q = term.trim();
    navigate(q ? `/shop?search=${encodeURIComponent(q)}` : '/shop');
    onDone?.();
  };

  return (
    <form onSubmit={submit} role="search" className={`relative ${className}`}>
      <label htmlFor={id} className="sr-only">Search products</label>
      <input id={id} type="search" value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Search for products…" maxLength={80}
        className="h-11 w-full rounded-full border border-slate-300 bg-slate-50 pl-5 pr-12 text-sm outline-none transition placeholder:text-slate-400 focus:border-brand-600 focus:bg-white focus:ring-2 focus:ring-brand-600/20" />
      <button type="submit" aria-label="Search" className="absolute inset-y-1 right-1 flex w-9 items-center justify-center rounded-full bg-brand-700 text-white hover:bg-brand-800">
        <Search className="h-4 w-4" />
      </button>
    </form>
  );
}
