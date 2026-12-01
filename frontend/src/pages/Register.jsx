import { MailCheck } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import AuthCard, { PasswordInput } from '../components/ui/AuthCard';
import Button from '../components/ui/Button';
import { Alert } from '../components/ui/Feedback';
import Input from '../components/ui/Input';
import { useDocumentTitle } from '../hooks/misc';
import { useAuthStore } from '../store/authStore';

// Same rules the server enforces, so people see problems before submitting.
export function validateRegister(f) {
  const e = {};
  if (f.fullName.trim().length < 2) e.fullName = 'Enter your full name';
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.trim())) e.email = 'Enter a valid email address';
  if (f.phone && !/^\+?[0-9]{7,15}$/.test(f.phone.replace(/[\s-]/g, ''))) e.phone = 'Enter a valid phone number';
  if (f.password.length < 8) e.password = 'Use at least 8 characters';
  else if (!/[A-Za-z]/.test(f.password) || !/[0-9]/.test(f.password)) e.password = 'Include at least one letter and one number';
  if (f.confirm !== f.password) e.confirm = 'Passwords do not match';
  return e;
}

export default function Register() {
  useDocumentTitle('Create account');
  const register = useAuthStore((s) => s.register);
  const location = useLocation();
  const [form, setForm] = useState({ fullName: '', email: '', phone: '', password: '', confirm: '' });
  const [touched, setTouched] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const errors = validateRegister(form);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const show = (k) => (touched[k] ? errors[k] : undefined);
  const blur = (k) => () => setTouched((t) => ({ ...t, [k]: true }));

  const submit = async (e) => {
    e.preventDefault();
    setTouched({ fullName: true, email: true, phone: true, password: true, confirm: true });
    if (Object.keys(errors).length) return;
    setBusy(true);
    setError(null);
    try {
      await register({ fullName: form.fullName.trim(), email: form.email.trim(), password: form.password, ...(form.phone ? { phone: form.phone } : {}) });
      setDone(true);
    } catch (err) {
      setError(err.details?.length ? err.details.map((d) => d.message).join('. ') : err.message);
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <AuthCard title="Check your email">
        <div className="flex flex-col items-center text-center">
          <div className="rounded-full bg-brand-50 p-4 text-brand-700"><MailCheck className="h-8 w-8" /></div>
          <p className="mt-4 text-sm text-slate-600">We sent a confirmation link to <b>{form.email}</b>. Click it to activate your account, then log in.</p>
          <Button to="/login" state={location.state} full size="lg" className="mt-6">Go to log in</Button>
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Create your account" subtitle="Track orders, save favourites and check out faster."
      footer={<>Already have an account? <Link className="link" to="/login" state={location.state}>Log in</Link></>}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error && <Alert type="error">{error}</Alert>}
        <Input label="Full name" autoComplete="name" value={form.fullName} onChange={set('fullName')} onBlur={blur('fullName')} error={show('fullName')} />
        <Input label="Email address" type="email" autoComplete="email" value={form.email} onChange={set('email')} onBlur={blur('email')} error={show('email')} />
        <Input label="Phone (optional)" type="tel" autoComplete="tel" placeholder="0801 234 5678" value={form.phone} onChange={set('phone')} onBlur={blur('phone')} error={show('phone')} />
        <PasswordInput label="Password" autoComplete="new-password" hint="At least 8 characters, with a letter and a number" value={form.password} onChange={set('password')} onBlur={blur('password')} error={show('password')} />
        <PasswordInput label="Confirm password" autoComplete="new-password" value={form.confirm} onChange={set('confirm')} onBlur={blur('confirm')} error={show('confirm')} />
        <Button type="submit" full size="lg" loading={busy}>Create account</Button>
        <p className="text-center text-xs text-slate-500">By signing up you agree to our <Link className="link" to="/policies/terms">Terms</Link> and <Link className="link" to="/policies/privacy">Privacy Policy</Link>.</p>
      </form>
    </AuthCard>
  );
}
