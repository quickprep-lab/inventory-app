import { useState, useMemo } from 'react';
import { Card, Inp, Btn, Tbl, TR, TD, Pagination } from './ui';
import { Search } from 'lucide-react';

export function AuditPage({ state }: any) {
  const { auditLogs } = state;
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const rowsPerPage = 25;

  const filteredLogs = useMemo(() => {
    return (auditLogs || []).filter((log: any) => {
      const q = search.toLowerCase();
      return (
        log.action.toLowerCase().includes(q) ||
        (log.details || "").toLowerCase().includes(q) ||
        log.userId.toLowerCase().includes(q)
      );
    }).sort((a: any, b: any) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }, [auditLogs, search]);

  const pagedRows = useMemo(() => filteredLogs.slice((page - 1) * rowsPerPage, page * rowsPerPage), [filteredLogs, page]);

  return (
    <div>
      <div className="flex justify-between items-center mb-[22px]">
        <div>
          <h1 className="m-0 text-2xl font-black text-slate-900">Audit Logs</h1>
          <p className="m-0 mt-0.5 text-[13px] text-slate-500">Track user actions, changes, and system events.</p>
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className="p-[13px_18px] border-b border-slate-100 bg-white flex justify-between items-center">
          <div className="relative max-w-[320px] w-full">
            <Search size={14} className="absolute left-[11px] top-1/2 -translate-y-1/2 text-slate-400" />
            <Inp value={search} onChange={(e: any) => setSearch(e.target.value)} placeholder="Search logs..." className="pl-[33px] !w-full" />
          </div>
          <span className="text-[11px] text-slate-400 font-medium">{filteredLogs.length} events found</span>
        </div>
        
        <Tbl
          cols={["Timestamp", "User/Actor", "Action", "Details"]}
          rows={pagedRows}
          renderRow={(log: any, i: number, style: any) => (
            <TR key={log.id} i={i} style={{...style, display: "flex"}}>
              <TD color="#64748b">{new Date(log.timestamp).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" })}</TD>
              <TD bold>{log.userId || "System"}</TD>
              <TD bold color="#0f172a">
                <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md text-[11px] font-bold uppercase tracking-wider">{log.action}</span>
              </TD>
              <TD color="#475569">{log.details}</TD>
            </TR>
          )}
        />
        {filteredLogs.length > rowsPerPage && (
          <Pagination total={filteredLogs.length} page={page} onPageChange={setPage} rowsPerPage={rowsPerPage} />
        )}
      </Card>
    </div>
  );
}
