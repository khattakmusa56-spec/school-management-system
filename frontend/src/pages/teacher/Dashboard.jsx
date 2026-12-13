import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, GraduationCap, CalendarCheck, MessageSquare, ClipboardList, FileText } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { PageHeader, PageLoader, StatCard, Empty } from '../../components/ui';
import { today } from '../../lib/utils';

export default function TeacherDashboard() {
  const { profile } = useAuth();
  const [data, setData] = useState(null);

  useEffect(() => {
    (async () => {
      const { data: classes } = await supabase.from('classes').select('*, students(count)').eq('teacher_id', profile.id).order('name');
      const ids = (classes || []).map((c) => c.id);
      let marked = {};
      if (ids.length) {
        const { data: att } = await supabase.from('attendance').select('class_id,status').eq('date', today()).in('class_id', ids);
        (att || []).forEach((a) => { marked[a.class_id] = marked[a.class_id] || { Present: 0, Absent: 0, Late: 0 }; marked[a.class_id][a.status] += 1; });
      }
      setData({ classes: classes || [], marked });
    })();
  }, [profile.id]);

  if (!data) return <PageLoader />;
  const totalStudents = data.classes.reduce((a, c) => a + (c.students?.[0]?.count || 0), 0);
  const doneToday = data.classes.filter((c) => data.marked[c.id]).length;

  return (
    <>
      <PageHeader title={`Hello, ${profile.full_name}`} subtitle="Here are your classes for today." />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard icon={BookOpen} label="My classes" value={data.classes.length} color="brand" />
        <StatCard icon={GraduationCap} label="My students" value={totalStudents} color="sky" />
        <StatCard icon={CalendarCheck} label="Attendance done today" value={`${doneToday}/${data.classes.length}`} color={doneToday === data.classes.length && doneToday > 0 ? 'emerald' : 'amber'} />
      </div>

      {data.classes.length === 0 ? <div className="card"><Empty title="No classes assigned yet" text="Ask the school admin to assign you as a class teacher." /></div> : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.classes.map((c) => {
            const m = data.marked[c.id];
            return (
              <div key={c.id} className="card p-5">
                <div className="flex items-start justify-between"><div><p className="text-lg font-bold">{c.name}</p><span className="badge bg-brand-50 text-brand-700">Section {c.section}</span></div><span className="text-sm text-slate-500">{c.students?.[0]?.count || 0} students</span></div>
                <div className="mt-4 rounded-lg bg-slate-50 p-3 text-sm">
                  {m ? <p><b className="text-emerald-600">Marked today:</b> {m.Present} present, {m.Late} late, {m.Absent} absent</p> : <p className="text-amber-600">Attendance not marked yet today</p>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <h3 className="mb-3 mt-8 font-bold">Quick actions</h3>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[['/teacher/attendance', CalendarCheck, 'Mark attendance'], ['/teacher/marks', ClipboardList, 'Enter exam marks'], ['/teacher/reports', FileText, 'Report cards'], ['/teacher/messages', MessageSquare, 'Message parents']].map(([to, I, l]) => (
          <Link key={to} to={to} className="card flex items-center gap-3 p-4 font-semibold hover:border-brand-500 hover:text-brand-700"><I className="h-5 w-5 text-brand-600" />{l}</Link>
        ))}
      </div>
    </>
  );
}
