import { CheckCircle2, XCircle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Button from '../components/ui/Button';
import { PageSpinner } from '../components/ui/Feedback';
import { useDocumentTitle } from '../hooks/misc';
import { newsletterService } from '../services';

// The link at the bottom of every newsletter email lands here, with a signed token in the address.
export default function Unsubscribe() {
  useDocumentTitle('Unsubscribe');
  const [params] = useSearchParams();
  const email = params.get('email');
  const token = params.get('token');
  const [state, setState] = useState(email && token ? 'working' : 'invalid');
  const started = useRef(false);

  useEffect(() => {
    if (!email || !token || started.current) return;
    started.current = true;
    newsletterService.unsubscribe(email, token).then(() => setState('done')).catch(() => setState('invalid'));
  }, [email, token]);

  if (state === 'working') return <PageSpinner />;
  const done = state === 'done';
  const Icon = done ? CheckCircle2 : XCircle;
  return (
    <div className="container-page max-w-lg py-16">
      <div className="card p-8 text-center">
        <span className={`mx-auto flex h-14 w-14 items-center justify-center rounded-full ${done ? 'bg-brand-50 text-brand-600' : 'bg-red-50 text-red-600'}`}><Icon className="h-8 w-8" /></span>
        <h1 className="mt-4 text-2xl font-bold">{done ? 'You have been unsubscribed' : 'This link is not valid'}</h1>
        <p className="mt-2 text-slate-600">{done ? `${email} will no longer receive our newsletter. You will still get emails about your orders.` : 'The unsubscribe link is incomplete or has been changed. Please use the link from the latest email we sent you.'}</p>
        <Button to="/" variant="secondary" className="mt-6">Back to the shop</Button>
      </div>
    </div>
  );
}
