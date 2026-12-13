// Same grading scale as the database function calc_grade()
export function gradeFor(pct) {
  if (pct >= 90) return 'A+';
  if (pct >= 80) return 'A';
  if (pct >= 70) return 'B';
  if (pct >= 60) return 'C';
  if (pct >= 50) return 'D';
  return 'F';
}

export const gradeColor = (g) =>
  ({ 'A+': 'bg-emerald-100 text-emerald-700', A: 'bg-emerald-100 text-emerald-700', B: 'bg-sky-100 text-sky-700', C: 'bg-amber-100 text-amber-700', D: 'bg-orange-100 text-orange-700', F: 'bg-red-100 text-red-700' }[g] || 'bg-slate-100 text-slate-600');

// Attendance percentage: Present and Late both count as attended
export function attendancePct(records) {
  if (!records.length) return null;
  const attended = records.filter((r) => r.status !== 'Absent').length;
  return Math.round((attended / records.length) * 1000) / 10;
}

export const today = () => new Date().toISOString().slice(0, 10);
export const money = (n) => 'Rs. ' + Number(n || 0).toLocaleString('en-PK');
export const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '-');
export const monthLabel = (m) => {
  if (!m) return '';
  const [y, mo] = m.split('-');
  return new Date(Number(y), Number(mo) - 1, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
};
export const currentMonth = () => new Date().toISOString().slice(0, 7);

// Build the report-card numbers for one exam from a list of result rows
export function buildReport(rows) {
  const obtained = rows.reduce((s, r) => s + Number(r.marks_obtained), 0);
  const total = rows.reduce((s, r) => s + Number(r.total_marks), 0);
  const pct = total ? Math.round((obtained / total) * 1000) / 10 : 0;
  const failed = rows.some((r) => r.grade === 'F');
  return { obtained, total, pct, grade: gradeFor(pct), result: failed ? 'Needs Improvement' : 'Pass' };
}
