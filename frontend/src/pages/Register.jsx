import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Users, BookOpen, GraduationCap } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import AuthShell from '../components/AuthShell';
import { ErrorBox, Spinner } from '../components/ui';

const ROLES = [
  { id: 'parent', label: 'Parent', icon: Users },
  { id: 'teacher', label: 'Teacher', icon: BookOpen },
  { id: 'student', label: 'Student', icon: GraduationCap },
];

export default function Register() {
  const { signUp } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ full_name: '', email: '', phone: '', password: '', role: 'parent' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (f.password.length < 6) return setError('Password must be at least 6 characters.');
    setBusy(true);
    const { data, error } = await signUp(f.email.trim(), f.password, { full_name: f.full_name.trim(), role: f.role, phone: f.phone });
    setBusy(false);
    if (error) return setError(error.message);
    if (!data.session) return setError('Account created, but email confirmation is switched ON in Supabase. Turn off "Confirm email" (Authentication > Providers > Email) or confirm via the email link, then sign in.');
    nav('/pending');
  };

  return (
    <AuthShell title="Create your account" subtitle="An admin will approve your account before you can use it.">
      <form onSubmit={submit} className="space-y-4">
        <ErrorBox message={error} />
        <div>
          <label className="label">I am a</label>
          <div className="grid grid-cols-3 gap-2">
            {ROLES.map((r) => (
              <button type="button" key={r.id} onClick={() => setF({ ...f, role: r.id })}
                className={`flex flex-col items-center gap-1 rounded-lg border px-3 py-3 text-sm font-semibold transition ${f.role === r.id ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-slate-300 text-slate-600 hover:bg-slate-50'}`}>
                <r.icon className="h-5 w-5" />{r.label}
              </button>
            ))}
          </div>
        </div>
        <div><label className="label">Full name</label><input className="input" required value={f.full_name} onChange={set('full_name')} /></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label">Email</label><input className="input" type="email" required value={f.email} onChange={set('email')} /></div>
          <div><label className="label">Phone</label><input className="input" value={f.phone} onChange={set('phone')} placeholder="03xx-xxxxxxx" /></div>
        </div>
        <div><label className="label">Password</label><input className="input" type="password" required minLength={6} value={f.password} onChange={set('password')} placeholder="At least 6 characters" /></div>
        <button className="btn-primary w-full py-2.5" disabled={busy}>{busy && <Spinner className="h-4 w-4 !text-white" />}Create account</button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-500">Already registered? <Link to="/login" className="font-semibold text-brand-600 hover:underline">Sign in</Link></p>
    </AuthShell>
  );
}
