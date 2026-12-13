import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import AuthShell from '../components/AuthShell';
import { ErrorBox, Spinner } from '../components/ui';
import { supabase } from '../lib/supabase';

export default function Login() {
  const { signIn } = useAuth();
  const nav = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError(''); setBusy(true);
    const { data, error } = await signIn(email.trim(), password);
    if (error) { setError(error.message === 'Invalid login credentials' ? 'Wrong email or password.' : error.message); setBusy(false); return; }
    const { data: p } = await supabase.from('profiles').select('role,approved').eq('id', data.user.id).maybeSingle();
    setBusy(false);
    nav(p?.approved ? `/${p.role}` : '/pending');
  };

  return (
    <AuthShell title="Welcome back" subtitle="Sign in to your school account.">
      <form onSubmit={submit} className="space-y-4">
        <ErrorBox message={error} />
        <div><label className="label">Email</label><input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" /></div>
        <div><label className="label">Password</label><input className="input" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Your password" autoComplete="current-password" /></div>
        <button className="btn-primary w-full py-2.5" disabled={busy}>{busy && <Spinner className="h-4 w-4 !text-white" />}Sign in</button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-500">New to EduNest? <Link to="/register" className="font-semibold text-brand-600 hover:underline">Create an account</Link></p>
    </AuthShell>
  );
}
