import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useChildren } from '../../components/useChildren';
import ChildPicker from '../../components/ChildPicker';
import { PageHeader, PageLoader, Empty, StatusBadge, StatCard } from '../../components/ui';
import { CalendarCheck, CheckCircle2, XCircle, Clock } from 'lucide-react';
import { attendancePct, fmtDate } from '../../lib/utils';

// Used by BOTH parents and students. RLS makes sure each only receives their own data.
export default function AttendanceView() {
  const { children, selected, setSelected, loading, current } = useChildren();
  const [rows, setRows] = useState(null);

  useEffect(() => {
    if (!selected) return;
    setRows(null);
    supabase.from('attendance').select('*').eq('student_id', selected).order('date', { ascending: false })
      .then(({ data }) => setRows(data || []));
  }, [selected]);

  if (loading) return <PageLoader />;
  if (!children.length) return <><PageHeader title="Attendance" /><div className="card"><Empty title="No student linked" text="Ask the school admin to link a student to your account." /></div></>;

  const pct = rows ? attendancePct(rows) : null;
  const count = (s) => (rows || []).filter((r) => r.status === s).length;

  return (
    <>
      <PageHeader title="Attendance" subtitle={current ? `${current.full_name} - ${current.classes?.name || ''} ${current.classes?.section || ''}` : ''}>
        <ChildPicker children={children} selected={selected} onChange={setSelected} />
      </PageHeader>
      {!rows ? <PageLoader /> : (
        <>
          <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard icon={CalendarCheck} label="Attendance %" value={pct == null ? '-' : `${pct}%`} hint={`${rows.length} days recorded`} color={pct != null && pct < 75 ? 'rose' : 'emerald'} />
            <StatCard icon={CheckCircle2} label="Present" value={count('Present')} color="emerald" />
            <StatCard icon={Clock} label="Late" value={count('Late')} color="amber" />
            <StatCard icon={XCircle} label="Absent" value={count('Absent')} color="rose" />
          </div>
          {pct != null && (
            <div className="card mb-6 p-5">
              <div className="mb-2 flex justify-between text-sm"><span className="font-semibold">Overall attendance</span><span className={pct < 75 ? 'font-bold text-red-600' : 'font-bold text-emerald-600'}>{pct}%{pct < 75 && ' - below 75% requirement'}</span></div>
              <div className="h-3 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${pct < 75 ? 'bg-red-500' : 'bg-emerald-500'}`} style={{ width: `${pct}%` }} /></div>
            </div>
          )}
          <div className="card overflow-hidden">
            {rows.length === 0 ? <Empty title="No attendance recorded yet" /> : (
              <div className="max-h-[480px] overflow-auto">
                <table className="w-full"><thead className="sticky top-0"><tr><th className="th">Date</th><th className="th">Day</th><th className="th">Status</th></tr></thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.map((r) => (<tr key={r.id}><td className="td">{fmtDate(r.date)}</td><td className="td text-slate-500">{new Date(r.date + 'T00:00').toLocaleDateString('en-GB', { weekday: 'long' })}</td><td className="td"><StatusBadge status={r.status} /></td></tr>))}
                  </tbody></table>
              </div>
            )}
          </div>
        </>
      )}
    </>
  );
}
