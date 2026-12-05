import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Edit3, Loader2, Plus, Save, Tag, Trash2, X } from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { useToast } from '../../context/ToastContext';
import {
  adminDeleteCoupon,
  adminListCoupons,
  adminUpsertCoupon,
} from '../../lib/adminApi';
import type { DbCoupon, DiscountType } from '../../types/database';
import { formatINR } from '../../utils/cart';
import { ConfirmDeleteModal } from '../../components/admin/ConfirmDeleteModal';

export function AdminDiscountsPage() {
  const { token } = useAdminAuth();
  const { showToast } = useToast();

  const [coupons, setCoupons] = useState<DbCoupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [type, setType] = useState<DiscountType>('percent');
  const [value, setValue] = useState('10');
  const [minOrder, setMinOrder] = useState('999');
  const [expiresAt, setExpiresAt] = useState('');
  const [isActive, setIsActive] = useState(true);

  const [deleteTarget, setDeleteTarget] = useState<DbCoupon | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadCoupons = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const list = await adminListCoupons(token);
      setCoupons(list);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Failed to load coupons',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setLoading(false);
    }
  }, [token, showToast]);

  useEffect(() => {
    void loadCoupons();
  }, [loadCoupons]);

  const resetForm = () => {
    setEditingId(null);
    setCode('');
    setType('percent');
    setValue('10');
    setMinOrder('999');
    setExpiresAt('');
    setIsActive(true);
  };

  const startEdit = (c: DbCoupon) => {
    setEditingId(c.id);
    setCode(c.code);
    setType(c.type);
    setValue(String(c.value));
    setMinOrder(String(c.min_order));
    setExpiresAt(c.expires_at ? c.expires_at.slice(0, 10) : '');
    setIsActive(c.is_active);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !code.trim()) return;
    setSaving(true);
    try {
      await adminUpsertCoupon(token, {
        id: editingId,
        code: code.trim().toUpperCase(),
        type,
        value: Math.max(1, Number(value) || 0),
        min_order: Math.max(0, Number(minOrder) || 0),
        expires_at: expiresAt ? new Date(`${expiresAt}T23:59:59Z`).toISOString() : null,
        is_active: isActive,
      });
      showToast({
        type: 'success',
        title: editingId ? 'Coupon updated' : 'Coupon created',
        description: code.trim().toUpperCase(),
      });
      resetForm();
      void loadCoupons();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Could not save coupon.',
      });
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!token || !deleteTarget) return;
    setDeleting(true);
    try {
      await adminDeleteCoupon(token, deleteTarget.id);
      showToast({ type: 'success', title: 'Coupon deleted', description: deleteTarget.code });
      setDeleteTarget(null);
      if (editingId === deleteTarget.id) resetForm();
      void loadCoupons();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Delete failed',
        description: err instanceof Error ? err.message : 'Unable to delete coupon.',
      });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl font-medium text-espresso">
          Discounts &amp; Offers
        </h1>
        <p className="text-xs sm:text-sm text-muted">
          Create percentage or flat ₹ promo codes for customers to use during cart and checkout.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Coupon Form */}
        <form
          onSubmit={handleSubmit}
          className="bg-card border border-border rounded-[6px] p-5 shadow-[var(--shadow-card)] space-y-4 h-fit"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-semibold text-espresso">
              {editingId ? 'Edit Coupon' : 'Create Coupon'}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-bold text-muted hover:text-espresso inline-flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" />
                <span>Cancel</span>
              </button>
            )}
          </div>

          <div>
            <label htmlFor="cpn-code" className="block text-xs font-bold text-espresso mb-1">
              Coupon Code *
            </label>
            <input
              id="cpn-code"
              type="text"
              required
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="e.g. DIWALI15"
              className="w-full h-10 px-3 bg-cream/70 border border-border rounded-[4px] text-sm font-mono uppercase text-espresso focus:border-gold"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="cpn-type" className="block text-xs font-bold text-espresso mb-1">
                Discount Type
              </label>
              <select
                id="cpn-type"
                value={type}
                onChange={(e) => setType(e.target.value as DiscountType)}
                className="w-full h-10 px-2.5 bg-cream/70 border border-border rounded-[4px] text-xs font-bold text-espresso focus:border-gold"
              >
                <option value="percent">Percentage (%)</option>
                <option value="flat">Flat Amount (₹)</option>
              </select>
            </div>

            <div>
              <label htmlFor="cpn-value" className="block text-xs font-bold text-espresso mb-1">
                Value ({type === 'percent' ? '%' : '₹'}) *
              </label>
              <input
                id="cpn-value"
                type="number"
                min={1}
                required
                value={value}
                onChange={(e) => setValue(e.target.value)}
                className="w-full h-10 px-3 bg-cream/70 border border-border rounded-[4px] text-sm tabular-nums text-espresso focus:border-gold"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="cpn-min" className="block text-xs font-bold text-espresso mb-1">
                Min Order (₹)
              </label>
              <input
                id="cpn-min"
                type="number"
                min={0}
                value={minOrder}
                onChange={(e) => setMinOrder(e.target.value)}
                className="w-full h-10 px-3 bg-cream/70 border border-border rounded-[4px] text-sm tabular-nums text-espresso focus:border-gold"
              />
            </div>

            <div>
              <label htmlFor="cpn-exp" className="block text-xs font-bold text-espresso mb-1">
                Expiry Date
              </label>
              <input
                id="cpn-exp"
                type="date"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className="w-full h-10 px-2.5 bg-cream/70 border border-border rounded-[4px] text-xs text-espresso focus:border-gold"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-bold text-espresso cursor-pointer">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="w-4 h-4 accent-primary"
            />
            <span>Active for customers</span>
          </label>

          <button
            type="submit"
            disabled={saving}
            className="w-full h-10 bg-primary text-cream rounded-[4px] text-xs font-bold uppercase tracking-[0.1em] hover:bg-chocolate disabled:opacity-60 inline-flex items-center justify-center gap-1.5"
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : editingId ? (
              <Save className="w-4 h-4" />
            ) : (
              <Plus className="w-4 h-4" />
            )}
            <span>{editingId ? 'Save Coupon' : 'Create Coupon'}</span>
          </button>
        </form>

        {/* Coupons List */}
        <div className="lg:col-span-2 bg-card border border-border rounded-[6px] shadow-[var(--shadow-card)] overflow-hidden">
          {loading ? (
            <div className="p-8 space-y-3">
              {[1, 2].map((n) => (
                <div key={n} className="h-14 bg-cream/80 rounded-[4px] animate-pulse" />
              ))}
            </div>
          ) : coupons.length === 0 ? (
            <div className="p-10 text-center text-sm text-muted">No coupons created yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-beige border-b border-border text-[11px] uppercase tracking-wider text-muted">
                    <th className="py-3 px-4 font-bold">Code</th>
                    <th className="py-3 px-3 font-bold">Offer</th>
                    <th className="py-3 px-3 font-bold">Min Order</th>
                    <th className="py-3 px-3 font-bold">Usage</th>
                    <th className="py-3 px-3 font-bold">Status</th>
                    <th className="py-3 px-4 font-bold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {coupons.map((c) => (
                    <tr key={c.id} className="hover:bg-surface-soft">
                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center gap-1.5 font-mono font-bold text-espresso bg-beige border border-border-strong px-2 py-0.5 rounded-[4px]">
                          <Tag className="w-3 h-3 text-gold-dark" aria-hidden="true" />
                          {c.code}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 font-bold text-espresso">
                        {c.type === 'percent' ? (
                          `${c.value}% OFF`
                        ) : (
                          <span className="text-price">{formatINR(c.value)} OFF</span>
                        )}
                      </td>
                      <td className="py-3.5 px-3 text-muted tabular-nums">
                        {c.min_order > 0 ? (
                          <span className="font-bold text-price">{formatINR(c.min_order)}</span>
                        ) : (
                          'None'
                        )}
                      </td>
                      <td className="py-3.5 px-3 text-muted tabular-nums">{c.usage_count} uses</td>
                      <td className="py-3.5 px-3">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-[4px] font-bold ${
                            c.is_active
                              ? 'bg-beige text-[#333333] border border-border-strong'
                              : 'bg-surface-soft text-muted border border-border'
                          }`}
                        >
                          {c.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => startEdit(c)}
                            aria-label={`Edit ${c.code}`}
                            className="p-1.5 rounded-[4px] border border-border bg-cream text-espresso hover:border-gold"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(c)}
                            aria-label={`Delete ${c.code}`}
                            className="p-1.5 rounded-[4px] border border-border bg-cream text-muted hover:text-error hover:border-error/50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        title="Delete Coupon"
        description={`Permanently delete coupon code "${deleteTarget?.code ?? ''}"?`}
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
