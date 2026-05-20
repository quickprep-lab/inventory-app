import { forwardRef } from "react";
import { cn } from "../../lib/utils";

export const Btn = forwardRef(({ onClick, children, variant = "primary", small, xsmall, large, disabled, full, className, ...props }: any, ref) => {
  const baseClasses = "inline-flex items-center gap-1.5 font-bold rounded-xl cursor-pointer transition-all whitespace-nowrap justify-center outline-none border-none active:scale-[0.97] select-none";
  
  let sizeClasses = "px-5 py-3 md:py-2.5 text-sm"; // Slightly taller on mobile for better touch
  if (xsmall) sizeClasses = "px-2 py-1 text-[10px]";
  else if (small) sizeClasses = "px-3.5 py-2 md:py-1.5 text-xs";
  else if (large) sizeClasses = "px-7 py-4 text-base";
  
  const disabledClasses = disabled ? "opacity-50 cursor-not-allowed" : "";
  const fullClasses = full ? "w-full flex" : "";
  
  const variants: any = {
    primary: "bg-indigo-600 text-white shadow-sm hover:bg-indigo-700 hover:shadow-indigo-100",
    secondary: "bg-slate-100 text-slate-700 hover:bg-slate-200 border-none shadow-none",
    success: "bg-emerald-600 text-white shadow-sm hover:bg-emerald-700 hover:shadow-emerald-100",
    danger: "bg-red-600 text-white shadow-sm hover:bg-red-700 hover:shadow-red-100",
    ghost: "bg-transparent text-slate-600 border border-slate-200 hover:bg-slate-50 hover:border-slate-300 shadow-none",
    amber: "bg-amber-600 text-white shadow-sm hover:bg-amber-700 hover:shadow-amber-100",
  };

  return (
    <button
      ref={ref}
      onClick={disabled ? undefined : onClick}
      disabled={disabled}
      className={cn(baseClasses, sizeClasses, disabledClasses, fullClasses, variants[variant] || variants.primary, className)}
      {...props}
    >
      {children}
    </button>
  );
});

Btn.displayName = "Btn";
