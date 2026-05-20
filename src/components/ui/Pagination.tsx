import { Btn } from "./Btn";

export const Pagination = ({ total, page, onPageChange, rowsPerPage }: any) => {
  const pages = Math.max(1, Math.ceil(total / rowsPerPage));
  return (
    <div className="flex flex-col sm:flex-row items-center justify-between px-5 py-4 gap-4 border-t border-slate-50 bg-white">
      <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
        Showing {total === 0 ? 0 : (page - 1) * rowsPerPage + 1}—{Math.min(page * rowsPerPage, total)} of {total}
      </div>
      <div className="flex items-center gap-3 w-full sm:w-auto justify-center">
        <Btn small variant="ghost" disabled={page === 1} onClick={() => onPageChange(page - 1)} className="min-w-[80px]">Previous</Btn>
        <div className="px-3 py-1.5 bg-slate-50 rounded-lg text-xs font-black text-slate-600 min-w-[80px] text-center border border-slate-100">
          {page} / {pages}
        </div>
        <Btn small variant="ghost" disabled={page === pages || pages === 0} onClick={() => onPageChange(page + 1)} className="min-w-[80px]">Next</Btn>
      </div>
    </div>
  );
};
