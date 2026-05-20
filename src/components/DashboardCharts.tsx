import { useMemo } from 'react';
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Card } from './ui';

export function DashboardCharts({ state }: any) {
  const { sales, units, products, categories } = state;

  const salesData = useMemo(() => {
    const last30Days = [...Array(30)].map((_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (29 - i));
      return d.toISOString().split('T')[0];
    });

    const dailyMap = (sales || []).reduce((acc: any, s: any) => {
      const date = new Date(s.saleDate).toISOString().split('T')[0];
      acc[date] = (acc[date] || 0) + s.totalAmount;
      return acc;
    }, {});

    let cum = 0;
    return last30Days.map(date => {
      cum += dailyMap[date] || 0;
      return {
        date: new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        daily: dailyMap[date] || 0,
        cumulative: cum
      };
    });
  }, [sales]);

  const stockByCategory = useMemo(() => {
    const catMap = units.filter((u: any) => u.status === "IN_STOCK").reduce((acc: any, u: any) => {
      const p = products.find((x: any) => x.id === u.productId);
      if (p) {
        acc[p.categoryId] = (acc[p.categoryId] || 0) + 1;
      }
      return acc;
    }, {});
    
    return Object.keys(catMap).map(catId => {
      const cat = (categories || []).find((c: any) => c.id === catId);
      return {
        name: cat ? cat.name : catId,
        count: catMap[catId]
      };
    }).sort((a,b) => b.count - a.count).slice(0, 5);
  }, [units, products, categories]);

  const productAnalytics = useMemo(() => {
    // Determine unit lookups efficiently
    const unitMap = new Map<string, any>();
    units.forEach((u: any) => {
      unitMap.set(u.unitId, u);
    });

    const productMap = new Map<string, any>();
    products.forEach((p: any) => productMap.set(p.id, p));

    const productStats: Record<string, { name: string, qty: number, revenue: number, cost: number }> = {};
    
    products.forEach((p: any) => {
      productStats[p.id] = { name: p.name, qty: 0, revenue: 0, cost: 0 };
    });

    (sales || []).forEach((s: any) => {
      if (s.items && s.items.length > 0) {
        s.items.forEach((item: any) => {
          if (productStats[item.productId]) {
            productStats[item.productId].qty += 1;
            productStats[item.productId].revenue += (item.price || 0);
            const p = productMap.get(item.productId);
            productStats[item.productId].cost += (p?.cost || 0) + (item.extraCost || 0);
          }
        });
      } else {
        (s.unitIds || []).forEach((uId: string) => {
          const unit = unitMap.get(uId);
          if (unit) {
            const p = productMap.get(unit.productId);
            if (p && productStats[p.id]) {
              productStats[p.id].qty += 1;
              productStats[p.id].revenue += (p.price || 0);
              productStats[p.id].cost += (p.cost || 0);
            }
          }
        });
      }
    });

    const statsArray = Object.values(productStats).filter(st => st.qty > 0 || st.revenue > 0);
    const bestSelling = [...statsArray].sort((a,b) => b.qty - a.qty).slice(0, 5);
    const leastSelling = [...statsArray].sort((a,b) => a.qty - b.qty).slice(0, 5);
    
    const profitMarginData = statsArray.map(st => ({
      name: st.name,
      profit: st.revenue - st.cost,
      margin: st.revenue > 0 ? ((st.revenue - st.cost) / st.revenue * 100).toFixed(1) : 0
    })).sort((a,b) => b.profit - a.profit).slice(0, 5);

    return { bestSelling, leastSelling, profitMarginData };
  }, [sales, units, products]);

  return (
    <div className="flex flex-col gap-4 mb-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-5 overflow-hidden">
          <h3 className="font-extrabold text-slate-800 m-0 mb-5 text-[15px]">Sales (Last 30 Days)</h3>
          <div className="h-[250px] w-full" style={{ minHeight: 250 }}>
            <ResponsiveContainer width="100%" height="100%" debounce={50}>
              <AreaChart data={salesData} margin={{ top: 5, right: 0, left: 10, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorDaily" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#94a3b8' }} dy={10} minTickGap={20} />
                <YAxis yAxisId="left" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#94a3b8' }} dx={-10} tickFormatter={(val) => `${val / 1000}k`} />
                <Tooltip 
                  contentStyle={{ borderRadius: 12, border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.08)', fontSize: 12, fontWeight: 700 }}
                  itemStyle={{ color: '#0f172a' }}
                  formatter={(val: number) => ['UGX ' + val.toLocaleString(), 'Revenue']}
                />
                <Area yAxisId="left" type="monotone" dataKey="daily" stroke="#8b5cf6" strokeWidth={3} fillOpacity={1} fill="url(#colorDaily)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
        
        <Card className="p-5 overflow-hidden">
          <h3 className="font-extrabold text-slate-800 m-0 mb-5 text-[15px]">Stock by Category (Top 5)</h3>
          <div className="h-[250px] w-full" style={{ minHeight: 250 }}>
            <ResponsiveContainer width="100%" height="100%" debounce={50}>
              <BarChart data={stockByCategory} margin={{ top: 5, right: 0, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#94a3b8' }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#94a3b8' }} dx={-10} />
                <Tooltip 
                  cursor={{ fill: '#f8fafc' }}
                  contentStyle={{ borderRadius: 12, border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.08)', fontSize: 12, fontWeight: 700 }}
                />
                <Bar dataKey="count" fill="#10b981" radius={[4, 4, 0, 0]} name="In Stock Units" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="p-5 overflow-hidden">
          <h3 className="font-extrabold text-slate-800 m-0 mb-4 text-[15px]">Best Selling Products</h3>
          <div className="w-full flex flex-col gap-3">
            {productAnalytics.bestSelling.length > 0 ? productAnalytics.bestSelling.map((p, i) => (
              <div key={i} className="flex justify-between items-center text-sm border-b border-slate-50 pb-2">
                <span className="font-bold text-slate-700 truncate mr-2">{p.name}</span>
                <span className="font-mono text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded text-xs font-bold">{p.qty} sold</span>
              </div>
            )) : <div className="text-sm text-slate-400">No sales data</div>}
          </div>
        </Card>

        <Card className="p-5 overflow-hidden">
          <h3 className="font-extrabold text-slate-800 m-0 mb-4 text-[15px]">Least Selling Products</h3>
          <div className="w-full flex flex-col gap-3">
            {productAnalytics.leastSelling.length > 0 ? productAnalytics.leastSelling.map((p, i) => (
              <div key={i} className="flex justify-between items-center text-sm border-b border-slate-50 pb-2">
                <span className="font-bold text-slate-700 truncate mr-2">{p.name}</span>
                <span className="font-mono text-rose-600 bg-rose-50 px-2 py-0.5 rounded text-xs font-bold">{p.qty} sold</span>
              </div>
            )) : <div className="text-sm text-slate-400">No sales data</div>}
          </div>
        </Card>

        <Card className="p-5 overflow-hidden">
          <h3 className="font-extrabold text-slate-800 m-0 mb-4 text-[15px]">Top Profit Margins</h3>
          <div className="w-full flex flex-col gap-3">
            {productAnalytics.profitMarginData.length > 0 ? productAnalytics.profitMarginData.map((p, i) => (
              <div key={i} className="flex justify-between items-center text-sm border-b border-slate-50 pb-2">
                <span className="font-bold text-slate-700 truncate mr-2">{p.name}</span>
                <div className="text-right flex flex-col">
                  <span className="font-mono text-indigo-600 font-bold text-xs">UGX {(p.profit / 1000).toFixed(1)}k</span>
                  <span className="text-[10px] text-slate-400 font-bold">{p.margin}% margin</span>
                </div>
              </div>
            )) : <div className="text-sm text-slate-400">No sales data</div>}
          </div>
        </Card>
      </div>
    </div>
  );
}
