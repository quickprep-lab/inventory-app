import { List as FixedSizeList } from "react-window";
import { cn } from "../../lib/utils";

export const Tbl = ({ cols, rows, renderRow }: any) => {
  if (rows.length === 0) {
    return (
      <div className="overflow-x-auto no-scrollbar">
        <div className="w-full text-[13px] min-w-[800px]">
          <div className="flex bg-slate-50/50 border-b border-slate-100">
            {cols.map((c: any, idx: number) => (
              <div key={idx} className="flex-1 px-5 py-3 font-extrabold text-[10px] text-slate-400 uppercase tracking-wider whitespace-nowrap">
                {c}
              </div>
            ))}
          </div>
          <div className="p-12 text-center text-slate-400 flex flex-col items-center gap-2">
            <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center">
              <span className="text-slate-300">!</span>
            </div>
            <span className="font-medium">No results found</span>
          </div>
        </div>
      </div>
    );
  }
  const isVirtualized = rows.length > 25;
  return (
    <div className="overflow-x-auto no-scrollbar">
      <div className="w-full text-[13px] min-w-[800px]">
        <div className={cn("flex bg-slate-50/50 border-b border-slate-100", isVirtualized && "pr-2")}>
          {cols.map((c: any, idx: number) => (
            <div key={idx} className="flex-1 px-5 py-3 font-extrabold text-[10px] text-slate-400 uppercase tracking-wider whitespace-nowrap">
              {c}
            </div>
          ))}
        </div>
        {!isVirtualized ? (
          <div className="divide-y divide-slate-50">{rows.map((r: any, i: number) => renderRow(r, i, {}))}</div>
        ) : (
          <FixedSizeList height={Math.min(rows.length * 52, 600)} itemCount={rows.length} itemSize={52} width="100%">
            {({ index, style }: { index: number, style: any }) => renderRow(rows[index], index, style)}
          </FixedSizeList>
        )}
      </div>
    </div>
  );
};

export const TR = ({ children, i, style, onClick }: any) => (
  <div 
    style={style} 
    onClick={onClick}
    className={cn(
      "flex items-center min-h-[52px] box-border transition-colors", 
      onClick && "cursor-pointer hover:bg-slate-50/80 active:bg-slate-100",
      i % 2 === 0 ? "bg-white" : "bg-slate-50/30"
    )}
  >
    {children}
  </div>
);

export const TD = ({ children, bold, mono, color, fontSize, className }: any) => (
  <div 
    className={cn(
      "flex-1 px-5 whitespace-nowrap overflow-hidden text-ellipsis",
      bold ? "font-bold text-slate-900" : "font-normal text-slate-600",
      mono ? "font-mono" : "font-inherit",
      className
    )}
    style={{ 
      color: color || undefined,
      fontSize: fontSize || undefined
    }}
  >
    {children}
  </div>
);
