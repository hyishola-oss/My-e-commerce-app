import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import AuthCard, { PasswordInput } from '../components/ui/AuthCard';
import Button from '../components/ui/Button';
import { Alert } from '../components/ui/Feedback';
import Input from '../components/ui/Input';
import { useDocumentTitle } from '../hooks/misc';
import { useAuthStore } from '../store/authStore';
import { toast } from '../store/toastStore';

export default function Login() {
  useDocumentTitle('Log in');
  const login = useAuthStore((s) => s.login);
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const verified = location.hash.includes('type=signup'); // Supabase sends people back here after they click the email link
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const user = await login(form.email.trim(), form.password);
      toast.success(`Welcome back${user.fullName ? ', ' + user.fullName.split(' ')[0] : ''}!`);
      navigate(location.state?.from && location.state.from !== '/login' ? location.state.from : '/', { replace: true });
    } catch (err) {
      setError(err.code === 'EMAIL_NOT_VERIFIED' ? 'Please verify your email first. Check your inbox for the confirmation link.' : err.message);
      setBusy(false);
    }
  };

  return (
    <AuthCard title="Welcome back" subtitle="Log in to see your orders, wishlist and saved addresses."
      footer={<>New here? <Link className="link" to="/register" state={location.state}>Create an account</Link></>}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        {verified && <Alert type="success">Your email is verified. You can log in now.</Alert>}
        {error && <Alert type="error">{error}</Alert>}
        <Input label="Email address" type="email" autoComplete="email" required value={form.email} onChange={set('email')} />
        <PasswordInput label="Password" autoComplete="current-password" required value={form.password} onChange={set('password')} />
        <div className="text-right"><Link to="/forgot-password" className="link text-sm">Forgot password?</Link></div>
        <Button type="submit" full size="lg" loading={busy} disabled={!form.email || !form.password}>Log in</Button>
      </form>
    </AuthCard>
  );
}
