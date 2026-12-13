import { useEffect, useState, useCallback } from 'react';
import { Plus, Pencil, Trash2, Search } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { api } from '../../lib/api';
import { PageHeader, PageLoader, Empty, Modal, ConfirmModal, Field, ErrorBox, useToast, Spinner } from '../../components/ui';
import { fmtDate } from '../../lib/utils';

const blank = { full_name: '', roll_number: '', class_id: '', parent_id: '', gender: 'Male', date_of_birth: '', address: '', student_email: '', student_password: '', profile_id: '' };

export default function Students() {
  const toast = useToast();
  const [students, setStudents] = useState(null);
  const [classes, setClasses] = useState([]);
  const [parents, setParents] = useState([]);
  const [studentAccounts, setStudentAccounts] = useState([]);
  const [q, setQ] = useState('');
  const [classFilter, setClassFilter] = useState('');
  const [modal, setModal] = useState(null);
  const [del, setDel] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    const [s, c, p, sa] = await Promise.all([
      supabase.from('students').select('*, classes(name,section), parent:parent_id(full_name)').order('full_name'),
      supabase.from('classes').select('id,name,section').order('name').order('section'),
      supabase.from('profiles').select('id,full_name,email').eq('role', 'parent').eq('approved', true).order('full_name'),
      supabase.from('profiles').select('id,full_name,email').eq('role', 'student').eq('approved', true).order('full_name'),
    ]);
    setStudents(s.data || []); setClasses(c.data || []); setParents(p.data || []); setStudentAccounts(sa.data || []);
  }, []);
  useEffect(() => { load(); }, [load]);

  const save = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      if (modal.id) {
        const { error } = await supabase.from('students').update({
          full_name: modal.full_name.trim(), roll_number: modal.roll_number.trim(), class_id: modal.class_id || null, parent_id: modal.parent_id || null,
          gender: modal.gender || null, date_of_birth: modal.date_of_birth || null, address: modal.address || null, profile_id: modal.profile_id || null,
        }).eq('id', modal.id);
        if (error) throw new Error(error.code === '23505' ? 'That roll number already exists in this class (or that login is already linked).' : error.message);
        toast('Student updated');
      } else {
        await api('/api/admin/students', { method: 'POST', body: modal });
        toast('Student admitted');
      }
      setModal(null); load();
    } catch (e2) { setErr(e2.message); }
    setBusy(false);
  };
  const remove = async () => {
    setBusy(true);
    try { await api(`/api/admin/students/${del.id}`, { method: 'DELETE' }); toast('Student deleted'); setDel(null); load(); }
    catch (e) { toast(e.message, 'error'); }
    setBusy(false);
  };

  if (!students) return <PageLoader />;
  const shown = students.filter((s) => (!classFilter || s.class_id === classFilter) && (s.full_name.toLowerCase().includes(q.toLowerCase()) || s.roll_number.toLowerCase().includes(q.toLowerCase())));
  const set = (k) => (e) => setModal({ ...modal, [k]: e.target.value });
  const freeAccounts = studentAccounts.filter((a) => !students.some((s) => s.profile_id === a.id && s.id !== modal?.id));

  return (
    <>
      <PageHeader title="Students" subtitle="Admissions: add, edit and remove students.">
        <button className="btn-primary" onClick={() => { setErr(''); setModal({ ...blank }); }}><Plus className="h-4 w-4" />Admit student</button>
      </PageHeader>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1"><Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" /><input className="input !pl-9" placeholder="Search by name or roll number" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <select className="input sm:!w-56" value={classFilter} onChange={(e) => setClassFilter(e.target.value)}><option value="">All classes</option>{classes.map((c) => <option key={c.id} value={c.id}>{c.name} - {c.section}</option>)}</select>
      </div>
      <div className="card overflow-x-auto">
        {shown.length === 0 ? <Empty title="No students found" text="Use 'Admit student' to add the first one." /> : (
          <table className="w-full"><thead><tr><th className="th">Roll</th><th className="th">Name</th><th className="th">Class</th><th className="th">Parent</th><th className="th">Login</th><th className="th">Admitted</th><th className="th" /></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {shown.map((s) => (
                <tr key={s.id}>
                  <td className="td font-mono">{s.roll_number}</td><td className="td font-medium">{s.full_name}</td>
                  <td className="td">{s.classes ? `${s.classes.name} - ${s.classes.section}` : <span className="text-amber-600">Unassigned</span>}</td>
                  <td className="td">{s.parent?.full_name || <span className="text-slate-400">Not linked</span>}</td>
                  <td className="td">{s.profile_id ? <span className="badge bg-emerald-100 text-emerald-700">Linked</span> : <span className="text-slate-400">None</span>}</td>
                  <td className="td text-slate-500">{fmtDate(s.admission_date)}</td>
                  <td className="td"><div className="flex justify-end gap-1">
                    <button className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label="Edit" onClick={() => { setErr(''); setModal({ ...blank, ...s, class_id: s.class_id || '', parent_id: s.parent_id || '', profile_id: s.profile_id || '', date_of_birth: s.date_of_birth || '', address: s.address || '', gender: s.gender || '' }); }}><Pencil className="h-4 w-4" /></button>
                    <button className="rounded-lg p-2 text-red-500 hover:bg-red-50" aria-label="Delete" onClick={() => setDel(s)}><Trash2 className="h-4 w-4" /></button>
                  </div></td>
                </tr>
              ))}
            </tbody></table>
        )}
      </div>

      <Modal open={!!modal} onClose={() => setModal(null)} title={modal?.id ? 'Edit student' : 'Admit new student'} wide>
        {modal && (
          <form onSubmit={save} className="space-y-4">
            <ErrorBox message={err} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Full name"><input className="input" required value={modal.full_name} onChange={set('full_name')} /></Field>
              <Field label="Roll number"><input className="input" required value={modal.roll_number} onChange={set('roll_number')} /></Field>
              <Field label="Class & section"><select className="input" required value={modal.class_id} onChange={set('class_id')}><option value="">-- Select --</option>{classes.map((c) => <option key={c.id} value={c.id}>{c.name} - {c.section}</option>)}</select></Field>
              <Field label="Parent account"><select className="input" value={modal.parent_id} onChange={set('parent_id')}><option value="">-- Not linked --</option>{parents.map((p) => <option key={p.id} value={p.id}>{p.full_name} ({p.email})</option>)}</select></Field>
              <Field label="Gender"><select className="input" value={modal.gender} onChange={set('gender')}><option>Male</option><option>Female</option><option>Other</option></select></Field>
              <Field label="Date of birth"><input className="input" type="date" value={modal.date_of_birth} onChange={set('date_of_birth')} /></Field>
            </div>
            <Field label="Address"><input className="input" value={modal.address} onChange={set('address')} /></Field>
            <div className="rounded-lg bg-slate-50 p-4">
              <p className="mb-3 text-sm font-semibold">Student login (optional)</p>
              <Field label="Link an existing student account"><select className="input" value={modal.profile_id} onChange={set('profile_id')}><option value="">-- None --</option>{freeAccounts.map((a) => <option key={a.id} value={a.id}>{a.full_name} ({a.email})</option>)}</select></Field>
              {!modal.id && !modal.profile_id && (
                <div className="mt-3 grid gap-4 sm:grid-cols-2">
                  <Field label="...or create login: email"><input className="input" type="email" value={modal.student_email} onChange={set('student_email')} /></Field>
                  <Field label="Password"><input className="input" type="text" minLength={6} value={modal.student_password} onChange={set('student_password')} /></Field>
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2"><button type="button" className="btn-secondary" onClick={() => setModal(null)}>Cancel</button><button className="btn-primary" disabled={busy}>{busy && <Spinner className="h-4 w-4 !text-white" />}{modal.id ? 'Save changes' : 'Admit student'}</button></div>
          </form>
        )}
      </Modal>
      <ConfirmModal open={!!del} onClose={() => setDel(null)} onConfirm={remove} busy={busy} title="Delete student?" text={`This permanently deletes ${del?.full_name} with their attendance, fees and results.`} />
    </>
  );
}
