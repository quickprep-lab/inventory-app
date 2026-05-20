export const Badge = ({ label, color }: any) => (
  <span 
    className="inline-flex items-center px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider whitespace-nowrap"
    style={{ background: `${color}15`, color: color, border: `1px solid ${color}30` }}
  >
    {label}
  </span>
);
