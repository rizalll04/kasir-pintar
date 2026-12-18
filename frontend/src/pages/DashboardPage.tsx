import React, { useEffect, useState } from 'react';
import {
  TrendingUp,
  ShoppingBag,
  DollarSign,
  AlertTriangle,
  Award,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { api, formatRupiah } from '../api/client';

interface DashboardData {
  today: {
    revenue: number;
    gross_profit: number;
    tx_count: number;
    low_stock_count: number;
  };
  chart: Array<{ date: string; revenue: number; profit: number; tx_count: number }>;
  top_products: Array<{
    item_name: string;
    sku: string | null;
    total_qty: number;
    total_revenue: number;
  }>;
}

export const DashboardPage: React.FC = () => {
  const [days, setDays] = useState<7 | 30>(7);
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .get('/reports/dashboard', { params: { days } })
      .then((res) => setData(res.data.data))
      .finally(() => setLoading(false));
  }, [days]);

  if (loading || !data) {
    return <div className="p-8 text-center text-slate-400 text-sm">Memuat dashboard...</div>;
  }

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-slate-500">Omzet Hari Ini</div>
            <div className="text-2xl font-extrabold text-slate-900 mt-1">
              {formatRupiah(data.today.revenue)}
            </div>
          </div>
          <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
            <DollarSign className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-slate-500">Est. Laba Kotor Hari Ini</div>
            <div className="text-2xl font-extrabold text-emerald-700 mt-1">
              {formatRupiah(data.today.gross_profit)}
            </div>
          </div>
          <div className="w-12 h-12 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
            <TrendingUp className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-slate-500">Transaksi Hari Ini</div>
            <div className="text-2xl font-extrabold text-slate-900 mt-1">
              {data.today.tx_count}
            </div>
          </div>
          <div className="w-12 h-12 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center">
            <ShoppingBag className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-slate-500">Produk Stok Menipis</div>
            <div className="text-2xl font-extrabold text-amber-700 mt-1">
              {data.today.low_stock_count}
            </div>
          </div>
          <div className="w-12 h-12 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
            <AlertTriangle className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Chart + Top Products */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-slate-900">Grafik Penjualan & Laba Kotor</h2>
            <div className="inline-flex rounded-xl border border-slate-200 p-0.5 text-xs">
              <button
                onClick={() => setDays(7)}
                className={`px-3 py-1 rounded-lg font-semibold cursor-pointer ${
                  days === 7 ? 'bg-emerald-600 text-white' : 'text-slate-600'
                }`}
              >
                7 Hari
              </button>
              <button
                onClick={() => setDays(30)}
                className={`px-3 py-1 rounded-lg font-semibold cursor-pointer ${
                  days === 30 ? 'bg-emerald-600 text-white' : 'text-slate-600'
                }`}
              >
                30 Hari
              </button>
            </div>
          </div>

          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.chart}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v: string) => v.slice(5)}
                />
                <YAxis
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v: number) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))}
                />
                <Tooltip
                  formatter={(value: number, name: string) => [
                    formatRupiah(value),
                    name === 'revenue' ? 'Omzet' : 'Laba Kotor',
                  ]}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#059669"
                  strokeWidth={2.5}
                  fill="url(#revGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="profit"
                  stroke="#2563eb"
                  strokeWidth={2}
                  fill="none"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Top Selling Products */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <h2 className="font-bold text-slate-900 mb-4 flex items-center gap-2">
            <Award className="w-5 h-5 text-amber-500" />
            <span>Produk Terlaris ({days} Hari)</span>
          </h2>
          {data.top_products.length === 0 ? (
            <div className="py-10 text-center text-slate-400 text-sm">
              Belum ada data penjualan.
            </div>
          ) : (
            <div className="space-y-3">
              {data.top_products.map((p, idx) => (
                <div
                  key={`${p.item_name}-${idx}`}
                  className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 last:border-0"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 text-sm truncate">
                      {idx + 1}. {p.item_name}
                    </div>
                    <div className="text-xs text-slate-500">Terjual: {p.total_qty}</div>
                  </div>
                  <div className="font-bold text-emerald-700 text-xs shrink-0">
                    {formatRupiah(p.total_revenue)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
