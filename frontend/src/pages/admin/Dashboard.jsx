import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, GraduationCap, School, UserCheck, Wallet, AlertCircle, Clock } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, PieChart, Pie, Cell, Legend } from 'recharts';
import { api } from '../../lib/api';
import { PageHeader, PageLoader, StatCard, ErrorBox } from '../../components/ui';
import { money, monthLabel } from '../../lib/utils';

const COLORS = { Present: '#10b981', Late: '#f59e0b', Absent: '#ef4444' };

export default function AdminDashboard() {
  const [s, setS] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => { api('/api/admin/stats').then(setS).catch((e) => setErr(e.message)); }, []);

  if (err) return <ErrorBox message={err} />;
  if (!s) return <PageLoader />;
  const att = Object.entries(s.attendanceToday).map(([name, value]) => ({ name, value }));
  const attTotal = att.reduce((a, b) => a + b.value, 0);

  return (
    <>
      <PageHeader title="School overview" subtitle="Live statistics from your school database." />
      {s.pending > 0 && (
        <Link to="/admin/users" className="mb-6 flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-800 hover:bg-amber-100">
          <Clock className="h-5 w-5" /><span className="font-semibold">{s.pending} account{s.pending > 1 ? 's' : ''} waiting for approval</span><span className="ml-auto text-sm underline">Review</span>
        </Link>
      )}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={GraduationCap} label="Students" value={s.students} color="brand" />
        <StatCard icon={UserCheck} label="Teachers" value={s.teachers} color="sky" />
        <StatCard icon={Users} label="Parents" value={s.parents} color="violet" />
        <StatCard icon={School} label="Classes" value={s.classes} color="amber" />
        <StatCard icon={Wallet} label="Fees collected" value={money(s.collected)} color="emerald" />
        <StatCard icon={AlertCircle} label="Fees pending" value={money(s.pendingAmount)} color="rose" />
        <StatCard icon={Wallet} label="Vouchers paid" value={s.vouchers.paid} hint={`${s.vouchers.unpaid} unpaid`} color="emerald" />
        <StatCard icon={Clock} label="Pending approvals" value={s.pending} color="amber" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-2">
          <h3 className="mb-4 font-bold">Fee collection (last months)</h3>
          {s.feeByMonth.length === 0 ? <p className="py-16 text-center text-sm text-slate-400">Generate fee vouchers to see this chart.</p> : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={s.feeByMonth.map((m) => ({ ...m, label: monthLabel(m.month).slice(0, 3) }))}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="label" /><YAxis /><Tooltip formatter={(v) => money(v)} /><Legend />
                <Bar dataKey="Paid" fill="#10b981" radius={[4, 4, 0, 0]} /><Bar dataKey="Unpaid" fill="#f87171" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
        <div className="card p-5">
          <h3 className="mb-4 font-bold">Today&apos;s attendance</h3>
          {attTotal === 0 ? <p className="py-16 text-center text-sm text-slate-400">No attendance marked today.</p> : (
            <ResponsiveContainer width="100%" height={260}>
              <PieChart><Pie data={att} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={3}>{att.map((a) => <Cell key={a.name} fill={COLORS[a.name]} />)}</Pie><Tooltip /><Legend /></PieChart>
            </ResponsiveContainer>
          )}
        </div>
        <div className="card p-5 lg:col-span-3">
          <h3 className="mb-4 font-bold">Students per class</h3>
          {s.studentsPerClass.length === 0 ? <p className="py-10 text-center text-sm text-slate-400">Create classes to see this chart.</p> : (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={s.studentsPerClass}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="name" /><YAxis allowDecimals={false} /><Tooltip /><Bar dataKey="students" fill="#6366f1" radius={[4, 4, 0, 0]} /></BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </>
  );
}
