import { useEffect, useState, useCallback } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { PageHeader, PageLoader, Empty, Modal, ConfirmModal, Field, ErrorBox, useToast } from '../../components/ui';

const blank = { name: '', section: '', teacher_id: '' };

export default function Classes() {
  const toast = useToast();
  const [classes, setClasses] = useState(null);
  const [teachers, setTeachers] = useState([]);
  const [modal, setModal] = useState(null);
  const [del, setDel] = useState(null);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    const [c, t] = await Promise.all([
      supabase.from('classes').select('*, profiles:teacher_id(full_name), students(count)').order('name').order('section'),
      supabase.from('profiles').select('id,full_name').eq('role', 'teacher').eq('approved', true).order('full_name'),
    ]);
    setClasses(c.data || []); setTeachers(t.data || []);
  }, []);
  useEffect(() => { load(); }, [load]);

  const save = async (e) => {
    e.preventDefault(); setErr('');
    const payload = { name: modal.name.trim(), section: modal.section.trim().toUpperCase(), teacher_id: modal.teacher_id || null };
    const { error } = modal.id ? await supabase.from('classes').update(payload).eq('id', modal.id) : await supabase.from('classes').insert(payload);
    if (error) return setErr(error.code === '23505' ? 'That class and section already exist.' : error.message);
    toast(modal.id ? 'Class updated' : 'Class created'); setModal(null); load();
  };
  const remove = async () => {
    const { error } = await supabase.from('classes').delete().eq('id', del.id);
    if (error) return toast(error.message, 'error');
    toast('Class deleted'); setDel(null); load();
  };

  if (!classes) return <PageLoader />;
  return (
    <>
      <PageHeader title="Classes & Sections" subtitle="Create classes, sections and assign class teachers.">
        <button className="btn-primary" onClick={() => { setErr(''); setModal({ ...blank }); }}><Plus className="h-4 w-4" />New class</button>
      </PageHeader>
      {classes.length === 0 ? <div className="card"><Empty title="No classes yet" text="Create your first class to start admitting students." /></div> : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {classes.map((c) => (
            <div key={c.id} className="card p-5">
              <div className="flex items-start justify-between">
                <div><p className="text-lg font-bold">{c.name}</p><span className="badge bg-brand-50 text-brand-700">Section {c.section}</span></div>
                <div className="flex gap-1">
                  <button className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" onClick={() => { setErr(''); setModal({ id: c.id, name: c.name, section: c.section, teacher_id: c.teacher_id || '' }); }} aria-label="Edit"><Pencil className="h-4 w-4" /></button>
                  <button className="rounded-lg p-2 text-red-500 hover:bg-red-50" onClick={() => setDel(c)} aria-label="Delete"><Trash2 className="h-4 w-4" /></button>
                </div>
              </div>
              <dl className="mt-4 space-y-1 text-sm">
                <div className="flex justify-between"><dt className="text-slate-500">Class teacher</dt><dd className="font-medium">{c.profiles?.full_name || <span className="text-amber-600">Not assigned</span>}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-500">Students</dt><dd className="font-medium">{c.students?.[0]?.count || 0}</dd></div>
              </dl>
            </div>
          ))}
        </div>
      )}
      <Modal open={!!modal} onClose={() => setModal(null)} title={modal?.id ? 'Edit class' : 'New class'}>
        {modal && (
          <form onSubmit={save} className="space-y-4">
            <ErrorBox message={err} />
            <Field label="Class name"><input className="input" required placeholder="e.g. Grade 5" value={modal.name} onChange={(e) => setModal({ ...modal, name: e.target.value })} /></Field>
            <Field label="Section"><input className="input" required maxLength={3} placeholder="e.g. A" value={modal.section} onChange={(e) => setModal({ ...modal, section: e.target.value })} /></Field>
            <Field label="Assign class teacher">
              <select className="input" value={modal.teacher_id} onChange={(e) => setModal({ ...modal, teacher_id: e.target.value })}>
                <option value="">-- No teacher --</option>{teachers.map((t) => <option key={t.id} value={t.id}>{t.full_name}</option>)}
              </select>
              {teachers.length === 0 && <p className="mt-1 text-xs text-amber-600">No approved teachers yet. Approve or add teachers under Users.</p>}
            </Field>
            <div className="flex justify-end gap-2"><button type="button" className="btn-secondary" onClick={() => setModal(null)}>Cancel</button><button className="btn-primary">Save</button></div>
          </form>
        )}
      </Modal>
      <ConfirmModal open={!!del} onClose={() => setDel(null)} onConfirm={remove} title="Delete class?" text={`Delete ${del?.name} - ${del?.section}? Its students will stay in the system but become unassigned.`} />
    </>
  );
}
