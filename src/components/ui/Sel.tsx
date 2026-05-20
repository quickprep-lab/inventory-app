import { cn } from "../../lib/utils";

export const Sel = ({ value, onChange, children, className, ...props }: any) => (
  <select
    value={value}
    onChange={onChange}
    className={cn(
      "w-full px-4 py-3 md:py-2.5 rounded-xl border border-slate-200 text-sm text-slate-900 bg-white outline-none font-medium cursor-pointer transition-all",
      "focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10",
      className
    )}
    {...props}
  >
    {children}
  </select>
);
