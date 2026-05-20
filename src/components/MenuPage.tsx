import { 
  LayoutDashboard, 
  Package, 
  Tag, 
  Warehouse, 
  Users, 
  ShoppingCart, 
  Plus, 
  Trash2, 
  ScanLine, 
  Layers, 
  Printer, 
  History, 
  UserCheck, 
  Store, 
  Receipt, 
  Activity, 
  PackageSearch,
  Settings,
  LogOut,
  ChevronRight
} from "lucide-react";

export const MenuPage = ({ setPage, isAdmin, isSuperAdmin, onLogout, pending, state }: any) => {
  const categories = [
    {
      label: "Unit Tracking",
      items: [
        { id: "scan", label: "Warehouse Scan", desc: "Live barcode verification & receiving", icon: ScanLine, bg: "bg-amber-100 text-amber-600", badge: pending > 0 ? pending : null },
        { id: "addstock", label: "Add Stock Batch", desc: "Produce unique serialized labels", icon: Plus, bg: "bg-emerald-100 text-emerald-600" },
        { id: "units", label: "Unit Tracker", desc: "Track individual item states & validity", icon: PackageSearch, bg: "bg-indigo-100 text-indigo-600" },
        { id: "batches", label: "Batch Manager", desc: "Optimize bulk production runs", icon: Layers, bg: "bg-violet-100 text-violet-600" },
      ]
    },
    {
      label: "POS & Operations",
      items: [
        { id: "sales", label: "POS / Checkout", desc: "In-hand sales & delivery dispatch", icon: ShoppingCart, bg: "bg-blue-100 text-blue-600" },
        { id: "customers", label: "Customers (CRM)", desc: "Manage phone, records, spent value", icon: UserCheck, bg: "bg-rose-100 text-rose-600" },
        { id: "suppliers", label: "Suppliers", desc: "Sourcing details & lead-time info", icon: Store, bg: "bg-teal-100 text-teal-600" },
        { id: "expenses", label: "Expenses", desc: "Track operational payouts & COGS", icon: Receipt, bg: "bg-orange-100 text-orange-600" },
      ]
    },
    {
      label: "Inventory Registry",
      items: [
        { id: "products", label: "Products", desc: "Configure SKU pricing & cost points", icon: Package, bg: "bg-sky-100 text-sky-600" },
        { id: "labeldesigner", label: "Label Designer", desc: "Custom printable barcode sheets", icon: Printer, bg: "bg-fuchsia-100 text-fuchsia-600" },
        { id: "categories", label: "Categories", desc: "Group inventory hierarchies", icon: Tag, bg: "bg-pink-100 text-pink-600" },
        { id: "warehouses", label: "Warehouses", desc: "Track localized capacities & uses", icon: Warehouse, bg: "bg-purple-100 text-purple-600" },
      ]
    },
    {
      label: "Analytics & Systems",
      items: [
        { id: "analytics", label: "Analytics Dashboard", desc: "View multi-warehouse summaries", icon: Activity, bg: "bg-cyan-100 text-cyan-600" },
        { id: "users", label: "Users & Rules", desc: "Define roles & staff bounds", icon: Users, bg: "bg-slate-100 text-slate-600", adminOnly: true },
        { id: "audit", label: "Audit Log Trail", desc: "Track database actions", icon: History, bg: "bg-neutral-100 text-neutral-600", adminOnly: true },
        { id: "trash", label: "Recycle Bin", desc: "Restore deleted records", icon: Trash2, bg: "bg-pink-100 text-pink-600", adminOnly: true },
        { id: "settings", label: "App Settings", desc: "Control general formats & metadata", icon: Settings, bg: "bg-zinc-100 text-zinc-600", adminOnly: true },
      ]
    }
  ];

  return (
    <div className="max-w-xl mx-auto pb-24">
      {/* Header Profile Tile */}
      <div className="bg-white rounded-3xl p-5 mb-6 border border-slate-100 shadow-sm flex items-center gap-4">
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-indigo-500 to-violet-500 flex items-center justify-center text-xl font-black text-white shadow-inner">
          {state?.users?.[0]?.name?.charAt(0) || "A"}
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-slate-800 font-extrabold text-lg leading-tight">Ammarah Inventory Pro</div>
          <div className="text-slate-500 text-xs font-medium mt-0.5">Role: {isAdmin ? (isSuperAdmin ? "Super Admin" : "Admin") : "Staff"}</div>
        </div>
        <button 
          onClick={onLogout}
          className="p-3 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-2xl transition-colors cursor-pointer border-none"
        >
          <LogOut size={18} />
        </button>
      </div>

      {categories.map((cat) => {
        // Filter out items that are admin-only if they are not admin
        const visibleItems = cat.items.filter(item => !item.adminOnly || isAdmin);
        if (visibleItems.length === 0) return null;

        return (
          <div key={cat.label} className="mb-6">
            <h2 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-3 pl-1">{cat.label}</h2>
            <div className="space-y-2">
              {visibleItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    onClick={() => setPage(item.id)}
                    className="w-full bg-white hover:bg-slate-50 border border-slate-100 rounded-2xl p-4 flex items-center gap-4 cursor-pointer text-left transition-all hover:translate-x-0.5 active:scale-[0.99]"
                  >
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${item.bg}`}>
                      <Icon size={20} strokeWidth={2.5} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-slate-800 text-sm tracking-tight">{item.label}</span>
                        {item.badge && (
                          <span className="bg-amber-500 text-white text-[9px] font-black px-1.5 py-0.5 rounded-full animate-pulse">
                            {item.badge}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 font-medium truncate mt-0.5">{item.desc}</p>
                    </div>
                    <ChevronRight size={16} className="text-slate-300" />
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}

      <div className="text-center text-[11px] text-slate-400 font-bold uppercase tracking-wider mt-8 pb-4">
        Ammarah Pro v3.5.0
      </div>
    </div>
  );
};
