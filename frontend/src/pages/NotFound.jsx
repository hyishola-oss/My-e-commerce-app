import Button from '../components/ui/Button';
import { useDocumentTitle } from '../hooks/misc';

export default function NotFound({ title = 'Page not found', text = "The page you're looking for doesn't exist or has moved." }) {
  useDocumentTitle(title);
  return (
    <div className="container-page flex min-h-[55vh] flex-col items-center justify-center py-16 text-center">
      <p className="text-7xl font-black text-brand-100">404</p>
      <h1 className="mt-2 text-2xl font-bold">{title}</h1>
      <p className="mt-2 max-w-md text-slate-500">{text}</p>
      <div className="mt-6 flex gap-3"><Button to="/">Go home</Button><Button to="/shop" variant="secondary">Browse shop</Button></div>
    </div>
  );
}
