import { useEffect, useState, useCallback } from 'react';
import { Check, Trash2, UserPlus, X } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { api } from '../../lib/api';
import { PageHeader, PageLoader, Empty, StatusBadge, Modal, ConfirmModal, Field, ErrorBox, useToast, Spinner } from '../../components/ui';
import { fmtDate } from '../../lib/utils';

const blank = { full_name: '', email: '', password: '', role: 'teacher', phone: '' };

export default function Users() {
  const toast = useToast();
  const [users, setUsers] = useState(null);
  const [tab, setTab] = useState('pending');
  const [del, setDel] = useState(null);
  const [busy, setBusy] = useState(false);
  const [add, setAdd] = useState(false);
  const [form, setForm] = useState(blank);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    const { data } = await supabase.from('profiles').select('*').order('created_at', { ascending: false });
    setUsers(data || []);
  }, []);
  useEffect(() => { load(); }, [load]);

  const approve = async (u) => {
    const { error } = await supabase.from('profiles').update({ approved: true }).eq('id', u.id);
    if (error) return toast(error.message, 'error');
    toast(`${u.full_name} approved`); load();
  };
  const remove = async () => {
    setBusy(true);
    try { await api(`/api/admin/users/${del.id}`, { method: 'DELETE' }); toast('User deleted'); setDel(null); load(); }
    catch (e) { toast(e.message, 'error'); }
    setBusy(false);
  };
  const create = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try { await api('/api/admin/users', { method: 'POST', body: form }); toast('User created and approved'); setAdd(false); setForm(blank); load(); }
    catch (e2) { setErr(e2.message); }
    setBusy(false);
  };

  if (!users) return <PageLoader />;
  const pending = users.filter((u) => !u.approved);
  const list = tab === 'pending' ? pending : users.filter((u) => u.approved && (tab === 'all' || u.role === tab));
  const tabs = [['pending', `Pending (${pending.length})`], ['all', 'All'], ['teacher', 'Teachers'], ['parent', 'Parents'], ['student', 'Students'], ['admin', 'Admins']];

  return (
    <>
      <PageHeader title="Users & Approvals" subtitle="Approve new sign-ups and manage all accounts.">
        <button className="btn-primary" onClick={() => { setErr(''); setAdd(true); }}><UserPlus className="h-4 w-4" />Add user</button>
      </PageHeader>
      <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
        {tabs.map(([k, l]) => (<button key={k} onClick={() => setTab(k)} className={`whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-semibold ${tab === k ? 'bg-brand-600 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'}`}>{l}</button>))}
      </div>
      <div className="card overflow-x-auto">
        {list.length === 0 ? <Empty title={tab === 'pending' ? 'No pending approvals' : 'No users'} /> : (
          <table className="w-full"><thead><tr><th className="th">Name</th><th className="th">Email</th><th className="th">Role</th><th className="th">Status</th><th className="th">Joined</th><th className="th" /></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {list.map((u) => (
                <tr key={u.id}>
                  <td className="td font-medium">{u.full_name}</td><td className="td text-slate-500">{u.email}</td>
                  <td className="td"><StatusBadge status={u.role} /></td><td className="td"><StatusBadge status={u.approved ? 'Approved' : 'Pending'} /></td>
                  <td className="td text-slate-500">{fmtDate(u.created_at)}</td>
                  <td className="td"><div className="flex justify-end gap-2">
                    {!u.approved && <button className="btn-success btn-sm" onClick={() => approve(u)}><Check className="h-4 w-4" />Approve</button>}
                    <button className="btn-secondary btn-sm !text-red-600" onClick={() => setDel(u)} title={u.approved ? 'Delete' : 'Reject'}>{u.approved ? <Trash2 className="h-4 w-4" /> : <X className="h-4 w-4" />}{!u.approved && 'Reject'}</button>
                  </div></td>
                </tr>
              ))}
            </tbody></table>
        )}
      </div>

      <ConfirmModal open={!!del} onClose={() => setDel(null)} onConfirm={remove} busy={busy} title="Delete account?" text={`This permanently removes ${del?.full_name} (${del?.email}) and their login.`} />
      <Modal open={add} onClose={() => setAdd(false)} title="Add a user">
        <form onSubmit={create} className="space-y-4">
          <ErrorBox message={err} />
          <Field label="Role"><select className="input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>{['teacher', 'parent', 'student', 'admin'].map((r) => <option key={r} value={r}>{r[0].toUpperCase() + r.slice(1)}</option>)}</select></Field>
          <Field label="Full name"><input className="input" required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} /></Field>
          <Field label="Email"><input className="input" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
          <Field label="Phone"><input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
          <Field label="Temporary password"><input className="input" type="text" required minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></Field>
          <div className="flex justify-end gap-2"><button type="button" className="btn-secondary" onClick={() => setAdd(false)}>Cancel</button><button className="btn-primary" disabled={busy}>{busy && <Spinner className="h-4 w-4 !text-white" />}Create user</button></div>
        </form>
      </Modal>
    </>
  );
}
