import { MailCheck } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthCard, { PasswordInput } from '../components/ui/AuthCard';
import Button from '../components/ui/Button';
import { Alert } from '../components/ui/Feedback';
import Input from '../components/ui/Input';
import { useDocumentTitle } from '../hooks/misc';
import { authService } from '../services';
import { toast } from '../store/toastStore';

export function ForgotPassword() {
  useDocumentTitle('Forgot password');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try { await authService.forgotPassword(email.trim()); setSent(true); } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  if (sent) {
    return (
      <AuthCard title="Check your email">
        <div className="flex flex-col items-center text-center">
          <div className="rounded-full bg-brand-50 p-4 text-brand-700"><MailCheck className="h-8 w-8" /></div>
          <p className="mt-4 text-sm text-slate-600">If an account exists for <b>{email}</b>, a password reset link is on its way. It can take a few minutes.</p>
          <Button to="/login" variant="secondary" full className="mt-6">Back to log in</Button>
        </div>
      </AuthCard>
    );
  }
  return (
    <AuthCard title="Forgot your password?" subtitle="Enter your email and we'll send you a link to reset it."
      footer={<Link className="link" to="/login">Back to log in</Link>}>
      <form onSubmit={submit} className="space-y-4">
        {error && <Alert type="error">{error}</Alert>}
        <Input label="Email address" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <Button type="submit" full size="lg" loading={busy} disabled={!email}>Send reset link</Button>
      </form>
    </AuthCard>
  );
}

// The email link opens this page with the one-time token in the URL after the "#".
export function ResetPassword() {
  useDocumentTitle('Reset password');
  const navigate = useNavigate();
  const token = useMemo(() => {
    const h = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    return h.get('type') === 'recovery' ? h.get('access_token') : null;
  }, []);
  const [form, setForm] = useState({ password: '', confirm: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  if (!token) {
    return (
      <AuthCard title="Link expired or invalid" footer={<Link className="link" to="/login">Back to log in</Link>}>
        <Alert type="warning">This password reset link is invalid or has expired. Please request a new one.</Alert>
        <Button to="/forgot-password" full size="lg" className="mt-5">Request a new link</Button>
      </AuthCard>
    );
  }

  const problem = form.password.length < 8 ? 'Use at least 8 characters'
    : !/[A-Za-z]/.test(form.password) || !/[0-9]/.test(form.password) ? 'Include at least one letter and one number'
    : form.confirm && form.confirm !== form.password ? 'Passwords do not match' : null;

  const submit = async (e) => {
    e.preventDefault();
    if (problem || form.confirm !== form.password) return;
    setBusy(true); setError(null);
    try {
      await authService.resetPassword(form.password, token);
      toast.success('Password updated. Please log in with your new password.');
      navigate('/login', { replace: true });
    } catch (err) {
      setError(err.status === 401 ? 'This link has expired. Please request a new one.' : err.message);
      setBusy(false);
    }
  };

  return (
    <AuthCard title="Choose a new password">
      <form onSubmit={submit} className="space-y-4">
        {error && <Alert type="error">{error}</Alert>}
        <PasswordInput label="New password" autoComplete="new-password" hint="At least 8 characters, with a letter and a number" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} error={form.password ? problem : undefined} />
        <PasswordInput label="Confirm new password" autoComplete="new-password" value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} />
        <Button type="submit" full size="lg" loading={busy} disabled={Boolean(problem) || form.confirm !== form.password}>Update password</Button>
      </form>
    </AuthCard>
  );
}
