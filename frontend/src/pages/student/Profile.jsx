import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { PageHeader, PageLoader, Empty } from '../../components/ui';
import { fmtDate } from '../../lib/utils';

export default function StudentProfile() {
  const { profile } = useAuth();
  const [st, setSt] = useState(undefined);
  useEffect(() => {
    supabase.from('students').select('*, classes(name,section,profiles:teacher_id(full_name,email))').maybeSingle().then(({ data }) => setSt(data));
  }, []);
  if (st === undefined) return <PageLoader />;
  const Row = ({ k, v }) => (<div className="border-b border-slate-100 py-3 sm:grid sm:grid-cols-3"><dt className="text-sm text-slate-500">{k}</dt><dd className="font-medium sm:col-span-2">{v || '-'}</dd></div>);
  return (
    <>
      <PageHeader title="My Profile" subtitle="Your personal and class details." />
      {!st ? <div className="card"><Empty title="Your student record is not linked yet" text="Ask the school admin to link your login to your admission record." /></div> : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="card flex flex-col items-center p-8 text-center">
            <div className="mb-4 flex h-24 w-24 items-center justify-center rounded-full bg-brand-600 text-4xl font-bold text-white">{st.full_name[0]}</div>
            <h2 className="text-xl font-bold">{st.full_name}</h2>
            <p className="text-slate-500">{st.classes ? `${st.classes.name} - Section ${st.classes.section}` : 'No class'}</p>
            <span className="badge mt-3 bg-brand-50 text-brand-700">Roll No. {st.roll_number}</span>
          </div>
          <div className="card p-6 lg:col-span-2">
            <h3 className="mb-2 text-lg font-bold">Personal details</h3>
            <dl><Row k="Full name" v={st.full_name} /><Row k="Email" v={profile.email} /><Row k="Gender" v={st.gender} /><Row k="Date of birth" v={fmtDate(st.date_of_birth)} /><Row k="Address" v={st.address} /><Row k="Admission date" v={fmtDate(st.admission_date)} /></dl>
            <h3 className="mb-2 mt-6 text-lg font-bold">Class details</h3>
            <dl><Row k="Class" v={st.classes?.name} /><Row k="Section" v={st.classes?.section} /><Row k="Class teacher" v={st.classes?.profiles?.full_name} /><Row k="Teacher email" v={st.classes?.profiles?.email} /></dl>
          </div>
        </div>
      )}
    </>
  );
}
