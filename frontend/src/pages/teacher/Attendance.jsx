import { useEffect, useState } from 'react';
import { Save, CheckCheck } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { PageHeader, PageLoader, Empty, useToast, Spinner } from '../../components/ui';
import { today } from '../../lib/utils';

const OPTIONS = [
  ['Present', 'bg-emerald-600 text-white', 'text-emerald-700 border-emerald-300 hover:bg-emerald-50'],
  ['Late', 'bg-amber-500 text-white', 'text-amber-700 border-amber-300 hover:bg-amber-50'],
  ['Absent', 'bg-red-600 text-white', 'text-red-700 border-red-300 hover:bg-red-50'],
];

export default function Attendance() {
  const { profile } = useAuth();
  const toast = useToast();
  const [classes, setClasses] = useState(null);
  const [classId, setClassId] = useState('');
  const [date, setDate] = useState(today());
  const [students, setStudents] = useState([]);
  const [status, setStatus] = useState({});
  const [existing, setExisting] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    supabase.from('classes').select('*').eq('teacher_id', profile.id).order('name').then(({ data }) => { setClasses(data || []); setClassId(data?.[0]?.id || ''); });
  }, [profile.id]);

  useEffect(() => {
    if (!classId) return;
    setLoading(true);
    (async () => {
      const { data: st } = await supabase.from('students').select('id,full_name,roll_number').eq('class_id', classId).order('roll_number');
      const { data: att } = await supabase.from('attendance').select('student_id,status').eq('class_id', classId).eq('date', date);
      const map = {};
      (st || []).forEach((s) => { map[s.id] = 'Present'; });
      (att || []).forEach((a) => { map[a.student_id] = a.status; });
      setStudents(st || []); setStatus(map); setExisting((att || []).length > 0); setLoading(false);
    })();
  }, [classId, date]);

  const save = async () => {
    setSaving(true);
    const rows = students.map((s) => ({ student_id: s.id, class_id: classId, date, status: status[s.id], marked_by: profile.id }));
    const { error } = await supabase.from('attendance').upsert(rows, { onConflict: 'student_id,date' });
    setSaving(false);
    if (error) return toast(error.message, 'error');
    setExisting(true); toast(`Attendance saved for ${rows.length} students`);
  };

  if (!classes) return <PageLoader />;
  if (!classes.length) return <><PageHeader title="Attendance" /><div className="card"><Empty title="No classes assigned" text="Ask the admin to assign you a class." /></div></>;
  const counts = { Present: 0, Late: 0, Absent: 0 };
  Object.values(status).forEach((v) => { counts[v] = (counts[v] || 0) + 1; });

  return (
    <>
      <PageHeader title="Daily Attendance" subtitle="Mark Present, Late or Absent for each student.">
        <select className="input !w-auto" value={classId} onChange={(e) => setClassId(e.target.value)}>{classes.map((c) => <option key={c.id} value={c.id}>{c.name} - {c.section}</option>)}</select>
        <input type="date" className="input !w-auto" value={date} max={today()} onChange={(e) => setDate(e.target.value || today())} />
      </PageHeader>
      {loading ? <PageLoader /> : students.length === 0 ? <div className="card"><Empty title="No students in this class" /></div> : (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <span className="badge bg-emerald-100 text-emerald-700">Present {counts.Present}</span>
            <span className="badge bg-amber-100 text-amber-700">Late {counts.Late}</span>
            <span className="badge bg-red-100 text-red-700">Absent {counts.Absent}</span>
            {existing && <span className="badge bg-sky-100 text-sky-700">Already saved for this date - you can edit</span>}
            <button className="btn-secondary btn-sm ml-auto" onClick={() => setStatus(Object.fromEntries(students.map((s) => [s.id, 'Present'])))}><CheckCheck className="h-4 w-4" />Mark all present</button>
          </div>
          <div className="card divide-y divide-slate-100">
            {students.map((s) => (
              <div key={s.id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3"><span className="w-8 font-mono text-sm text-slate-400">{s.roll_number}</span><span className="font-medium">{s.full_name}</span></div>
                <div className="flex gap-2">
                  {OPTIONS.map(([o, on, off]) => (
                    <button key={o} onClick={() => setStatus({ ...status, [s.id]: o })} className={`flex-1 rounded-lg border px-4 py-1.5 text-sm font-semibold transition sm:flex-none ${status[s.id] === o ? `${on} border-transparent` : `bg-white ${off}`}`}>{o}</button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className="sticky bottom-4 mt-4 flex justify-end"><button className="btn-primary px-6 py-2.5 shadow-lg" onClick={save} disabled={saving}>{saving ? <Spinner className="h-4 w-4 !text-white" /> : <Save className="h-4 w-4" />}Save attendance</button></div>
        </>
      )}
    </>
  );
}
