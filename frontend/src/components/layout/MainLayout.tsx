import React, { useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ShoppingCart,
  Package,
  Boxes,
  LayoutDashboard,
  Users,
  Settings,
  LogOut,
  Menu,
  X,
  AlertTriangle,
  Store,
  Receipt,
  Clock,
  BarChart3,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../api/client';

export const MainLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [lowStockCount, setLowStockCount] = useState(0);

  useEffect(() => {
    api
      .get('/inventory/low-stock')
      .then((res) => setLowStockCount((res.data.data || []).length))
      .catch(() => {});
  }, [location.pathname]);

  const navItems = [
    { to: '/pos', label: 'Kasir (POS)', icon: ShoppingCart, roles: ['admin', 'kasir'] },
    { to: '/shifts', label: 'Shift Kasir', icon: Clock, roles: ['admin', 'kasir'] },
    { to: '/transactions', label: 'Riwayat Transaksi', icon: Receipt, roles: ['admin', 'kasir'] },
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['admin'] },
    { to: '/reports', label: 'Laporan & Export', icon: BarChart3, roles: ['admin'] },
    { to: '/products', label: 'Produk & Kategori', icon: Package, roles: ['admin'] },
    {
      to: '/inventory',
      label: 'Inventori & Stok',
      icon: Boxes,
      roles: ['admin'],
      badge: lowStockCount,
    },
    { to: '/users', label: 'Pengguna', icon: Users, roles: ['admin'] },
    { to: '/settings', label: 'Pengaturan Toko', icon: Settings, roles: ['admin'] },
  ].filter((item) => user && item.roles.includes(user.role));

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-900/50 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-64 bg-slate-900 text-slate-100 flex flex-col transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-emerald-500 flex items-center justify-center text-white">
              <Store className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-base leading-tight">KasirPro POS</div>
              <div className="text-[11px] text-slate-400">Retail & UMKM</div>
            </div>
          </div>
          <button
            className="lg:hidden text-slate-400 hover:text-white"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center justify-between px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4" />
                  {item.label}
                </span>
                {item.badge && item.badge > 0 ? (
                  <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-amber-500 text-slate-950">
                    {item.badge}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-800">
          <div className="px-3 py-2 mb-2 rounded-lg bg-slate-800/70">
            <div className="text-sm font-semibold truncate">{user?.name}</div>
            <div className="text-xs text-slate-400 capitalize">Role: {user?.role}</div>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-rose-300 hover:bg-rose-500/15 hover:text-rose-200 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Keluar
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <button
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="font-semibold text-slate-800 text-base">
              {navItems.find((i) => i.to === location.pathname)?.label || 'KasirPro POS'}
            </h1>
          </div>

          {user?.role === 'admin' && lowStockCount > 0 && (
            <Link
              to="/inventory"
              className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium hover:bg-amber-100 transition-colors"
            >
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <span>{lowStockCount} produk stok menipis</span>
            </Link>
          )}
        </header>

        <main className="flex-1 p-4 lg:p-6 overflow-x-hidden">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
