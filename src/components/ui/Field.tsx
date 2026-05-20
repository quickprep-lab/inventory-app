import { cn } from "../../lib/utils";

export const Field = ({ label, children, required, error, className }: any) => (
  <div className={cn("mb-4", className)}>
    <label className="block text-[11px] font-extrabold text-slate-500 mb-1.5 uppercase tracking-[0.07em]">
      {label}
      {required && <span className="text-red-500"> *</span>}
    </label>
    {children}
    {error && <div className="text-red-500 text-[11px] mt-1">{error}</div>}
  </div>
);
