import { forwardRef } from "react";
import { cn } from "../../lib/utils";

export const Inp = forwardRef(({ className, invalid, ...props }: any, ref) => (
  <input
    ref={ref}
    {...props}
    className={cn(
      "w-full px-4 py-3 md:py-2.5 rounded-xl border text-sm text-slate-900 bg-white outline-none font-medium box-border transition-all",
      "focus:ring-2 focus:ring-indigo-500/10",
      invalid ? "border-red-500 focus:border-red-500 bg-red-50/10" : "border-slate-200 focus:border-indigo-500",
      className
    )}
  />
));

Inp.displayName = "Inp";
