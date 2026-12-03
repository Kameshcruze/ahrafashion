import { useEffect, useMemo, useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { useToast } from '../../context/ToastContext';
import { adminFetchReports } from '../../lib/adminApi';
import type { AdminReportsResult } from '../../types/database';
import { formatINR } from '../../utils/cart';
import { buildSafeCsv } from '../../utils/adminHelpers';
import { SalesOverviewChart, TopCategoriesDonutChart } from '../../components/admin/AdminCharts';

const REPORT_PERIODS = [
  { label: 'Last 7 Days', days: 7 },
  { label: 'Last 30 Days', days: 30 },
  { label: 'Last 90 Days', days: 90 },
  { label: 'Last 12 Months', days: 365 },
];

export function AdminReportsPage() {
  const { token } = useAdminAuth();
  const { showToast } = useToast();

  const [days, setDays] = useState(30);
  const [reports, setReports] = useState<AdminReportsResult | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) return;
    let active = true;
    setLoading(true);

    adminFetchReports(token, days)
      .then((res) => {
        if (active) setReports(res);
      })
      .catch((err) => {
        if (active) {
          showToast({
            type: 'error',
            title: 'Failed to load reports',
            description: err instanceof Error ? err.message : 'Please try again.',
          });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token, days, showToast]);

  const chartData = useMemo(() => {
    if (!reports) return [];
    if (days >= 180 && reports.sales_by_month.length > 0) {
      return reports.sales_by_month.map((m) => ({
        label: m.month,
        revenue: Number(m.revenue),
        orders: Number(m.orders),
      }));
    }
    return reports.sales_by_day.map((d) => ({
      label: d.date,
      revenue: Number(d.revenue),
      orders: Number(d.orders),
    }));
  }, [reports, days]);

  const handleExportCsv = () => {
    if (!reports) return;
    const headers = ['Section', 'Label', 'SKU', 'Orders / Units', 'Revenue (INR)'];
    const rows: Array<Array<string | number>> = [];

    for (const d of reports.sales_by_day) {
      rows.push(['Sales by Day', d.date, '', d.orders, d.revenue]);
    }
    for (const m of reports.sales_by_month) {
      rows.push(['Sales by Month', m.month, '', m.orders, m.revenue]);
    }
    for (const c of reports.sales_by_category) {
      rows.push(['Category', c.category, '', c.units, c.revenue]);
    }
    for (const p of reports.top_products) {
      rows.push(['Top Product', p.name, p.sku, p.units_sold, p.revenue]);
    }

    const csv = buildSafeCsv(headers, rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ahra-fashion-report-${days}d.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showToast({
      type: 'success',
      title: 'CSV Report Exported',
      description: `Downloaded ahra-fashion-report-${days}d.csv`,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-medium text-espresso">
            Sales &amp; Performance Reports
          </h1>
          <p className="text-xs sm:text-sm text-muted">
            Verified UPI revenue by day, month, category, and top-performing products.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <select
            aria-label="Select reporting period"
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="h-10 px-3.5 bg-card border border-border rounded-[4px] text-xs font-bold text-espresso focus:border-gold"
          >
            {REPORT_PERIODS.map((p) => (
              <option key={p.days} value={p.days}>
                {p.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={!reports || loading}
            onClick={handleExportCsv}
            className="h-10 px-4 bg-primary text-cream rounded-[4px] text-xs font-bold uppercase tracking-[0.1em] hover:bg-chocolate disabled:opacity-50 inline-flex items-center gap-1.5"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="p-12 flex items-center justify-center">
          <Loader2 className="w-6 h-6 text-gold-dark animate-spin" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <section className="lg:col-span-2 bg-card border border-border rounded-[6px] p-5 sm:p-6 shadow-[var(--shadow-card)]">
              <h2 className="font-serif text-xl font-semibold text-espresso mb-4">
                Revenue Trend ({REPORT_PERIODS.find((p) => p.days === days)?.label})
              </h2>
              <SalesOverviewChart data={chartData} />
            </section>

            <section className="bg-card border border-border rounded-[6px] p-5 sm:p-6 shadow-[var(--shadow-card)]">
              <h2 className="font-serif text-xl font-semibold text-espresso mb-4">
                Revenue by Category
              </h2>
              <TopCategoriesDonutChart
                data={(reports?.sales_by_category ?? []).map((c) => ({
                  category: c.category,
                  revenue: Number(c.revenue),
                }))}
              />
            </section>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Top Products */}
            <section className="bg-card border border-border rounded-[6px] shadow-[var(--shadow-card)] overflow-hidden">
              <div className="px-5 py-4 border-b border-border">
                <h2 className="font-serif text-xl font-semibold text-espresso">Top Products</h2>
              </div>
              {!reports?.top_products?.length ? (
                <div className="p-8 text-center text-xs text-muted">No paid product sales yet.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-cream/80 border-b border-border text-[11px] uppercase tracking-wider text-muted">
                        <th className="py-3 px-4 font-bold">Product</th>
                        <th className="py-3 px-3 font-bold">SKU</th>
                        <th className="py-3 px-3 font-bold">Units</th>
                        <th className="py-3 px-4 font-bold text-right">Revenue</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {reports.top_products.map((p) => (
                        <tr key={p.sku} className="hover:bg-cream/40">
                          <td className="py-3 px-4 font-bold text-espresso">{p.name}</td>
                          <td className="py-3 px-3 font-mono text-[11px] text-muted">{p.sku}</td>
                          <td className="py-3 px-3 tabular-nums text-muted">{p.units_sold}</td>
                          <td className="py-3 px-4 font-bold text-espresso text-right tabular-nums">
                            {formatINR(p.revenue)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Monthly Breakdown */}
            <section className="bg-card border border-border rounded-[6px] shadow-[var(--shadow-card)] overflow-hidden">
              <div className="px-5 py-4 border-b border-border">
                <h2 className="font-serif text-xl font-semibold text-espresso">Monthly Summary</h2>
              </div>
              {!reports?.sales_by_month?.length ? (
                <div className="p-8 text-center text-xs text-muted">No monthly sales recorded yet.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-cream/80 border-b border-border text-[11px] uppercase tracking-wider text-muted">
                        <th className="py-3 px-4 font-bold">Month</th>
                        <th className="py-3 px-3 font-bold">Paid Orders</th>
                        <th className="py-3 px-4 font-bold text-right">Revenue</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {reports.sales_by_month.map((m) => (
                        <tr key={m.month} className="hover:bg-cream/40">
                          <td className="py-3 px-4 font-bold text-espresso">{m.month}</td>
                          <td className="py-3 px-3 tabular-nums text-muted">{m.orders}</td>
                          <td className="py-3 px-4 font-bold text-espresso text-right tabular-nums">
                            {formatINR(m.revenue)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
