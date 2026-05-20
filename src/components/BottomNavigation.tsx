import { LayoutDashboard, Box, ScanLine, ShoppingCart, Menu } from "lucide-react";

export const BottomNavigation = ({ page, setPage, pending, isAdmin }: any) => {
  const navItems = [
    { id: "dashboard", label: "Home", icon: LayoutDashboard },
    { id: "scan", label: "Scan", icon: ScanLine, badge: pending > 0 ? pending : null },
    { id: "sales", label: "POS", icon: ShoppingCart },
    { id: "units", label: "Tracker", icon: Box },
    { id: "menu", label: "Menu", icon: Menu },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 h-[72px] nav-blur z-[45] flex items-center justify-around px-2 pb-[env(safe-area-inset-bottom)] md:hidden">
      {navItems.map((item) => {
        // Also highlight menu if the current page is one of the sub-pages accessed via Menu
        const isRootPage = ["dashboard", "scan", "sales", "units"].includes(page);
        const active = item.id === "menu" ? !isRootPage : page === item.id;
        const Icon = item.icon;
        return (
          <button
            key={item.id}
            onClick={() => setPage(item.id)}
            className={`flex flex-col items-center justify-center gap-1 min-w-[64px] h-full transition-all relative ${active ? "text-indigo-600" : "text-slate-400"}`}
          >
            <div className={`p-1.5 rounded-xl transition-all ${active ? "bg-indigo-50" : ""}`}>
              <Icon size={22} strokeWidth={active ? 2.5 : 2} />
            </div>
            <span className="text-[10px] font-bold tracking-tight uppercase">{item.label}</span>
            {item.badge && (
              <span className="absolute top-2 right-4 bg-amber-500 text-white text-[9px] font-black min-w-[16px] h-4 flex items-center justify-center rounded-full border-2 border-white px-0.5 animate-pulse">
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
};
