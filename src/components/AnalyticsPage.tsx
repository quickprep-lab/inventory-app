import React, { useMemo, useState } from 'react';
import { Card, Select, Btn } from './ui';
import { AreaChart, Area, BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import { TrendingUp, TrendingDown, DollarSign, Activity, PieChart as PieChartIcon, Target, Users, Package, AlertTriangle, ArrowUpRight, ArrowDownRight, Zap, ShoppingBag } from 'lucide-react';
import { fmt as globalFmt } from '../App';

export function AnalyticsPage({ state }: any) {
  const { sales = [], expenses = [], products = [], units = [], customers = [] } = state;
  const [timeRange, setTimeRange] = useState("all"); // "all", "thisMonth", "lastMonth", "thisYear"

  const fmt = (num: number) => {
    return globalFmt(num);
  };
  const fmtK = (num: number) => {
    if (Math.abs(num) >= 1000000) return (num / 1000000).toFixed(2) + 'M';
    if (Math.abs(num) >= 1000) return (num / 1000).toFixed(1) + 'k';
    return (num || 0).toLocaleString();
  };

  const { filteredSales, filteredExpenses } = useMemo(() => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let startDate = new Date(0); // all time

    if (timeRange === "thisMonth") {
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
    } else if (timeRange === "lastMonth") {
      startDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const endDate = new Date(now.getFullYear(), now.getMonth(), 0);
      return {
        filteredSales: sales.filter((s: any) => new Date(s.saleDate) >= startDate && new Date(s.saleDate) <= endDate),
        filteredExpenses: expenses.filter((e: any) => new Date(e.date) >= startDate && new Date(e.date) <= endDate)
      };
    } else if (timeRange === "thisYear") {
      startDate = new Date(now.getFullYear(), 0, 1);
    }

    return {
      filteredSales: sales.filter((s: any) => new Date(s.saleDate) >= startDate),
      filteredExpenses: expenses.filter((e: any) => new Date(e.date) >= startDate)
    };
  }, [sales, expenses, timeRange]);

  const pnl = useMemo(() => {
    let revenue = 0;
    let cogs = 0;
    let totalExpenses = 0;

    filteredSales.forEach((s: any) => {
      if (s.status !== "Cancelled" && s.status !== "Returned") {
        revenue += (s.totalAmount || 0);
        // calculating cogs
        if (s.items && s.items.length > 0) {
          s.items.forEach((item: any) => {
            const p = products.find((x: any) => x.id === item.productId);
            cogs += (p?.cost || 0) * item.qty;
          });
        }
      }
    });

    filteredExpenses.forEach((e: any) => {
      totalExpenses += (e.amount || 0);
    });

    const grossProfit = revenue - cogs;
    const netProfit = grossProfit - totalExpenses;
    const margin = revenue > 0 ? (netProfit / revenue) * 100 : 0;

    return { revenue, cogs, grossProfit, totalExpenses, netProfit, margin };
  }, [filteredSales, filteredExpenses, products]);

  // Expenses by Category
  const expensePieData = useMemo(() => {
    const map = filteredExpenses.reduce((acc: any, e: any) => {
      acc[e.category] = (acc[e.category] || 0) + (e.amount || 0);
      return acc;
    }, {});
    return Object.keys(map).map(k => ({ name: k, value: map[k] })).sort((a, b) => b.value - a.value);
  }, [filteredExpenses]);

  // Revenue & Profit trend (monthly)
  const monthlyTrend = useMemo(() => {
    const map: any = {};
    sales.forEach((s: any) => {
      if (s.status !== "Cancelled") {
        const d = new Date(s.saleDate);
        const month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        if (!map[month]) map[month] = { month, revenue: 0, cogs: 0, expense: 0 };
        map[month].revenue += (s.totalAmount || 0);
        
        if (s.items && s.items.length > 0) {
          s.items.forEach((item: any) => {
            const p = products.find((x: any) => x.id === item.productId);
            map[month].cogs += (p?.cost || 0) * item.qty;
          });
        }
      }
    });

    expenses.forEach((e: any) => {
      const d = new Date(e.date);
      const month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (!map[month]) map[month] = { month, revenue: 0, cogs: 0, expense: 0 };
      map[month].expense += (e.amount || 0);
    });

    const arr = Object.values(map).sort((a: any, b: any) => a.month.localeCompare(b.month));
    return arr.map((item: any) => {
      const d = new Date(item.month + "-01");
      return {
        ...item,
        display: d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }),
        netProfit: item.revenue - item.cogs - item.expense
      };
    });
  }, [sales, expenses, products]);

  // Sales Pipeline
  const salesPipeline = useMemo(() => {
    const map = filteredSales.reduce((acc: any, s: any) => {
      acc[s.status] = (acc[s.status] || 0) + 1;
      return acc;
    }, {});
    return Object.keys(map).map(k => ({ name: k, value: map[k] })).sort((a,b) => b.value - a.value);
  }, [filteredSales]);

  // Product Performance & Inventory Intelligence
  const productIntelligence = useMemo(() => {
    const productStats = products.map((p: any) => {
      let soldVolume = 0;
      let revenueGenerated = 0;
      
      filteredSales.forEach((s: any) => {
        if (s.status !== "Cancelled" && s.status !== "Returned") {
          s.items?.forEach((item: any) => {
            if (item.productId === p.id) {
              soldVolume += item.qty;
              revenueGenerated += item.pricePerUnit * item.qty;
            }
          });
        }
      });

      const currentStock = units.filter((u: any) => u.productId === p.id && u.status === "IN_STOCK").length;
      
      let recommendation = "";
      let urgency: "critical" | "high" | "normal" | "low" = "normal";

      if (soldVolume > 0 && currentStock <= (soldVolume * 0.5)) {
        recommendation = "Restock ASAP";
        urgency = "critical";
      } else if (soldVolume > 0 && currentStock <= soldVolume) {
        recommendation = "Reorder Soon";
        urgency = "high";
      } else if (soldVolume === 0 && currentStock > 15) {
        recommendation = "Dead Stock Risk";
        urgency = "low";
      } else {
        recommendation = "Adequate Stock";
        urgency = "normal";
      }

      return {
        ...p,
        soldVolume,
        revenueGenerated,
        currentStock,
        recommendation,
        urgency
      };
    });

    return productStats.sort((a, b) => b.soldVolume - a.soldVolume);
  }, [filteredSales, products, units]);

  const COLORS = ['#8b5cf6', '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#6366f1', '#14b8a6'];

  return (
    <div className="flex flex-col gap-5 pb-8">
      <div className="flex justify-between items-center bg-white p-4 rounded-2xl shadow-sm border border-slate-100 hidden md:flex">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight m-0">Business Analytics</h1>
          <p className="text-slate-500 text-sm font-medium mt-1">Advanced insights and financial health</p>
        </div>
        <div>
          <select 
            className="border-none bg-slate-50 text-slate-800 font-bold px-4 py-2 rounded-xl outline-none"
            value={timeRange} 
            onChange={e => setTimeRange(e.target.value)}
          >
            <option value="all">All Time</option>
            <option value="thisYear">This Year</option>
            <option value="thisMonth">This Month</option>
            <option value="lastMonth">Last Month</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5 flex flex-col justify-between">
          <div className="text-[11px] font-black text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
            <DollarSign size={14} className="text-emerald-500" /> Revenue
          </div>
          <div className="text-3xl font-black text-slate-900 tracking-tighter">{fmt(pnl.revenue)}</div>
          <div className="text-xs font-bold text-slate-400 mt-2">Total gross inflow</div>
        </Card>
        <Card className="p-5 flex flex-col justify-between">
          <div className="text-[11px] font-black text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
            <Package size={14} className="text-amber-500" /> COGS (Cost of goods)
          </div>
          <div className="text-3xl font-black text-slate-900 tracking-tighter">{fmt(pnl.cogs)}</div>
          <div className="text-xs font-bold text-slate-400 mt-2">Direct product costs</div>
        </Card>
        <Card className="p-5 flex flex-col justify-between">
          <div className="text-[11px] font-black text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
            <Activity size={14} className="text-rose-500" /> Operating Expenses
          </div>
          <div className="text-3xl font-black text-slate-900 tracking-tighter">{fmt(pnl.totalExpenses)}</div>
          <div className="text-xs font-bold text-slate-400 mt-2">Rent, salaries, ads, etc</div>
        </Card>
        <Card className="p-5 flex flex-col justify-between bg-slate-900 text-white shadow-lg shadow-slate-900/20 border-none">
          <div className="text-[11px] font-black text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
            <Target size={14} className="text-violet-400" /> Net Profit
          </div>
          <div className="text-3xl font-black tracking-tighter" style={{ color: pnl.netProfit >= 0 ? '#34d399' : '#fb7185' }}>
            {fmt(pnl.netProfit)}
          </div>
          <div className="text-xs font-bold text-slate-400 mt-2 flex justify-between">
            <span>Bottom line</span>
            <span className={pnl.margin >= 0 ? "text-emerald-400" : "text-rose-400"}>{pnl.margin.toFixed(1)}% margin</span>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="p-5 lg:col-span-2">
          <div className="mb-6 flex justify-between items-center">
            <h3 className="font-extrabold text-slate-800 m-0 text-[15px]">Revenue & Profit Trajectory</h3>
          </div>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlyTrend} margin={{ top: 5, right: 0, left: 10, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="colorProfit" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="display" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#94a3b8' }} dy={10} />
                <YAxis yAxisId="left" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#94a3b8' }} dx={-10} tickFormatter={(val) => `${val / 1000}k`} />
                <YAxis yAxisId="right" orientation="right" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#94a3b8' }} dx={10} tickFormatter={(val) => `${val / 1000}k`} />
                <Tooltip 
                  contentStyle={{ borderRadius: 12, border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.08)', fontSize: 12, fontWeight: 700 }}
                  itemStyle={{ color: '#0f172a' }}
                />
                <Area yAxisId="left" type="monotone" dataKey="revenue" name="Revenue" stroke="#8b5cf6" strokeWidth={3} fillOpacity={1} fill="url(#colorRev)" />
                <Area yAxisId="right" type="monotone" dataKey="netProfit" name="Net Profit" stroke="#10b981" strokeWidth={3} fillOpacity={1} fill="url(#colorProfit)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h3 className="font-extrabold text-slate-800 m-0 mb-6 text-[15px]">Expense Breakdown</h3>
          {expensePieData.length > 0 ? (
            <div className="h-[300px] w-full flex flex-col">
              <ResponsiveContainer width="100%" height="80%">
                <PieChart>
                  <Pie
                    data={expensePieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                    stroke="none"
                  >
                    {expensePieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} strokeWidth={0} />
                    ))}
                  </Pie>
                  <Tooltip 
                    contentStyle={{ borderRadius: 12, border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.08)', fontSize: 12, fontWeight: 700 }}
                    formatter={(val: number) => fmt(val)}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 mt-4">
                {expensePieData.slice(0, 4).map((entry, idx) => (
                  <div key={entry.name} className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: COLORS[idx % COLORS.length] }}></span>
                    {entry.name}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="h-[300px] flex items-center justify-center text-sm font-medium text-slate-400">
              No expenses recorded
            </div>
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Card className="p-5">
            <h3 className="font-extrabold text-slate-800 m-0 mb-6 text-[15px]">Sales Pipeline (Order Status)</h3>
            {salesPipeline.length > 0 ? (
              <div className="h-[250px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={salesPipeline} layout="vertical" margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                    <XAxis type="number" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#94a3b8' }} />
                    <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#64748b', fontWeight: 700 }} width={100} />
                    <Tooltip 
                      cursor={{ fill: '#f8fafc' }}
                      contentStyle={{ borderRadius: 12, border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.08)', fontSize: 12, fontWeight: 700 }}
                    />
                    <Bar dataKey="value" name="Orders" fill="#3b82f6" radius={[0, 4, 4, 0]}>
                      {salesPipeline.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-[250px] flex items-center justify-center text-sm font-medium text-slate-400">
                No pipeline data
              </div>
            )}
        </Card>
        <Card className="p-5 bg-gradient-to-br from-indigo-50 to-violet-50 border border-indigo-100 flex flex-col justify-center items-center text-center">
            <div className="w-16 h-16 bg-white rounded-2xl shadow-sm text-indigo-500 flex items-center justify-center mb-4">
              <Activity size={32} />
            </div>
            <h3 className="font-black text-xl text-slate-800 mb-2 tracking-tight">System Health & Advice</h3>
            <p className="text-slate-600 text-sm font-medium max-w-sm mb-6">
              {pnl.margin > 20 
                ? "Your business is highly profitable! Ensure you maintain stock levels for top selling items." 
                : pnl.margin > 0 
                  ? "You have a positive margin, but there is room for improvement. Review high-expense categories." 
                  : "Your expenses currently outweigh gross profit. Please review your pricing or overhead costs."}
            </p>
            <div className="bg-white px-5 py-3 rounded-xl shadow-sm border border-slate-100 w-full max-w-sm flex justify-between items-center text-sm font-bold">
              <span className="text-slate-500">Customer Base</span>
              <span className="text-indigo-600">{customers.length} registered</span>
            </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 mt-2">
        <Card className="p-5 overflow-hidden">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h3 className="font-extrabold text-slate-800 m-0 text-lg flex items-center gap-2">
                <Zap size={20} className="text-amber-500" /> Inventory Intelligence
              </h3>
              <p className="text-slate-500 text-sm mt-1">Product performance and AI-driven restock recommendations</p>
            </div>
            <div className="hidden sm:block text-xs font-bold bg-violet-50 text-violet-600 px-3 py-1.5 rounded-lg border border-violet-100">
              Sorted by popular
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200">
                  <th className="pb-3 px-4 font-bold text-slate-500 text-xs uppercase tracking-wider">Product</th>
                  <th className="pb-3 px-4 font-bold text-slate-500 text-xs uppercase tracking-wider text-center">Category</th>
                  <th className="pb-3 px-4 font-bold text-slate-500 text-xs uppercase tracking-wider text-right">Sold Vol.</th>
                  <th className="pb-3 px-4 font-bold text-slate-500 text-xs uppercase tracking-wider text-right">Revenue</th>
                  <th className="pb-3 px-4 font-bold text-slate-500 text-xs uppercase tracking-wider text-right">Cur. Stock</th>
                  <th className="pb-3 px-4 font-bold text-slate-500 text-xs uppercase tracking-wider text-right">Action Needed</th>
                </tr>
              </thead>
              <tbody>
                {productIntelligence.length > 0 ? productIntelligence.map((p: any, idx: number) => (
                  <tr key={p.id} className="border-b border-slate-100 hover:bg-slate-50 transition-colors">
                    <td className="py-4 px-4">
                      <div className="font-bold text-slate-900 text-sm flex items-center gap-2">
                         {p.name}
                         {idx === 0 && <span className="bg-amber-100 text-amber-700 text-[9px] px-1.5 py-0.5 rounded-md uppercase font-black tracking-widest leading-tight">#1</span>}
                      </div>
                      <div className="text-xs text-slate-500 font-medium">SKU: {p.sku}</div>
                    </td>
                    <td className="py-4 px-4 text-center">
                      <span className="inline-block bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md text-xs font-semibold">{p.category}</span>
                    </td>
                    <td className="py-4 px-4 text-right">
                      <div className="font-bold text-slate-900">{p.soldVolume} units</div>
                    </td>
                    <td className="py-4 px-4 text-right">
                      <div className="font-bold text-slate-800 text-sm">{fmt(p.revenueGenerated)}</div>
                    </td>
                    <td className="py-4 px-4 text-right">
                      <div className={`font-bold text-sm ${p.currentStock <= p.soldVolume * 0.5 ? 'text-rose-500' : 'text-slate-900'}`}>{p.currentStock}</div>
                    </td>
                    <td className="py-4 px-4 text-right">
                      {p.urgency === 'critical' && (
                        <span className="inline-flex items-center gap-1.5 bg-rose-50 text-rose-600 px-2.5 py-1 rounded-lg text-xs font-bold border border-rose-100">
                          <AlertTriangle size={12} /> {p.recommendation}
                        </span>
                      )}
                      {p.urgency === 'high' && (
                        <span className="inline-flex items-center gap-1.5 bg-amber-50 text-amber-600 px-2.5 py-1 rounded-lg text-xs font-bold border border-amber-100">
                          <ArrowUpRight size={12} /> {p.recommendation}
                        </span>
                      )}
                      {p.urgency === 'normal' && (
                        <span className="inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-600 px-2.5 py-1 rounded-lg text-xs font-bold border border-emerald-100">
                          <Package size={12} /> {p.recommendation}
                        </span>
                      )}
                      {p.urgency === 'low' && (
                        <span className="inline-flex items-center gap-1.5 bg-slate-100 text-slate-500 px-2.5 py-1 rounded-lg text-xs font-bold border border-slate-200">
                          <ArrowDownRight size={12} /> {p.recommendation}
                        </span>
                      )}
                    </td>
                  </tr>
                )) : (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400 font-medium text-sm">
                      No product data available in this time range.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

    </div>
  );
}
