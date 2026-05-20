import { cn } from "../../lib/utils";

export const Card = ({ children, className, style, glass, hover }: any) => (
  <div 
    style={style} 
    className={cn(
      "bg-white rounded-2xl border border-slate-100 shadow-sm transition-all duration-200",
      glass && "glass-card",
      hover && "hover:shadow-md hover:border-indigo-100 hover:-translate-y-0.5 cursor-pointer",
      className
    )}
  >
    {children}
  </div>
);
