import { useEffect, useState } from 'react';
import { Printer, Eye } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useChildren } from '../../components/useChildren';
import ChildPicker from '../../components/ChildPicker';
import Voucher from '../../components/Voucher';
import { PageHeader, PageLoader, Empty, StatusBadge, Modal, StatCard } from '../../components/ui';
import { Wallet, CheckCircle2, AlertCircle } from 'lucide-react';
import { money, fmtDate, monthLabel } from '../../lib/utils';

export default function Fees() {
  const { children, selected, setSelected, loading, current } = useChildren();
  const [rows, setRows] = useState(null);
  const [view, setView] = useState(null);

  useEffect(() => {
    if (!selected) return;
    setRows(null);
    supabase.from('fee_vouchers').select('*').eq('student_id', selected).order('month', { ascending: false }).then(({ data }) => setRows(data || []));
  }, [selected]);

  if (loading) return <PageLoader />;
  if (!children.length) return <><PageHeader title="Fee Vouchers" /><div className="card"><Empty title="No student linked" /></div></>;
  const sum = (s) => (rows || []).filter((r) => r.status === s).reduce((a, r) => a + Number(r.amount), 0);

  return (
    <>
      <PageHeader title="Fee Vouchers" subtitle="View monthly vouchers, payment status and download them as PDF.">
        <ChildPicker children={children} selected={selected} onChange={setSelected} />
      </PageHeader>
      {!rows ? <PageLoader /> : (
        <>
          <div className="mb-6 grid gap-4 sm:grid-cols-3">
            <StatCard icon={Wallet} label="Total vouchers" value={rows.length} color="brand" />
            <StatCard icon={CheckCircle2} label="Paid" value={money(sum('Paid'))} color="emerald" />
            <StatCard icon={AlertCircle} label="Unpaid / Due" value={money(sum('Unpaid'))} color="rose" />
          </div>
          <div className="card overflow-x-auto">
            {rows.length === 0 ? <Empty title="No vouchers yet" text="Vouchers appear here after the admin generates them." /> : (
              <table className="w-full"><thead><tr><th className="th">Voucher</th><th className="th">Month</th><th className="th">Amount</th><th className="th">Due date</th><th className="th">Status</th><th className="th" /></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((v) => (
                    <tr key={v.id}><td className="td font-mono text-xs">{v.voucher_no}</td><td className="td font-medium">{monthLabel(v.month)}</td><td className="td">{money(v.amount)}</td><td className="td">{fmtDate(v.due_date)}</td><td className="td"><StatusBadge status={v.status} /></td>
                      <td className="td text-right"><button className="btn-secondary btn-sm" onClick={() => setView(v)}><Eye className="h-4 w-4" />View / Download</button></td></tr>
                  ))}
                </tbody></table>
            )}
          </div>
        </>
      )}
      <Modal open={!!view} onClose={() => setView(null)} title="Fee Voucher" wide>
        {view && (<>
          <Voucher v={view} student={current} />
          <div className="no-print mt-4 flex justify-end"><button className="btn-primary" onClick={() => window.print()}><Printer className="h-4 w-4" />Print / Save as PDF</button></div>
        </>)}
      </Modal>
    </>
  );
}
