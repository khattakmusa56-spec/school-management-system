import { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { PageHeader, PageLoader, Empty, Field, useToast, Spinner } from '../../components/ui';
import { gradeFor, gradeColor } from '../../lib/utils';

export default function Marks() {
  const { profile } = useAuth();
  const toast = useToast();
  const [classes, setClasses] = useState(null);
  const [classId, setClassId] = useState('');
  const [exam, setExam] = useState('Mid Term ' + new Date().getFullYear());
  const [subject, setSubject] = useState('');
  const [total, setTotal] = useState(100);
  const [students, setStudents] = useState([]);
  const [marks, setMarks] = useState({});
  const [known, setKnown] = useState({ exams: [], subjects: [] });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    supabase.from('classes').select('*').eq('teacher_id', profile.id).order('name').then(({ data }) => { setClasses(data || []); setClassId(data?.[0]?.id || ''); });
  }, [profile.id]);

  useEffect(() => {
    if (!classId) return;
    supabase.from('students').select('id,full_name,roll_number').eq('class_id', classId).order('roll_number').then(({ data }) => setStudents(data || []));
  }, [classId]);

  // load previously entered marks for this exam + subject (so teacher can edit them)
  useEffect(() => {
    if (!students.length) return;
    (async () => {
      const ids = students.map((s) => s.id);
      const { data } = await supabase.from('exam_results').select('student_id,exam_name,subject,marks_obtained,total_marks').in('student_id', ids);
      setKnown({ exams: [...new Set((data || []).map((r) => r.exam_name))], subjects: [...new Set((data || []).map((r) => r.subject))] });
      const m = {};
      (data || []).filter((r) => r.exam_name === exam.trim() && r.subject.toLowerCase() === subject.trim().toLowerCase()).forEach((r) => { m[r.student_id] = String(r.marks_obtained); if (r.total_marks) setTotal(Number(r.total_marks)); });
      setMarks(m);
    })();
  }, [students, exam, subject]);

  const save = async () => {
    if (!exam.trim() || !subject.trim()) return toast('Enter the exam name and subject', 'error');
    if (!(Number(total) > 0)) return toast('Total marks must be greater than 0', 'error');
    const rows = [];
    for (const s of students) {
      const v = marks[s.id];
      if (v === undefined || v === '') continue;
      const n = Number(v);
      if (Number.isNaN(n) || n < 0 || n > Number(total)) return toast(`Marks for ${s.full_name} must be between 0 and ${total}`, 'error');
      rows.push({ student_id: s.id, exam_name: exam.trim(), subject: subject.trim(), marks_obtained: n, total_marks: Number(total), entered_by: profile.id });
    }
    if (!rows.length) return toast('Enter marks for at least one student', 'error');
    setSaving(true);
    const { error } = await supabase.from('exam_results').upsert(rows, { onConflict: 'student_id,exam_name,subject' });
    setSaving(false);
    if (error) return toast(error.message, 'error');
    toast(`Saved ${subject} marks for ${rows.length} students (grades calculated automatically)`);
  };

  if (!classes) return <PageLoader />;
  if (!classes.length) return <><PageHeader title="Exam Marks" /><div className="card"><Empty title="No classes assigned" /></div></>;

  return (
    <>
      <PageHeader title="Exam Marks Entry" subtitle="Enter marks for one subject at a time. Grades are calculated automatically." />
      <div className="card mb-4 grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Class"><select className="input" value={classId} onChange={(e) => setClassId(e.target.value)}>{classes.map((c) => <option key={c.id} value={c.id}>{c.name} - {c.section}</option>)}</select></Field>
        <Field label="Exam"><input className="input" list="exams" value={exam} onChange={(e) => setExam(e.target.value)} placeholder="e.g. Mid Term 2026" /><datalist id="exams">{known.exams.map((x) => <option key={x} value={x} />)}</datalist></Field>
        <Field label="Subject"><input className="input" list="subjects" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="e.g. Mathematics" /><datalist id="subjects">{known.subjects.map((x) => <option key={x} value={x} />)}</datalist></Field>
        <Field label="Total marks"><input className="input" type="number" min="1" value={total} onChange={(e) => setTotal(e.target.value)} /></Field>
      </div>
      {students.length === 0 ? <div className="card"><Empty title="No students in this class" /></div> : (
        <>
          <div className="card overflow-x-auto">
            <table className="w-full"><thead><tr><th className="th">Roll</th><th className="th">Student</th><th className="th w-40">Marks obtained</th><th className="th">Percentage</th><th className="th">Grade</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {students.map((s) => {
                  const v = marks[s.id];
                  const has = v !== undefined && v !== '' && !Number.isNaN(Number(v)) && Number(total) > 0;
                  const pct = has ? (Number(v) / Number(total)) * 100 : null;
                  const bad = has && (Number(v) < 0 || Number(v) > Number(total));
                  return (
                    <tr key={s.id}><td className="td font-mono">{s.roll_number}</td><td className="td font-medium">{s.full_name}</td>
                      <td className="td"><input type="number" min="0" max={total} step="0.5" className={`input !w-32 ${bad ? '!border-red-500' : ''}`} value={v ?? ''} onChange={(e) => setMarks({ ...marks, [s.id]: e.target.value })} /> <span className="text-xs text-slate-400">/ {total}</span></td>
                      <td className="td">{pct != null && !bad ? `${Math.round(pct * 10) / 10}%` : '-'}</td>
                      <td className="td">{pct != null && !bad ? <span className={`badge ${gradeColor(gradeFor(pct))}`}>{gradeFor(pct)}</span> : '-'}</td></tr>
                  );
                })}
              </tbody></table>
          </div>
          <div className="sticky bottom-4 mt-4 flex justify-end"><button className="btn-primary px-6 py-2.5 shadow-lg" onClick={save} disabled={saving}>{saving ? <Spinner className="h-4 w-4 !text-white" /> : <Save className="h-4 w-4" />}Save marks</button></div>
        </>
      )}
    </>
  );
}
