import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Check, Loader2, Search } from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { useToast } from '../../context/ToastContext';
import {
  adminListProducts,
  adminUpdateStock,
  type AdminProductRow,
} from '../../lib/adminApi';
import { StorageImage } from '../../components/ui/StorageImage';

export function AdminInventoryPage() {
  const { token } = useAdminAuth();
  const { showToast } = useToast();

  const [products, setProducts] = useState<AdminProductRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [onlyLowStock, setOnlyLowStock] = useState(false);

  const [drafts, setDrafts] = useState<Record<string, { stock: string; alert: string }>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  const loadProducts = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const list = await adminListProducts(token, { search });
      setProducts(list);
      const map: Record<string, { stock: string; alert: string }> = {};
      for (const p of list) {
        map[p.id] = { stock: String(p.stock), alert: String(p.low_stock_alert) };
      }
      setDrafts(map);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Failed to load inventory',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setLoading(false);
    }
  }, [token, search, showToast]);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  const handleSaveRow = async (prod: AdminProductRow) => {
    if (!token) return;
    const draft = drafts[prod.id];
    if (!draft) return;

    const nextStock = Math.max(0, Math.floor(Number(draft.stock)));
    const nextAlert = Math.max(0, Math.floor(Number(draft.alert)));
    if (!Number.isFinite(nextStock) || !Number.isFinite(nextAlert)) return;

    setSavingId(prod.id);
    try {
      await adminUpdateStock(token, prod.id, nextStock, nextAlert);
      setProducts((prev) =>
        prev.map((p) =>
          p.id === prod.id ? { ...p, stock: nextStock, low_stock_alert: nextAlert } : p,
        ),
      );
      showToast({
        type: 'success',
        title: 'Stock updated',
        description: `${prod.name}: ${nextStock} units (alert at ≤ ${nextAlert})`,
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Update failed',
        description: err instanceof Error ? err.message : 'Could not update stock.',
      });
    } finally {
      setSavingId(null);
    }
  };

  const displayed = onlyLowStock
    ? products.filter((p) => p.stock <= p.low_stock_alert)
    : products;

  const lowCount = products.filter((p) => p.stock <= p.low_stock_alert).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-medium text-espresso">
            Inventory Management
          </h1>
          <p className="text-xs sm:text-sm text-muted">
            Inline stock adjustments and low-stock alert thresholds across all SKUs.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setOnlyLowStock((prev) => !prev)}
          className={`px-4 py-2 rounded-[4px] text-xs font-bold border inline-flex items-center gap-1.5 transition-colors ${
            onlyLowStock
              ? 'bg-error text-white border-error'
              : 'bg-card text-espresso border-border hover:border-gold'
          }`}
        >
          <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Low Stock Only ({lowCount})</span>
        </button>
      </div>

      {/* Search */}
      <div className="bg-card border border-border rounded-[6px] p-4 shadow-[var(--shadow-card)]">
        <div className="relative max-w-md">
          <Search
            className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by product name or SKU…"
            aria-label="Filter inventory"
            className="w-full h-10 pl-10 pr-4 bg-cream/70 border border-border rounded-[4px] text-xs sm:text-sm text-espresso focus:border-gold"
          />
        </div>
      </div>

      {/* Inventory Table */}
      <div className="bg-card border border-border rounded-[6px] shadow-[var(--shadow-card)] overflow-hidden">
        {loading ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-12 bg-cream/80 rounded-[4px] animate-pulse" />
            ))}
          </div>
        ) : displayed.length === 0 ? (
          <div className="p-10 text-center text-sm text-muted">
            No matching inventory items.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-cream/80 border-b border-border text-[11px] uppercase tracking-wider text-muted">
                  <th className="py-3 px-4 font-bold">Product</th>
                  <th className="py-3 px-3 font-bold">SKU</th>
                  <th className="py-3 px-3 font-bold">Status</th>
                  <th className="py-3 px-3 font-bold w-32">Stock Qty</th>
                  <th className="py-3 px-3 font-bold w-32">Low Alert ≤</th>
                  <th className="py-3 px-4 font-bold text-right">Save</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {displayed.map((prod) => {
                  const mainImg = prod.images.find((i) => i.is_main) ?? prod.images[0];
                  const draft = drafts[prod.id] ?? {
                    stock: String(prod.stock),
                    alert: String(prod.low_stock_alert),
                  };
                  const dirty =
                    Number(draft.stock) !== prod.stock ||
                    Number(draft.alert) !== prod.low_stock_alert;
                  const isSaving = savingId === prod.id;

                  return (
                    <tr key={prod.id} className="hover:bg-cream/40">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-11 rounded-[4px] overflow-hidden bg-cream border border-border shrink-0">
                            <StorageImage
                              storagePath={mainImg?.thumb_path || mainImg?.storage_path || null}
                              alt={prod.name}
                              fallbackLabel="Item"
                              loading="lazy"
                            />
                          </div>
                          <span className="font-bold text-espresso">{prod.name}</span>
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px] text-muted">{prod.sku}</td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-[4px] font-bold ${
                            prod.stock === 0
                              ? 'bg-error/15 text-error'
                              : prod.stock <= prod.low_stock_alert
                                ? 'bg-beige text-gold-dark border border-gold/40'
                                : 'bg-success/12 text-success'
                          }`}
                        >
                          {prod.stock === 0
                            ? 'Out of Stock'
                            : prod.stock <= prod.low_stock_alert
                              ? 'Low Stock'
                              : 'Healthy'}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <input
                          type="number"
                          min={0}
                          aria-label={`Stock quantity for ${prod.name}`}
                          value={draft.stock}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [prod.id]: { ...draft, stock: e.target.value },
                            }))
                          }
                          className="w-24 h-9 px-2.5 bg-cream border border-border rounded-[4px] text-xs font-bold text-espresso tabular-nums focus:border-gold"
                        />
                      </td>
                      <td className="py-3 px-3">
                        <input
                          type="number"
                          min={0}
                          aria-label={`Low stock alert for ${prod.name}`}
                          value={draft.alert}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [prod.id]: { ...draft, alert: e.target.value },
                            }))
                          }
                          className="w-24 h-9 px-2.5 bg-cream border border-border rounded-[4px] text-xs text-espresso tabular-nums focus:border-gold"
                        />
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          disabled={!dirty || isSaving}
                          onClick={() => handleSaveRow(prod)}
                          className="px-3.5 py-1.5 rounded-[4px] bg-primary text-cream text-xs font-bold hover:bg-chocolate disabled:opacity-40 inline-flex items-center gap-1"
                        >
                          {isSaving ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Check className="w-3.5 h-3.5" />
                          )}
                          <span>Save</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
