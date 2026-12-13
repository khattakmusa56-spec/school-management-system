import { GraduationCap } from 'lucide-react';
import { buildReport, gradeColor, fmtDate } from '../lib/utils';

// A printable report card. "Print / Save as PDF" uses the browser's print dialog.
export default function ReportCard({ student, exam, rows }) {
  const r = buildReport(rows);
  return (
    <div className="print-area card mx-auto max-w-3xl p-6 sm:p-10">
      <div className="flex items-center justify-between border-b-2 border-brand-600 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-600 text-white"><GraduationCap className="h-7 w-7" /></div>
          <div><p className="text-xl font-extrabold text-slate-900">EduNest School</p><p className="text-xs text-slate-500">Student Report Card</p></div>
        </div>
        <div className="text-right text-sm"><p className="font-bold">{exam}</p><p className="text-slate-500">Issued: {fmtDate(new Date())}</p></div>
      </div>

      <div className="my-5 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        <Info k="Student" v={student.full_name} />
        <Info k="Roll No." v={student.roll_number} />
        <Info k="Class" v={student.classes ? `${student.classes.name} - ${student.classes.section}` : '-'} />
        <Info k="Class Teacher" v={student.classes?.profiles?.full_name || '-'} />
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead><tr className="bg-slate-100 text-left"><th className="border px-3 py-2">Subject</th><th className="border px-3 py-2 text-right">Total</th><th className="border px-3 py-2 text-right">Obtained</th><th className="border px-3 py-2 text-right">%</th><th className="border px-3 py-2 text-center">Grade</th></tr></thead>
          <tbody>
            {rows.map((x) => (
              <tr key={x.id}>
                <td className="border px-3 py-2 font-medium">{x.subject}</td>
                <td className="border px-3 py-2 text-right">{Number(x.total_marks)}</td>
                <td className="border px-3 py-2 text-right">{Number(x.marks_obtained)}</td>
                <td className="border px-3 py-2 text-right">{Math.round((x.marks_obtained / x.total_marks) * 1000) / 10}</td>
                <td className="border px-3 py-2 text-center"><span className={`badge ${gradeColor(x.grade)}`}>{x.grade}</span></td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-slate-50 font-bold"><td className="border px-3 py-2">Grand Total</td><td className="border px-3 py-2 text-right">{r.total}</td><td className="border px-3 py-2 text-right">{r.obtained}</td><td className="border px-3 py-2 text-right">{r.pct}</td><td className="border px-3 py-2 text-center"><span className={`badge ${gradeColor(r.grade)}`}>{r.grade}</span></td></tr>
          </tfoot>
        </table>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-brand-50 px-4 py-3 text-sm">
        <span>Overall Percentage: <b>{r.pct}%</b></span>
        <span>Overall Grade: <b>{r.grade}</b></span>
        <span>Result: <b className={r.result === 'Pass' ? 'text-emerald-700' : 'text-red-600'}>{r.result}</b></span>
      </div>
      <div className="mt-12 flex justify-between text-xs text-slate-500"><span className="border-t border-slate-400 px-6 pt-1">Class Teacher</span><span className="border-t border-slate-400 px-6 pt-1">Principal</span></div>
    </div>
  );
}
const Info = ({ k, v }) => (<div><p className="text-xs uppercase tracking-wide text-slate-400">{k}</p><p className="font-semibold">{v}</p></div>);
