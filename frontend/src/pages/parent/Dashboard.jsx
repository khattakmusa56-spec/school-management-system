import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, Wallet, FileText, MessageSquare } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { PageHeader, PageLoader, Empty } from '../../components/ui';
import { buildReport, money, gradeColor } from '../../lib/utils';

// Parent portal: attendance, fee status and results for every child in one place
export default function ParentDashboard() {
  const { profile } = useAuth();
  const [kids, setKids] = useState(null);

  useEffect(() => {
    (async () => {
      const { data: students } = await supabase.from('students').select('*, classes(name,section,profiles:teacher_id(full_name))').order('full_name');
      const ids = (students || []).map((s) => s.id);
      if (!ids.length) return setKids([]);
      const [att, fees, res] = await Promise.all([
        supabase.from('attendance_summary').select('*').in('student_id', ids),
        supabase.from('fee_vouchers').select('*').in('student_id', ids).order('month', { ascending: false }),
        supabase.from('exam_results').select('*').in('student_id', ids),
      ]);
      setKids(students.map((s) => {
        const a = (att.data || []).find((x) => x.student_id === s.id);
        const f = (fees.data || []).filter((x) => x.student_id === s.id);
        const r = (res.data || []).filter((x) => x.student_id === s.id);
        const exams = [...new Set(r.map((x) => x.exam_name))];
        const latestExam = exams[exams.length - 1];
        return { ...s, att: a, unpaid: f.filter((x) => x.status === 'Unpaid'), report: latestExam ? { exam: latestExam, ...buildReport(r.filter((x) => x.exam_name === latestExam)) } : null };
      }));
    })();
  }, []);

  if (!kids) return <PageLoader />;
  return (
    <>
      <PageHeader title={`Welcome, ${profile.full_name}`} subtitle="Your children at a glance." />
      {kids.length === 0 ? <div className="card"><Empty title="No children linked to your account yet" text="Please ask the school admin to link your children to this account." /></div> : (
        <div className="grid gap-6 xl:grid-cols-2">
          {kids.map((k) => (
            <div key={k.id} className="card overflow-hidden">
              <div className="flex items-center gap-4 border-b border-slate-100 bg-gradient-to-r from-brand-50 to-white p-5">
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-600 text-xl font-bold text-white">{k.full_name[0]}</div>
                <div><p className="text-lg font-bold">{k.full_name}</p><p className="text-sm text-slate-500">{k.classes ? `${k.classes.name} - ${k.classes.section}` : 'No class'} | Roll #{k.roll_number}</p></div>
              </div>
              <div className="grid gap-4 p-5 sm:grid-cols-3">
                <Link to="/parent/attendance" className="rounded-lg bg-slate-50 p-4 hover:bg-slate-100">
                  <CalendarCheck className="mb-2 h-5 w-5 text-brand-600" /><p className="text-xs uppercase text-slate-500">Attendance</p>
                  <p className={`text-2xl font-bold ${k.att && k.att.percentage < 75 ? 'text-red-600' : 'text-slate-900'}`}>{k.att ? `${k.att.percentage}%` : '-'}</p>
                  {k.att && <p className="text-xs text-slate-400">{k.att.present_days}P / {k.att.late_days}L / {k.att.absent_days}A</p>}
                </Link>
                <Link to="/parent/fees" className="rounded-lg bg-slate-50 p-4 hover:bg-slate-100">
                  <Wallet className="mb-2 h-5 w-5 text-brand-600" /><p className="text-xs uppercase text-slate-500">Fees</p>
                  {k.unpaid.length ? (<><p className="text-2xl font-bold text-red-600">{k.unpaid.length} due</p><p className="text-xs text-slate-400">{money(k.unpaid.reduce((a, x) => a + Number(x.amount), 0))}</p></>) : <p className="text-2xl font-bold text-emerald-600">All paid</p>}
                </Link>
                <Link to="/parent/results" className="rounded-lg bg-slate-50 p-4 hover:bg-slate-100">
                  <FileText className="mb-2 h-5 w-5 text-brand-600" /><p className="text-xs uppercase text-slate-500">Latest result</p>
                  {k.report ? (<><p className="text-2xl font-bold">{k.report.pct}%</p><span className={`badge ${gradeColor(k.report.grade)}`}>Grade {k.report.grade}</span></>) : <p className="text-sm text-slate-400">Not published</p>}
                </Link>
              </div>
              <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-sm">
                <span className="text-slate-500">Class teacher: <b className="text-slate-700">{k.classes?.profiles?.full_name || 'Not assigned'}</b></span>
                <Link to="/parent/messages" className="inline-flex items-center gap-1 font-semibold text-brand-600 hover:underline"><MessageSquare className="h-4 w-4" />Contact</Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
