import { useState } from 'react';
import { PasswordInput } from '../../components/ui/AuthCard';
import Button from '../../components/ui/Button';
import { Alert } from '../../components/ui/Feedback';
import Input from '../../components/ui/Input';
import { useDocumentTitle } from '../../hooks/misc';
import { authService } from '../../services';
import { useAuthStore } from '../../store/authStore';
import { toast } from '../../store/toastStore';

const msg = (err) => (err.details?.length ? err.details.map((d) => d.message).join('. ') : err.message);

function Card({ title, text, children }) {
  return <section className="card p-5 sm:p-7"><h2 className="text-lg font-bold">{title}</h2>{text && <p className="mt-1 text-sm text-slate-500">{text}</p>}<div className="mt-5">{children}</div></section>;
}

function PersonalInfo() {
  const user = useAuthStore((s) => s.user);
  const updateProfile = useAuthStore((s) => s.updateProfile);
  const [name, setName] = useState(user.fullName ?? '');
  const [phone, setPhone] = useState(user.phone ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const dirty = name.trim() !== (user.fullName ?? '') || phone.trim() !== (user.phone ?? '');

  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError(null);
    try { await updateProfile({ fullName: name.trim(), phone: phone.trim() || null }); toast.success('Profile updated'); }
    catch (err) { setError(msg(err)); } finally { setBusy(false); }
  };
  return (
    <Card title="Personal information">
      <form onSubmit={submit} className="space-y-4">
        {error && <Alert type="error">{error}</Alert>}
        <Input label="Full name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
        <Input label="Phone number" type="tel" autoComplete="tel" placeholder="0801 234 5678" value={phone} onChange={(e) => setPhone(e.target.value)} />
        <Button type="submit" loading={busy} disabled={!dirty || name.trim().length < 2}>Save changes</Button>
      </form>
    </Card>
  );
}

function ChangeEmail() {
  const user = useAuthStore((s) => s.user);
  const [form, setForm] = useState({ email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [done, setDone] = useState(null);

  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError(null); setDone(null);
    try { const r = await authService.changeEmail({ email: form.email.trim(), password: form.password }); setDone(r.message); setForm({ email: '', password: '' }); }
    catch (err) { setError(msg(err)); } finally { setBusy(false); }
  };
  return (
    <Card title="Email address" text={<>Your current email is <b>{user.email}</b>. We will send a confirmation link to the new address, and nothing changes until you click it.</>}>
      <form onSubmit={submit} className="space-y-4">
        {error && <Alert type="error">{error}</Alert>}
        {done && <Alert type="success">{done}</Alert>}
        <Input label="New email address" type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <PasswordInput label="Current password" autoComplete="current-password" hint="We ask for your password to make sure it's really you." value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        <Button type="submit" loading={busy} disabled={!form.email || !form.password}>Send confirmation link</Button>
      </form>
    </Card>
  );
}

function ChangePassword() {
  const [form, setForm] = useState({ current: '', next: '', confirm: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const problem = form.next && (form.next.length < 8 ? 'Use at least 8 characters' : !/[A-Za-z]/.test(form.next) || !/[0-9]/.test(form.next) ? 'Include at least one letter and one number' : null);
  const mismatch = form.confirm && form.confirm !== form.next ? 'Passwords do not match' : null;

  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError(null);
    try { await authService.changePassword({ currentPassword: form.current, newPassword: form.next }); toast.success('Your password has been changed'); setForm({ current: '', next: '', confirm: '' }); }
    catch (err) { setError(msg(err)); } finally { setBusy(false); }
  };
  return (
    <Card title="Change password">
      <form onSubmit={submit} className="space-y-4">
        {error && <Alert type="error">{error}</Alert>}
        <PasswordInput label="Current password" autoComplete="current-password" value={form.current} onChange={(e) => setForm({ ...form, current: e.target.value })} />
        <PasswordInput label="New password" autoComplete="new-password" hint="At least 8 characters, with a letter and a number" error={problem} value={form.next} onChange={(e) => setForm({ ...form, next: e.target.value })} />
        <PasswordInput label="Confirm new password" autoComplete="new-password" error={mismatch} value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} />
        <Button type="submit" loading={busy} disabled={!form.current || !form.next || Boolean(problem) || form.confirm !== form.next}>Update password</Button>
      </form>
    </Card>
  );
}

export default function Profile() {
  useDocumentTitle('Profile & security');
  return <div className="space-y-6"><PersonalInfo /><ChangeEmail /><ChangePassword /></div>;
}
