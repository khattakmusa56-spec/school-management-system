import { useEffect, useState, useCallback } from 'react';
import { FilePlus2, Eye, Printer } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { api } from '../../lib/api';
import Voucher from '../../components/Voucher';
import { PageHeader, PageLoader, Empty, StatusBadge, Modal, Field, ErrorBox, useToast, Spinner } from '../../components/ui';
import { money, fmtDate, monthLabel, currentMonth } from '../../lib/utils';

export default function Fees() {
  const toast = useToast();
  const [rows, setRows] = useState(null);
  const [classes, setClasses] = useState([]);
  const [filter, setFilter] = useState({ month: '', status: '', class_id: '', q: '' });
  const [gen, setGen] = useState(null);
  const [view, setView] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    const [v, c] = await Promise.all([
      supabase.from('fee_vouchers').select('*, students(full_name,roll_number,class_id,classes(name,section))').order('month', { ascending: false }).order('created_at', { ascending: false }),
      supabase.from('classes').select('id,name,section').order('name').order('section'),
    ]);
    setRows(v.data || []); setClasses(c.data || []);
  }, []);
  useEffect(() => { load(); }, [load]);

  const generate = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      const r = await api('/api/admin/vouchers/generate', { method: 'POST', body: gen });
      toast(`${r.created} voucher(s) created${r.skipped ? `, ${r.skipped} already existed` : ''}`);
      setGen(null); load();
    } catch (e2) { setErr(e2.message); }
    setBusy(false);
  };
  const toggle = async (v) => {
    const status = v.status === 'Paid' ? 'Unpaid' : 'Paid';
    const { error } = await supabase.from('fee_vouchers').update({ status }).eq('id', v.id);
    if (error) return toast(error.message, 'error');
    toast(`Marked as ${status}`); load();
  };

  if (!rows) return <PageLoader />;
  const months = [...new Set(rows.map((r) => r.month))];
  const shown = rows.filter((r) => (!filter.month || r.month === filter.month) && (!filter.status || r.status === filter.status) && (!filter.class_id || r.students?.class_id === filter.class_id) && (!filter.q || r.students?.full_name.toLowerCase().includes(filter.q.toLowerCase())));
  const total = shown.reduce((a, r) => a + Number(r.amount), 0);
  const paid = shown.filter((r) => r.status === 'Paid').reduce((a, r) => a + Number(r.amount), 0);

  return (
    <>
      <PageHeader title="Fee Vouchers" subtitle="Generate monthly vouchers and track payments.">
        <button className="btn-primary" onClick={() => { setErr(''); setGen({ month: currentMonth(), amount: '', due_date: `${currentMonth()}-10`, class_id: '' }); }}><FilePlus2 className="h-4 w-4" />Generate vouchers</button>
      </PageHeader>
      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <input className="input" placeholder="Search student" value={filter.q} onChange={(e) => setFilter({ ...filter, q: e.target.value })} />
        <select className="input" value={filter.month} onChange={(e) => setFilter({ ...filter, month: e.target.value })}><option value="">All months</option>{months.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}</select>
        <select className="input" value={filter.class_id} onChange={(e) => setFilter({ ...filter, class_id: e.target.value })}><option value="">All classes</option>{classes.map((c) => <option key={c.id} value={c.id}>{c.name} - {c.section}</option>)}</select>
        <select className="input" value={filter.status} onChange={(e) => setFilter({ ...filter, status: e.target.value })}><option value="">Paid &amp; Unpaid</option><option>Paid</option><option>Unpaid</option></select>
      </div>
      <p className="mb-3 text-sm text-slate-500">{shown.length} voucher(s) | Total {money(total)} | Collected <b className="text-emerald-600">{money(paid)}</b> | Pending <b className="text-red-600">{money(total - paid)}</b></p>
      <div className="card overflow-x-auto">
        {shown.length === 0 ? <Empty title="No vouchers" text="Click 'Generate vouchers' to create this month's fee vouchers." /> : (
          <table className="w-full"><thead><tr><th className="th">Voucher</th><th className="th">Student</th><th className="th">Class</th><th className="th">Month</th><th className="th">Amount</th><th className="th">Due</th><th className="th">Status</th><th className="th" /></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {shown.map((v) => (
                <tr key={v.id}>
                  <td className="td font-mono text-xs">{v.voucher_no}</td><td className="td font-medium">{v.students?.full_name}</td>
                  <td className="td">{v.students?.classes ? `${v.students.classes.name}-${v.students.classes.section}` : '-'}</td>
                  <td className="td">{monthLabel(v.month)}</td><td className="td">{money(v.amount)}</td><td className="td">{fmtDate(v.due_date)}</td>
                  <td className="td"><StatusBadge status={v.status} /></td>
                  <td className="td"><div className="flex justify-end gap-2">
                    <button className={`btn-sm ${v.status === 'Paid' ? 'btn-secondary' : 'btn-success'}`} onClick={() => toggle(v)}>{v.status === 'Paid' ? 'Mark unpaid' : 'Mark paid'}</button>
                    <button className="btn-secondary btn-sm" onClick={() => setView(v)} aria-label="View voucher"><Eye className="h-4 w-4" /></button>
                  </div></td>
                </tr>
              ))}
            </tbody></table>
        )}
      </div>

      <Modal open={!!gen} onClose={() => setGen(null)} title="Generate monthly vouchers">
        {gen && (
          <form onSubmit={generate} className="space-y-4">
            <ErrorBox message={err} />
            <Field label="Month"><input className="input" type="month" required value={gen.month} onChange={(e) => setGen({ ...gen, month: e.target.value })} /></Field>
            <Field label="Fee amount (Rs.)"><input className="input" type="number" min="0" step="1" required value={gen.amount} onChange={(e) => setGen({ ...gen, amount: e.target.value })} /></Field>
            <Field label="Due date"><input className="input" type="date" required value={gen.due_date} onChange={(e) => setGen({ ...gen, due_date: e.target.value })} /></Field>
            <Field label="For"><select className="input" value={gen.class_id} onChange={(e) => setGen({ ...gen, class_id: e.target.value })}><option value="">All students in the school</option>{classes.map((c) => <option key={c.id} value={c.id}>Class {c.name} - {c.section}</option>)}</select></Field>
            <p className="text-xs text-slate-500">Students who already have a voucher for this month are skipped.</p>
            <div className="flex justify-end gap-2"><button type="button" className="btn-secondary" onClick={() => setGen(null)}>Cancel</button><button className="btn-primary" disabled={busy}>{busy && <Spinner className="h-4 w-4 !text-white" />}Generate</button></div>
          </form>
        )}
      </Modal>
      <Modal open={!!view} onClose={() => setView(null)} title="Fee Voucher" wide>
        {view && (<><Voucher v={view} student={view.students} /><div className="no-print mt-4 flex justify-end"><button className="btn-primary" onClick={() => window.print()}><Printer className="h-4 w-4" />Print / Save as PDF</button></div></>)}
      </Modal>
    </>
  );
}
