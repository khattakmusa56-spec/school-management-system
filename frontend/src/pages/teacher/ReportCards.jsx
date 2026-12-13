import { useEffect, useState } from 'react';
import { Printer, ArrowLeft } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import ReportCard from '../../components/ReportCard';
import { PageHeader, PageLoader, Empty } from '../../components/ui';
import { buildReport, gradeColor } from '../../lib/utils';

export default function ReportCards() {
  const { profile } = useAuth();
  const [classes, setClasses] = useState(null);
  const [classId, setClassId] = useState('');
  const [students, setStudents] = useState([]);
  const [results, setResults] = useState([]);
  const [exam, setExam] = useState('');
  const [openId, setOpenId] = useState(null);

  useEffect(() => {
    supabase.from('classes').select('*, profiles:teacher_id(full_name)').eq('teacher_id', profile.id).order('name').then(({ data }) => { setClasses(data || []); setClassId(data?.[0]?.id || ''); });
  }, [profile.id]);

  useEffect(() => {
    if (!classId) return;
    setOpenId(null);
    (async () => {
      const { data: st } = await supabase.from('students').select('*, classes(name,section,profiles:teacher_id(full_name))').eq('class_id', classId).order('roll_number');
      setStudents(st || []);
      const ids = (st || []).map((s) => s.id);
      const { data: res } = ids.length ? await supabase.from('exam_results').select('*').in('student_id', ids).order('subject') : { data: [] };
      setResults(res || []);
      setExam([...new Set((res || []).map((r) => r.exam_name))][0] || '');
    })();
  }, [classId]);

  if (!classes) return <PageLoader />;
  if (!classes.length) return <><PageHeader title="Report Cards" /><div className="card"><Empty title="No classes assigned" /></div></>;
  const exams = [...new Set(results.map((r) => r.exam_name))];
  const rowsFor = (sid) => results.filter((r) => r.student_id === sid && r.exam_name === exam);

  if (openId) {
    const st = students.find((s) => s.id === openId);
    return (
      <>
        <PageHeader title="Report Card" subtitle={`${st.full_name} - ${exam}`}>
          <button className="btn-secondary" onClick={() => setOpenId(null)}><ArrowLeft className="h-4 w-4" />Back to class</button>
          <button className="btn-primary" onClick={() => window.print()}><Printer className="h-4 w-4" />Print / Save PDF</button>
        </PageHeader>
        <ReportCard student={st} exam={exam} rows={rowsFor(openId)} />
      </>
    );
  }

  return (
    <>
      <PageHeader title="Report Cards" subtitle="Generate printable report cards for your students.">
        <select className="input !w-auto" value={classId} onChange={(e) => setClassId(e.target.value)}>{classes.map((c) => <option key={c.id} value={c.id}>{c.name} - {c.section}</option>)}</select>
        {exams.length > 0 && <select className="input !w-auto" value={exam} onChange={(e) => setExam(e.target.value)}>{exams.map((x) => <option key={x}>{x}</option>)}</select>}
      </PageHeader>
      <div className="card overflow-x-auto">
        {exams.length === 0 ? <Empty title="No marks entered yet" text="Enter exam marks first, then report cards will be available here." /> : (
          <table className="w-full"><thead><tr><th className="th">Roll</th><th className="th">Student</th><th className="th">Subjects</th><th className="th">Total</th><th className="th">Percentage</th><th className="th">Grade</th><th className="th" /></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {students.map((s) => {
                const rows = rowsFor(s.id);
                const r = buildReport(rows);
                return (
                  <tr key={s.id}><td className="td font-mono">{s.roll_number}</td><td className="td font-medium">{s.full_name}</td><td className="td">{rows.length}</td>
                    <td className="td">{rows.length ? `${r.obtained} / ${r.total}` : '-'}</td><td className="td">{rows.length ? `${r.pct}%` : '-'}</td>
                    <td className="td">{rows.length ? <span className={`badge ${gradeColor(r.grade)}`}>{r.grade}</span> : '-'}</td>
                    <td className="td text-right"><button className="btn-secondary btn-sm" disabled={!rows.length} onClick={() => setOpenId(s.id)}>View report card</button></td></tr>
                );
              })}
            </tbody></table>
        )}
      </div>
    </>
  );
}
