import { Mail } from 'lucide-react';
import { useState } from 'react';
import { newsletterService } from '../../services';
import { toast } from '../../store/toastStore';
import Button from '../ui/Button';

export default function Newsletter({ dark = false }) {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await newsletterService.subscribe(email);
      setDone(true);
      setEmail('');
      toast.success("You're subscribed. Thank you!");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (done) return <p className={`text-sm font-medium ${dark ? 'text-brand-200' : 'text-brand-700'}`}>Thanks for subscribing! If you are new here, your welcome email is on its way.</p>;
  return (
    <form onSubmit={submit} className="flex w-full max-w-md flex-col gap-2 sm:flex-row">
      <label htmlFor={dark ? 'nl-footer' : 'nl-home'} className="sr-only">Newsletter email address</label>
      <div className="relative flex-1">
        <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input id={dark ? 'nl-footer' : 'nl-home'} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Your email address"
          className="h-11 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3 text-sm text-ink outline-none placeholder:text-slate-400 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20" />
      </div>
      <Button type="submit" loading={busy} variant={dark ? 'light' : 'primary'}>Subscribe</Button>
    </form>
  );
}
