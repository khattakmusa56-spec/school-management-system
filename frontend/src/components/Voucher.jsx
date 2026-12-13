import { GraduationCap } from 'lucide-react';
import { money, fmtDate, monthLabel } from '../lib/utils';

// A printable fee voucher
export default function Voucher({ v, student }) {
  return (
    <div className="print-area card mx-auto max-w-xl p-6 sm:p-8">
      <div className="flex items-center justify-between border-b-2 border-brand-600 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-600 text-white"><GraduationCap className="h-6 w-6" /></div>
          <div><p className="text-lg font-extrabold">EduNest School</p><p className="text-xs text-slate-500">Monthly Fee Voucher</p></div>
        </div>
        <div className="text-right text-sm"><p className="font-bold">{v.voucher_no}</p><p className="text-slate-500">{monthLabel(v.month)}</p></div>
      </div>
      <dl className="my-5 grid grid-cols-2 gap-4 text-sm">
        <Row k="Student" v={student?.full_name} />
        <Row k="Roll No." v={student?.roll_number} />
        <Row k="Class" v={student?.classes ? `${student.classes.name} - ${student.classes.section}` : '-'} />
        <Row k="Due Date" v={fmtDate(v.due_date)} />
      </dl>
      <div className="flex items-center justify-between rounded-lg bg-slate-50 px-4 py-4">
        <span className="font-semibold text-slate-600">Amount Payable</span>
        <span className="text-2xl font-extrabold">{money(v.amount)}</span>
      </div>
      <div className="mt-4 flex items-center justify-between text-sm">
        <span>Status: <b className={v.status === 'Paid' ? 'text-emerald-600' : 'text-red-600'}>{v.status.toUpperCase()}</b></span>
        {v.paid_at && <span className="text-slate-500">Paid on {fmtDate(v.paid_at)}</span>}
      </div>
      <p className="mt-6 border-t border-dashed pt-3 text-center text-xs text-slate-400">Please pay before the due date at the school accounts office. Late payment may attract a fine.</p>
    </div>
  );
}
const Row = ({ k, v }) => (<div><dt className="text-xs uppercase tracking-wide text-slate-400">{k}</dt><dd className="font-semibold">{v || '-'}</dd></div>);
