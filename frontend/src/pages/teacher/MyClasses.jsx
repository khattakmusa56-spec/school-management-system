import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { PageHeader, PageLoader, Empty } from '../../components/ui';
import { attendancePct } from '../../lib/utils';

export default function MyClasses() {
  const { profile } = useAuth();
  const [classes, setClasses] = useState(null);
  const [active, setActive] = useState('');
  const [students, setStudents] = useState([]);
  const [pcts, setPcts] = useState({});

  useEffect(() => {
    supabase.from('classes').select('*').eq('teacher_id', profile.id).order('name').then(({ data }) => {
      setClasses(data || []);
      setActive(data?.[0]?.id || '');
    });
  }, [profile.id]);

  useEffect(() => {
    if (!active) return;
    (async () => {
      const { data: st } = await supabase.from('students').select('*, parent:parent_id(full_name,email,phone)').eq('class_id', active).order('roll_number');
      setStudents(st || []);
      const { data: att } = await supabase.from('attendance').select('student_id,status').eq('class_id', active);
      const by = {};
      (att || []).forEach((a) => { (by[a.student_id] = by[a.student_id] || []).push(a); });
      const p = {};
      Object.keys(by).forEach((k) => { p[k] = attendancePct(by[k]); });
      setPcts(p);
    })();
  }, [active]);

  if (!classes) return <PageLoader />;
  if (!classes.length) return <><PageHeader title="My Classes" /><div className="card"><Empty title="No classes assigned yet" text="Ask the school admin to assign you to a class." /></div></>;

  return (
    <>
      <PageHeader title="My Classes & Students" subtitle="Student lists for the classes you teach.">
        <select className="input !w-auto" value={active} onChange={(e) => setActive(e.target.value)}>{classes.map((c) => <option key={c.id} value={c.id}>{c.name} - {c.section}</option>)}</select>
      </PageHeader>
      <div className="card overflow-x-auto">
        {students.length === 0 ? <Empty title="No students in this class yet" /> : (
          <table className="w-full"><thead><tr><th className="th">Roll</th><th className="th">Student</th><th className="th">Gender</th><th className="th">Parent</th><th className="th">Parent contact</th><th className="th">Attendance</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {students.map((s) => (
                <tr key={s.id}><td className="td font-mono">{s.roll_number}</td><td className="td font-medium">{s.full_name}</td><td className="td">{s.gender || '-'}</td>
                  <td className="td">{s.parent?.full_name || <span className="text-slate-400">Not linked</span>}</td><td className="td text-slate-500">{s.parent?.email || '-'}</td>
                  <td className="td">{pcts[s.id] == null ? '-' : <span className={`font-semibold ${pcts[s.id] < 75 ? 'text-red-600' : 'text-emerald-600'}`}>{pcts[s.id]}%</span>}</td></tr>
              ))}
            </tbody></table>
        )}
      </div>
    </>
  );
}
