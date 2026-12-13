import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { GraduationCap, LayoutDashboard, Users, UserPlus, School, CalendarCheck, Wallet, ClipboardList, FileText, MessageSquare, LogOut, Menu, X, UserCircle, BookOpen, Baby } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useRealtime } from '../context/RealtimeContext';
import CallOverlay from './CallOverlay';

const NAV = {
  admin: [
    { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/admin/users', label: 'Users & Approvals', icon: Users },
    { to: '/admin/students', label: 'Students', icon: UserPlus },
    { to: '/admin/classes', label: 'Classes & Sections', icon: School },
    { to: '/admin/fees', label: 'Fee Vouchers', icon: Wallet },
  ],
  teacher: [
    { to: '/teacher', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/teacher/students', label: 'My Classes', icon: BookOpen },
    { to: '/teacher/attendance', label: 'Attendance', icon: CalendarCheck },
    { to: '/teacher/marks', label: 'Exam Marks', icon: ClipboardList },
    { to: '/teacher/reports', label: 'Report Cards', icon: FileText },
    { to: '/teacher/messages', label: 'Messages & Calls', icon: MessageSquare },
  ],
  parent: [
    { to: '/parent', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/parent/attendance', label: 'Attendance', icon: CalendarCheck },
    { to: '/parent/fees', label: 'Fee Vouchers', icon: Wallet },
    { to: '/parent/results', label: 'Results & Report Cards', icon: FileText },
    { to: '/parent/messages', label: 'Messages & Calls', icon: MessageSquare },
  ],
  student: [
    { to: '/student', label: 'My Profile', icon: UserCircle, end: true },
    { to: '/student/attendance', label: 'Attendance', icon: CalendarCheck },
    { to: '/student/results', label: 'Results & Report Cards', icon: FileText },
  ],
};

export default function Layout() {
  const { profile, signOut } = useAuth();
  const rt = useRealtime();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const items = NAV[profile.role] || [];

  const link = ({ isActive }) =>
    `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${isActive ? 'bg-white/15 text-white' : 'text-indigo-100 hover:bg-white/10 hover:text-white'}`;

  const sidebar = (
    <div className="flex h-full flex-col bg-gradient-to-b from-brand-800 to-brand-900 text-white">
      <div className="flex items-center gap-3 px-5 py-5">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15"><GraduationCap className="h-6 w-6" /></div>
        <div><p className="text-lg font-extrabold leading-none">EduNest</p><p className="text-[11px] text-indigo-200">School Management</p></div>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2">
        {items.map((i) => (
          <NavLink key={i.to} to={i.to} end={i.end} className={link} onClick={() => setOpen(false)}>
            <i.icon className="h-5 w-5 shrink-0" />{i.label}
          </NavLink>
        ))}
      </nav>
      <div className="border-t border-white/10 p-4">
        <div className="mb-3 flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20 text-sm font-bold">{profile.full_name?.[0]?.toUpperCase()}</div>
          <div className="min-w-0"><p className="truncate text-sm font-semibold">{profile.full_name}</p><p className="text-xs capitalize text-indigo-200">{profile.role}</p></div>
        </div>
        <button onClick={async () => { await signOut(); nav('/login'); }} className="flex w-full items-center justify-center gap-2 rounded-lg bg-white/10 px-3 py-2 text-sm font-medium hover:bg-white/20"><LogOut className="h-4 w-4" />Sign out</button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen lg:flex">
      <aside className="fixed inset-y-0 left-0 hidden w-64 lg:block no-print">{sidebar}</aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden no-print">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setOpen(false)} />
          <div className="relative h-full w-64">{sidebar}
            <button className="absolute right-[-44px] top-3 rounded-lg bg-white p-2 shadow" onClick={() => setOpen(false)}><X className="h-5 w-5" /></button>
          </div>
        </div>
      )}
      <div className="flex min-h-screen flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur lg:px-8 no-print">
          <div className="flex items-center gap-3">
            <button className="rounded-lg p-2 hover:bg-slate-100 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu className="h-5 w-5" /></button>
            <span className="badge bg-brand-50 capitalize text-brand-700">{profile.role} portal</span>
          </div>
          <div className="flex items-center gap-3 text-sm">
            {rt && ['teacher', 'parent'].includes(profile.role) && (
              <span className={`flex items-center gap-1.5 text-xs font-medium ${rt.connected ? 'text-emerald-600' : 'text-slate-400'}`}>
                <span className={`h-2 w-2 rounded-full ${rt.connected ? 'bg-emerald-500' : 'bg-slate-300'}`} />{rt.connected ? 'Live' : 'Connecting...'}
              </span>
            )}
            <span className="hidden text-slate-500 sm:block">{profile.email}</span>
          </div>
        </header>
        <main className="flex-1 p-4 lg:p-8"><Outlet /></main>
      </div>
      <CallOverlay />
    </div>
  );
}
