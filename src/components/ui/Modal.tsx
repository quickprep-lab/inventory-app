import { X } from "lucide-react";
import { useEffect } from "react";
import { cn } from "../../lib/utils";

export const Modal = ({ title, onClose, children, wide }: any) => {
  // Prevent scrolling when modal is open
  useEffect(() => {
    // Body overflow is already handled by CSS in index.css but keeping for extra safety
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "unset";
    };
  }, []);

  return (
    <div 
      className="fixed inset-0 bg-slate-900/60 backdrop-blur-[2px] z-[1000] flex items-end md:items-center justify-center md:p-4 animate-in fade-in duration-200" 
      onClick={onClose}
    >
      <div 
        className={cn(
          "bg-white w-full overflow-hidden flex flex-col md:rounded-[24px] shadow-[0_24px_80px_rgba(0,0,0,0.25)]",
          "h-[92vh] md:h-auto md:max-h-[90vh] rounded-t-[24px] md:animate-in md:zoom-in-95 animate-slide-up duration-300",
          wide ? "md:max-w-[820px]" : "md:max-w-[540px]"
        )} 
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-center px-6 py-[18px] border-b border-slate-100 sticky top-0 bg-white z-10 shrink-0">
          <h2 className="m-0 text-[18px] font-black text-slate-900 tracking-tight">{title}</h2>
          <button 
            onClick={onClose} 
            className="w-8 h-8 flex items-center justify-center bg-slate-100 rounded-lg cursor-pointer text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-all"
          >
            <X size={18} />
          </button>
        </div>
        <div className="p-6 overflow-y-auto no-scrollbar flex-1">
          {children}
        </div>
      </div>
    </div>
  );
};
