import { GraduationCap, CalendarCheck, Wallet, FileText, MessageSquare } from 'lucide-react';

export default function AuthShell({ title, subtitle, children }) {
  const feats = [
    [CalendarCheck, 'Daily attendance with live percentages'],
    [Wallet, 'Monthly fee vouchers & payment status'],
    [FileText, 'Automatic grades & printable report cards'],
    [MessageSquare, 'Parent-teacher chat, voice & video calls'],
  ];
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden flex-col justify-between bg-gradient-to-br from-brand-700 via-brand-800 to-brand-900 p-12 text-white lg:flex">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/15"><GraduationCap className="h-7 w-7" /></div>
          <span className="text-2xl font-extrabold">EduNest</span>
        </div>
        <div>
          <h2 className="text-4xl font-extrabold leading-tight">Everything your school needs,<br />in one place.</h2>
          <p className="mt-4 max-w-md text-indigo-200">One platform for admins, teachers, parents and students.</p>
          <ul className="mt-8 space-y-4">
            {feats.map(([I, t]) => (<li key={t} className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10"><I className="h-5 w-5" /></span>{t}</li>))}
          </ul>
        </div>
        <p className="text-sm text-indigo-300">ICT Lab Semester Project - School Management System</p>
      </div>
      <div className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-2 lg:hidden"><GraduationCap className="h-8 w-8 text-brand-600" /><span className="text-xl font-extrabold">EduNest</span></div>
          <h1 className="text-3xl font-bold text-slate-900">{title}</h1>
          <p className="mb-8 mt-2 text-slate-500">{subtitle}</p>
          {children}
        </div>
      </div>
    </div>
  );
}
