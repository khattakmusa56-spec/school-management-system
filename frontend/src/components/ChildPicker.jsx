export default function ChildPicker({ children, selected, onChange }) {
  if (children.length <= 1) return children[0] ? <span className="badge bg-brand-50 text-brand-700">{children[0].full_name}</span> : null;
  return (
    <select className="input !w-auto" value={selected || ''} onChange={(e) => onChange(e.target.value)}>
      {children.map((c) => <option key={c.id} value={c.id}>{c.full_name}</option>)}
    </select>
  );
}
