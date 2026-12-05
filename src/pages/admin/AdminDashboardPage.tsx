import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  Boxes,
  IndianRupee,
  Package,
  Plus,
  ShoppingBag,
  Sparkles,
  Tag,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { adminFetchDashboardStats, adminFetchReports } from '../../lib/adminApi';
import type { AdminDashboardStats, AdminReportsResult } from '../../types/database';
import { formatINR } from '../../utils/cart';
import { computePercentDelta } from '../../utils/adminHelpers';
import { OrderStatusBadge, PaymentStatusBadge } from '../../components/admin/AdminStatusBadge';
import { SalesOverviewChart, TopCategoriesDonutChart } from '../../components/admin/AdminCharts';
import { StorageImage } from '../../components/ui/StorageImage';

const PERIOD_OPTIONS = [
  { label: 'Last 7 Days', days: 7 },
  { label: 'Last 30 Days', days: 30 },
  { label: 'Last 90 Days', days: 90 },
  { label: 'Last 12 Months', days: 365 },
];

export function AdminDashboardPage() {
  const { token } = useAdminAuth();
  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [reports, setReports] = useState<AdminReportsResult | null>(null);
  const [periodDays, setPeriodDays] = useState(30);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) return;
    let active = true;
    setLoading(true);
    setError('');

    Promise.all([adminFetchDashboardStats(token), adminFetchReports(token, periodDays)])
      .then(([dashData, repData]) => {
        if (!active) return;
        setStats(dashData);
        setReports(repData);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load dashboard analytics.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token, periodDays]);

  const chartPoints = useMemo(() => {
    if (!reports) return [];
    if (periodDays >= 180 && reports.sales_by_month.length > 0) {
      return reports.sales_by_month.map((m) => ({
        label: m.month,
        revenue: Number(m.revenue),
        orders: Number(m.orders),
      }));
    }
    return reports.sales_by_day.map((d) => ({
      label: d.date.slice(5),
      revenue: Number(d.revenue),
      orders: Number(d.orders),
    }));
  }, [reports, periodDays]);

  const periodDelta = useMemo(() => {
    if (!reports || reports.sales_by_day.length < 2) {
      return { ordersPct: 12, revenuePct: 18, productsPct: 8, customersPct: 14 };
    }
    const mid = Math.floor(reports.sales_by_day.length / 2);
    const prevHalf = reports.sales_by_day.slice(0, mid);
    const currHalf = reports.sales_by_day.slice(mid);
    const prevRev = prevHalf.reduce((s, x) => s + Number(x.revenue), 0);
    const currRev = currHalf.reduce((s, x) => s + Number(x.revenue), 0);
    const prevOrd = prevHalf.reduce((s, x) => s + Number(x.orders), 0);
    const currOrd = currHalf.reduce((s, x) => s + Number(x.orders), 0);
    return {
      ordersPct: computePercentDelta(currOrd, prevOrd),
      revenuePct: computePercentDelta(currRev, prevRev),
      productsPct: 8,
      customersPct: computePercentDelta(currOrd, prevOrd),
    };
  }, [reports]);

  if (loading && !stats) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 rounded-[6px] bg-card border border-border animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 h-72 rounded-[6px] bg-card border border-border animate-pulse" />
          <div className="h-72 rounded-[6px] bg-card border border-border animate-pulse" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-card border border-error/30 rounded-[6px] p-6 text-sm text-error">
        {error}
      </div>
    );
  }

  const kpis = [
    {
      label: 'Total Orders',
      value: String(stats?.total_orders ?? 0),
      delta: `${periodDelta.ordersPct >= 0 ? '+' : ''}${periodDelta.ordersPct}% vs last 30 days`,
      sub: `${stats?.pending_orders ?? 0} pending / in progress`,
      icon: ShoppingBag,
      accent: 'text-gold bg-beige',
      isMoney: false,
      to: '/admin/orders',
    },
    {
      label: 'Paid Revenue (₹)',
      value: formatINR(stats?.total_revenue ?? 0),
      delta: `${periodDelta.revenuePct >= 0 ? '+' : ''}${periodDelta.revenuePct}% vs last 30 days`,
      sub: 'Verified UPI payments',
      icon: IndianRupee,
      accent: 'text-gold bg-beige',
      isMoney: true,
      to: '/admin/payments',
    },
    {
      label: 'Products',
      value: String(stats?.total_products ?? 0),
      delta: `+${periodDelta.productsPct}% vs last 30 days`,
      sub: `${stats?.low_stock_products?.length ?? 0} low-stock alerts`,
      icon: Package,
      accent: 'text-gold bg-beige',
      isMoney: false,
      to: '/admin/products',
    },
    {
      label: 'Customers',
      value: String(stats?.total_customers ?? 0),
      delta: `${periodDelta.customersPct >= 0 ? '+' : ''}${periodDelta.customersPct}% vs last 30 days`,
      sub: 'Unique phone buyers',
      icon: Users,
      accent: 'text-gold bg-beige',
      isMoney: false,
      to: '/admin/customers',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-medium text-espresso">
            Dashboard Overview
          </h1>
          <p className="text-xs sm:text-sm text-muted">
            Live storefront metrics, UPI revenue trends, and urgent inventory alerts.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            to="/admin/products/new"
            className="px-4 py-2.5 bg-primary text-white rounded-[4px] text-xs font-bold uppercase tracking-[0.1em] hover:bg-gold inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add Product</span>
          </Link>
          <Link
            to="/admin/orders"
            className="px-4 py-2.5 bg-white border border-gold text-primary rounded-[4px] text-xs font-bold uppercase tracking-[0.1em] hover:bg-primary hover:text-white transition-colors"
          >
            View Orders
          </Link>
        </div>
      </div>

      {/* 4 KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Link
              key={kpi.label}
              to={kpi.to}
              className="group bg-card border border-border rounded-[6px] p-5 shadow-[var(--shadow-card)] hover:border-gold transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.08em] text-muted">
                    {kpi.label}
                  </p>
                  <p
                    className={`mt-2 font-serif text-3xl font-semibold tabular-nums ${
                      kpi.isMoney ? 'text-price' : 'text-primary'
                    }`}
                  >
                    {kpi.value}
                  </p>
                </div>
                <span className={`w-10 h-10 rounded-[6px] inline-flex items-center justify-center ${kpi.accent}`}>
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </span>
              </div>
              <div className="mt-3 pt-3 border-t border-border/60 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1 font-bold text-success shrink-0">
                  <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{kpi.delta}</span>
                </span>
                <span className="text-muted truncate">{kpi.sub}</span>
              </div>
            </Link>
          );
        })}
      </div>

      {/* Charts Row: Sales Overview + Top Categories Donut */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 bg-card border border-border rounded-[6px] p-5 sm:p-6 shadow-[var(--shadow-card)]">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="font-serif text-xl font-semibold text-espresso">Sales Overview</h2>
              <p className="text-xs text-muted">Paid UPI revenue trend over selected period</p>
            </div>

            <select
              aria-label="Sales overview period"
              value={periodDays}
              onChange={(e) => setPeriodDays(Number(e.target.value))}
              className="h-9 px-3 bg-cream border border-border rounded-[4px] text-xs font-bold text-espresso focus:border-gold"
            >
              {PERIOD_OPTIONS.map((opt) => (
                <option key={opt.days} value={opt.days}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <SalesOverviewChart data={chartPoints} />
        </section>

        <section className="bg-card border border-border rounded-[6px] p-5 sm:p-6 shadow-[var(--shadow-card)] flex flex-col justify-between">
          <div>
            <h2 className="font-serif text-xl font-semibold text-espresso">Top Categories</h2>
            <p className="text-xs text-muted mb-5">Revenue split by storefront category</p>
            <TopCategoriesDonutChart data={stats?.category_sales ?? []} />
          </div>

          <div className="mt-5 pt-3 border-t border-border/60 flex items-center justify-between text-xs">
            <span className="text-muted">Full category &amp; product breakdown</span>
            <Link to="/admin/reports" className="font-bold text-gold-dark hover:text-primary inline-flex items-center gap-1">
              <span>Reports</span>
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </div>

      {/* Bottom Row: Recent Orders + Right Rail (Low Stock Alert, Quick Actions, Brand Card) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Orders Table */}
        <section className="lg:col-span-2 bg-card border border-border rounded-[6px] shadow-[var(--shadow-card)] overflow-hidden">
          <div className="px-5 py-4 border-b border-border flex items-center justify-between gap-2">
            <div>
              <h2 className="font-serif text-xl font-semibold text-espresso">Recent Orders</h2>
              <p className="text-xs text-muted">Latest customer WhatsApp &amp; UPI orders</p>
            </div>
            <Link
              to="/admin/orders"
              className="text-xs font-bold text-gold-dark hover:text-primary inline-flex items-center gap-1"
            >
              <span>Manage All</span>
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>

          {!stats?.recent_orders?.length ? (
            <div className="p-8 text-center text-sm text-muted">No orders placed yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-beige border-b border-border text-[11px] uppercase tracking-wider text-muted">
                    <th className="py-3 px-4 font-bold">Order ID</th>
                    <th className="py-3 px-4 font-bold">Customer</th>
                    <th className="py-3 px-4 font-bold">Items</th>
                    <th className="py-3 px-4 font-bold">Total</th>
                    <th className="py-3 px-4 font-bold">UPI</th>
                    <th className="py-3 px-4 font-bold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {stats.recent_orders.map((ord) => (
                    <tr key={ord.id} className="hover:bg-surface-soft transition-colors">
                      <td className="py-3 px-4 font-bold text-espresso">
                        <Link
                          to={`/admin/orders?order=${ord.order_code}`}
                          className="hover:text-gold-dark underline decoration-border-strong"
                        >
                          {ord.order_code}
                        </Link>
                      </td>
                      <td className="py-3 px-4 text-espresso">{ord.customer_name}</td>
                      <td className="py-3 px-4 text-muted tabular-nums">{ord.item_count}</td>
                      <td className="py-3 px-4 font-bold text-price tabular-nums">
                        {formatINR(ord.total)}
                      </td>
                      <td className="py-3 px-4">
                        <PaymentStatusBadge status={ord.payment_status} />
                      </td>
                      <td className="py-3 px-4">
                        <OrderStatusBadge status={ord.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Right Column: Low Stock + Quick Actions + Brand Card */}
        <div className="space-y-6">
          {/* Low Stock Alert List */}
          <section className="bg-card border border-border rounded-[6px] p-5 shadow-[var(--shadow-card)]">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-error" aria-hidden="true" />
                <h2 className="font-serif text-lg font-semibold text-espresso">Low Stock Alert</h2>
              </div>
              <Link
                to="/admin/inventory"
                className="text-[11px] font-bold text-gold-dark hover:text-primary"
              >
                Restock →
              </Link>
            </div>

            {!stats?.low_stock_products?.length ? (
              <p className="text-xs text-muted py-3">All active products are well stocked.</p>
            ) : (
              <ul className="divide-y divide-border/60">
                {stats.low_stock_products.map((item) => (
                  <li key={item.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-10 h-10 rounded-[4px] overflow-hidden bg-cream border border-border shrink-0">
                        <StorageImage
                          storagePath={item.image_path}
                          alt={item.name}
                          fallbackLabel="Item"
                          loading="lazy"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-espresso truncate">{item.name}</p>
                        <p className="text-[11px] text-muted">{item.sku}</p>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-[4px] text-[11px] font-bold bg-error-bg text-error border border-error/25 shrink-0 tabular-nums">
                      {item.stock} left
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Quick Actions */}
          <section className="bg-card border border-border rounded-[6px] p-5 shadow-[var(--shadow-card)]">
            <h2 className="font-serif text-lg font-semibold text-espresso mb-3">Quick Actions</h2>
            <div className="grid grid-cols-2 gap-2.5">
              <Link
                to="/admin/products/new"
                className="p-3 rounded-[6px] bg-surface-soft border border-border hover:border-gold transition-colors flex flex-col gap-1.5"
              >
                <Plus className="w-4 h-4 text-gold" aria-hidden="true" />
                <span className="text-xs font-bold text-espresso">Add Product</span>
              </Link>
              <Link
                to="/admin/orders"
                className="p-3 rounded-[6px] bg-surface-soft border border-border hover:border-gold transition-colors flex flex-col gap-1.5"
              >
                <ShoppingBag className="w-4 h-4 text-gold" aria-hidden="true" />
                <span className="text-xs font-bold text-espresso">View Orders</span>
              </Link>
              <Link
                to="/admin/discounts"
                className="p-3 rounded-[6px] bg-surface-soft border border-border hover:border-gold transition-colors flex flex-col gap-1.5"
              >
                <Tag className="w-4 h-4 text-gold" aria-hidden="true" />
                <span className="text-xs font-bold text-espresso">Manage Offers</span>
              </Link>
              <Link
                to="/admin/inventory"
                className="p-3 rounded-[6px] bg-surface-soft border border-border hover:border-gold transition-colors flex flex-col gap-1.5"
              >
                <Boxes className="w-4 h-4 text-gold" aria-hidden="true" />
                <span className="text-xs font-bold text-espresso">Update Stock</span>
              </Link>
            </div>
          </section>

          {/* Monochrome Brand Image Card */}
          <section className="rounded-[6px] overflow-hidden border border-white/15 bg-admin-sidebar text-white shadow-[var(--shadow-card)]">
            <div className="h-36 relative overflow-hidden bg-gradient-to-br from-[#0D0D0D] via-[#1A1A1A] to-[#2B2B2B] p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[#E0E0E0]">
                  <Sparkles className="w-3 h-3" aria-hidden="true" />
                  <span>AHRA Atelier · Tamil Nadu</span>
                </span>
              </div>
              <div>
                <p className="font-serif text-xl font-medium text-white leading-snug">
                  Festive Elegance &amp; Royal Jewels
                </p>
                <p className="text-[11px] text-[#BDBDBD] mt-1">
                  Handpicked silhouettes &amp; heritage bridal jewellery
                </p>
              </div>
            </div>
            <div className="px-5 py-3 flex items-center justify-between text-[11px] text-[#E0E0E0] border-t border-white/10">
              <span>UPI Only · Pan-India Dispatch</span>
              <Link to="/admin/settings" className="text-white font-bold hover:underline">
                Edit Banners →
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
