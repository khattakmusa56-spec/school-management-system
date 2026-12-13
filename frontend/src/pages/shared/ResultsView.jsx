import { useEffect, useState } from 'react';
import { Printer } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useChildren } from '../../components/useChildren';
import ChildPicker from '../../components/ChildPicker';
import ReportCard from '../../components/ReportCard';
import { PageHeader, PageLoader, Empty } from '../../components/ui';

// Used by parents and students: pick an exam and view/print the report card.
export default function ResultsView() {
  const { children, selected, setSelected, loading, current } = useChildren();
  const [results, setResults] = useState(null);
  const [exam, setExam] = useState('');

  useEffect(() => {
    if (!selected) return;
    setResults(null);
    supabase.from('exam_results').select('*').eq('student_id', selected).order('subject').then(({ data }) => {
      setResults(data || []);
      setExam([...new Set((data || []).map((r) => r.exam_name))][0] || '');
    });
  }, [selected]);

  if (loading) return <PageLoader />;
  if (!children.length) return <><PageHeader title="Results" /><div className="card"><Empty title="No student linked" text="Ask the school admin to link a student to your account." /></div></>;
  const exams = results ? [...new Set(results.map((r) => r.exam_name))] : [];

  return (
    <>
      <PageHeader title="Results & Report Cards" subtitle="View marks and download the report card as PDF.">
        <ChildPicker children={children} selected={selected} onChange={setSelected} />
        {exams.length > 0 && <select className="input !w-auto" value={exam} onChange={(e) => setExam(e.target.value)}>{exams.map((x) => <option key={x}>{x}</option>)}</select>}
        {exams.length > 0 && <button className="btn-primary" onClick={() => window.print()}><Printer className="h-4 w-4" />Print / Save PDF</button>}
      </PageHeader>
      {!results ? <PageLoader /> : exams.length === 0
        ? <div className="card"><Empty title="No results published yet" text="Results will appear here once the teacher enters exam marks." /></div>
        : <ReportCard student={current} exam={exam} rows={results.filter((r) => r.exam_name === exam)} />}
    </>
  );
}
