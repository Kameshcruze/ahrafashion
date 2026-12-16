import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Ban,
  Edit3,
  Loader2,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { useToast } from '../../context/ToastContext';
import {
  adminDeleteShippingZone,
  adminGetAllSettings,
  adminListCategories,
  adminListShippingZones,
  adminUpdateSetting,
  adminUpsertCategory,
  adminUpsertShippingZone,
  type AdminCategoryRow,
} from '../../lib/adminApi';
import type { DbShippingZone } from '../../types/database';
import { formatINR } from '../../utils/cart';
import { normalizeDeliveryCharge } from '../../utils/checkout';
import { ConfirmDeleteModal } from '../../components/admin/ConfirmDeleteModal';

export function AdminShippingPage() {
  const { token } = useAdminAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<'categories' | 'zones' | 'rules' | 'cod'>('categories');
  const [categories, setCategories] = useState<AdminCategoryRow[]>([]);
  const [categoryCharges, setCategoryCharges] = useState<Record<string, string>>({});
  const [savingCategoryId, setSavingCategoryId] = useState<string | null>(null);
  const [zones, setZones] = useState<DbShippingZone[]>([]);
  const [loading, setLoading] = useState(true);

  // Zone form
  const [editingId, setEditingId] = useState<string | null>(null);
  const [zoneName, setZoneName] = useState('');
  const [zoneStatesText, setZoneStatesText] = useState('');
  const [zoneCharge, setZoneCharge] = useState('100');
  const [estMin, setEstMin] = useState('4');
  const [estMax, setEstMax] = useState('7');
  const [zoneActive, setZoneActive] = useState(true);
  const [savingZone, setSavingZone] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<DbShippingZone | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Delivery rules state
  const [freeDeliveryEnabled, setFreeDeliveryEnabled] = useState(false);
  const [freeDeliveryThreshold, setFreeDeliveryThreshold] = useState('1999');
  const [savingRules, setSavingRules] = useState(false);

  const loadData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [categoryList, zoneList, settings] = await Promise.all([
        adminListCategories(token),
        adminListShippingZones(token),
        adminGetAllSettings(token),
      ]);
      setCategories(categoryList);
      const draftCharges: Record<string, string> = {};
      for (const cat of categoryList) {
        draftCharges[cat.id] = String(normalizeDeliveryCharge(cat.delivery_charge));
      }
      setCategoryCharges(draftCharges);
      setZones(zoneList);
      setFreeDeliveryEnabled(Boolean(settings.free_delivery_enabled));
      setFreeDeliveryThreshold(String(settings.free_delivery_threshold ?? 1999));
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Failed to load shipping config',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setLoading(false);
    }
  }, [token, showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const resetZoneForm = () => {
    setEditingId(null);
    setZoneName('');
    setZoneStatesText('');
    setZoneCharge('100');
    setEstMin('4');
    setEstMax('7');
    setZoneActive(true);
  };

  const startEditZone = (z: DbShippingZone) => {
    setEditingId(z.id);
    setZoneName(z.name);
    setZoneStatesText(z.states.join(', '));
    setZoneCharge(String(z.charge));
    setEstMin(String(z.est_days_min));
    setEstMax(String(z.est_days_max));
    setZoneActive(z.is_active);
  };

  const handleSaveZone = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !zoneName.trim()) return;
    const statesArr = zoneStatesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (statesArr.length === 0) {
      showToast({
        type: 'error',
        title: 'States required',
        description: 'Enter at least one state name or * for Other Indian States.',
      });
      return;
    }

    setSavingZone(true);
    try {
      await adminUpsertShippingZone(token, {
        id: editingId,
        name: zoneName.trim(),
        states: statesArr,
        charge: Math.max(0, Number(zoneCharge) || 0),
        est_days_min: Math.max(1, Number(estMin) || 2),
        est_days_max: Math.max(1, Number(estMax) || 7),
        is_active: zoneActive,
      });
      showToast({
        type: 'success',
        title: editingId ? 'Shipping zone updated' : 'Shipping zone created',
        description: zoneName.trim(),
      });
      resetZoneForm();
      void loadData();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Could not save zone.',
      });
    } finally {
      setSavingZone(false);
    }
  };

  const confirmDeleteZone = async () => {
    if (!token || !deleteTarget) return;
    setDeleting(true);
    try {
      await adminDeleteShippingZone(token, deleteTarget.id);
      showToast({ type: 'success', title: 'Shipping zone deleted', description: deleteTarget.name });
      setDeleteTarget(null);
      if (editingId === deleteTarget.id) resetZoneForm();
      void loadData();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Delete failed',
        description: err instanceof Error ? err.message : 'Could not delete zone.',
      });
    } finally {
      setDeleting(false);
    }
  };

  const handleSaveRules = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSavingRules(true);
    try {
      await Promise.all([
        adminUpdateSetting(token, 'free_delivery_enabled', freeDeliveryEnabled),
        adminUpdateSetting(
          token,
          'free_delivery_threshold',
          Math.max(0, Number(freeDeliveryThreshold) || 0),
        ),
        adminUpdateSetting(token, 'cod_enabled', false),
      ]);
      showToast({
        type: 'success',
        title: 'Delivery rules saved',
        description: freeDeliveryEnabled
          ? `Free shipping unlocked above ${formatINR(Number(freeDeliveryThreshold) || 0)}`
          : 'Free-delivery threshold disabled (Tamil Nadu remains Free).',
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Unable to save rules.',
      });
    } finally {
      setSavingRules(false);
    }
  };

  const handleSaveCategoryCharge = async (cat: AdminCategoryRow) => {
    if (!token) return;
    const normalized = normalizeDeliveryCharge(categoryCharges[cat.id]);
    setSavingCategoryId(cat.id);
    try {
      await adminUpsertCategory(token, {
        id: cat.id,
        name: cat.name,
        slug: cat.slug,
        parent_id: cat.parent_id,
        media_id: cat.media_id,
        sort_order: cat.sort_order,
        delivery_charge: normalized,
        is_active: cat.is_active,
      });
      setCategories((prev) =>
        prev.map((row) =>
          row.id === cat.id ? { ...row, delivery_charge: normalized } : row,
        ),
      );
      setCategoryCharges((prev) => ({ ...prev, [cat.id]: String(normalized) }));
      showToast({
        type: 'success',
        title: 'Category delivery fee updated',
        description:
          normalized <= 0
            ? `${cat.name}: Free (₹0 / item)`
            : `${cat.name}: ${formatINR(normalized)} / item`,
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Unable to update delivery charge.',
      });
    } finally {
      setSavingCategoryId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl font-medium text-espresso">
          Delivery &amp; Shipping
        </h1>
        <p className="text-xs sm:text-sm text-muted">
          Set per-product delivery charges for each category (applied × quantity at checkout) and manage UPI payment settings.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border">
        {[
          { key: 'categories', label: 'Category Delivery Fees' },
          { key: 'zones', label: 'Shipping Zones' },
          { key: 'rules', label: 'Delivery Rules' },
          { key: 'cod', label: 'COD / UPI Settings' },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key as 'categories' | 'zones' | 'rules' | 'cod')}
            className={`px-4 py-2.5 text-xs font-bold uppercase tracking-[0.08em] border-b-2 transition-colors ${
              tab === t.key
                ? 'border-gold-dark text-espresso'
                : 'border-transparent text-muted hover:text-espresso'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'categories' && (
        <div className="bg-card border border-border rounded-[6px] shadow-[var(--shadow-card)] overflow-hidden">
          <div className="p-5 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-xl font-semibold text-espresso">
                Per-Category Delivery Charges
              </h2>
              <p className="text-xs text-muted mt-0.5">
                Checkout delivery charges are calculated as Category Fee × Item Quantity (for example, ₹10 × 10 necklaces = ₹100).
              </p>
            </div>
            <Link
              to="/admin/categories"
              className="px-4 py-2 border border-gold text-espresso rounded-[4px] text-xs font-bold hover:bg-beige transition-colors whitespace-nowrap w-fit"
            >
              Manage / Add Categories
            </Link>
          </div>

          {loading ? (
            <div className="p-8 space-y-3">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-12 bg-cream/80 rounded-[4px] animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-beige border-b border-border text-[11px] uppercase tracking-wider text-muted">
                    <th className="py-3 px-4 font-bold">Category</th>
                    <th className="py-3 px-3 font-bold">Level</th>
                    <th className="py-3 px-3 font-bold">Delivery Charge per Item (₹)</th>
                    <th className="py-3 px-4 font-bold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {categories.map((cat) => {
                    const parent = categories.find((p) => p.id === cat.parent_id);
                    const draftVal = categoryCharges[cat.id] ?? String(normalizeDeliveryCharge(cat.delivery_charge));
                    const isSaving = savingCategoryId === cat.id;
                    return (
                      <tr key={cat.id} className="hover:bg-surface-soft">
                        <td className="py-3 px-4 font-bold text-espresso">{cat.name}</td>
                        <td className="py-3 px-3 text-muted">
                          {parent ? `Subcategory of ${parent.name}` : 'Top Level'}
                        </td>
                        <td className="py-3 px-3">
                          <div className="inline-flex items-center gap-2">
                            <span className="text-muted font-bold">₹</span>
                            <input
                              type="number"
                              min={0}
                              step="1"
                              aria-label={`Delivery charge per item for ${cat.name}`}
                              value={draftVal}
                              onChange={(e) =>
                                setCategoryCharges((prev) => ({
                                  ...prev,
                                  [cat.id]: e.target.value,
                                }))
                              }
                              className="w-28 h-9 px-2.5 bg-cream/70 border border-border rounded-[4px] text-sm tabular-nums text-espresso focus:border-gold"
                            />
                            <span className="text-[11px] text-muted">/ item</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={() => handleSaveCategoryCharge(cat)}
                            className="px-3.5 h-9 bg-primary text-cream rounded-[4px] text-xs font-bold hover:bg-chocolate disabled:opacity-60 inline-flex items-center gap-1.5"
                          >
                            {isSaving ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Save className="w-3.5 h-3.5" />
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
      )}

      {tab === 'zones' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleSaveZone}
            className="bg-card border border-border rounded-[6px] p-5 shadow-[var(--shadow-card)] space-y-4 h-fit"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-xl font-semibold text-espresso">
                {editingId ? 'Edit Shipping Zone' : 'Add Shipping Zone'}
              </h2>
              {editingId && (
                <button
                  type="button"
                  onClick={resetZoneForm}
                  className="text-xs font-bold text-muted hover:text-espresso inline-flex items-center gap-1"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Cancel</span>
                </button>
              )}
            </div>

            <div>
              <label htmlFor="zone-name" className="block text-xs font-bold text-espresso mb-1">
                Zone Name *
              </label>
              <input
                id="zone-name"
                type="text"
                required
                value={zoneName}
                onChange={(e) => setZoneName(e.target.value)}
                placeholder="e.g. Tamil Nadu or Other Indian States"
                className="w-full h-10 px-3 bg-cream/70 border border-border rounded-[4px] text-sm text-espresso focus:border-gold"
              />
            </div>

            <div>
              <label htmlFor="zone-states" className="block text-xs font-bold text-espresso mb-1">
                States (comma-separated, or * for all other states) *
              </label>
              <input
                id="zone-states"
                type="text"
                required
                value={zoneStatesText}
                onChange={(e) => setZoneStatesText(e.target.value)}
                placeholder="Tamil Nadu, Puducherry  (or *)"
                className="w-full h-10 px-3 bg-cream/70 border border-border rounded-[4px] text-xs text-espresso focus:border-gold"
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label htmlFor="zone-charge" className="block text-xs font-bold text-espresso mb-1">
                  Charge (₹)
                </label>
                <input
                  id="zone-charge"
                  type="number"
                  min={0}
                  value={zoneCharge}
                  onChange={(e) => setZoneCharge(e.target.value)}
                  className="w-full h-10 px-2.5 bg-cream/70 border border-border rounded-[4px] text-sm tabular-nums text-espresso focus:border-gold"
                />
              </div>
              <div>
                <label htmlFor="zone-min" className="block text-xs font-bold text-espresso mb-1">
                  Min Days
                </label>
                <input
                  id="zone-min"
                  type="number"
                  min={1}
                  value={estMin}
                  onChange={(e) => setEstMin(e.target.value)}
                  className="w-full h-10 px-2.5 bg-cream/70 border border-border rounded-[4px] text-sm tabular-nums text-espresso focus:border-gold"
                />
              </div>
              <div>
                <label htmlFor="zone-max" className="block text-xs font-bold text-espresso mb-1">
                  Max Days
                </label>
                <input
                  id="zone-max"
                  type="number"
                  min={1}
                  value={estMax}
                  onChange={(e) => setEstMax(e.target.value)}
                  className="w-full h-10 px-2.5 bg-cream/70 border border-border rounded-[4px] text-sm tabular-nums text-espresso focus:border-gold"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs font-bold text-espresso cursor-pointer">
              <input
                type="checkbox"
                checked={zoneActive}
                onChange={(e) => setZoneActive(e.target.checked)}
                className="w-4 h-4 accent-primary"
              />
              <span>Zone active at checkout</span>
            </label>

            <button
              type="submit"
              disabled={savingZone}
              className="w-full h-10 bg-primary text-cream rounded-[4px] text-xs font-bold uppercase tracking-[0.1em] hover:bg-chocolate disabled:opacity-60 inline-flex items-center justify-center gap-1.5"
            >
              {savingZone ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : editingId ? (
                <Save className="w-4 h-4" />
              ) : (
                <Plus className="w-4 h-4" />
              )}
              <span>{editingId ? 'Save Zone' : 'Add Zone'}</span>
            </button>
          </form>

          <div className="lg:col-span-2 bg-card border border-border rounded-[6px] shadow-[var(--shadow-card)] overflow-hidden">
            {loading ? (
              <div className="p-8 space-y-3">
                {[1, 2].map((n) => (
                  <div key={n} className="h-14 bg-cream/80 rounded-[4px] animate-pulse" />
                ))}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-beige border-b border-border text-[11px] uppercase tracking-wider text-muted">
                      <th className="py-3 px-4 font-bold">Zone Name</th>
                      <th className="py-3 px-3 font-bold">States</th>
                      <th className="py-3 px-3 font-bold">Charge</th>
                      <th className="py-3 px-3 font-bold">Est. Delivery</th>
                      <th className="py-3 px-4 font-bold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {zones.map((z) => (
                      <tr key={z.id} className="hover:bg-surface-soft">
                        <td className="py-3.5 px-4 font-bold text-espresso">{z.name}</td>
                        <td className="py-3.5 px-3 text-muted">
                          {z.states.includes('*') ? 'All Other Indian States (*)' : z.states.join(', ')}
                        </td>
                        <td className="py-3.5 px-3 font-bold tabular-nums">
                          {z.charge === 0 ? (
                            <span className="text-success">FREE (₹0)</span>
                          ) : (
                            <span className="text-price">{formatINR(z.charge)}</span>
                          )}
                        </td>
                        <td className="py-3.5 px-3 text-muted">
                          {z.est_days_min}–{z.est_days_max} business days
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => startEditZone(z)}
                              aria-label={`Edit ${z.name}`}
                              className="p-1.5 rounded-[4px] border border-border bg-cream text-espresso hover:border-gold"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(z)}
                              aria-label={`Delete ${z.name}`}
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
      )}

      {tab === 'rules' && (
        <form
          onSubmit={handleSaveRules}
          className="max-w-xl bg-card border border-border rounded-[6px] p-6 shadow-[var(--shadow-card)] space-y-5"
        >
          <div className="flex items-center gap-2.5">
            <Truck className="w-5 h-5 text-gold-dark" aria-hidden="true" />
            <h2 className="font-serif text-xl font-semibold text-espresso">
              Free-Delivery Threshold Rule
            </h2>
          </div>
          <p className="text-xs text-muted leading-relaxed">
            Tamil Nadu always receives Free Delivery via its shipping zone. Enable the rule below if
            you also want to grant Free Delivery to other Indian states when the order subtotal
            reaches a minimum ₹ amount.
          </p>

          <label className="flex items-center justify-between gap-4 p-4 rounded-[6px] bg-cream/70 border border-border cursor-pointer">
            <div>
              <p className="text-xs font-bold text-espresso">Enable Pan-India Free Delivery Threshold</p>
              <p className="text-[11px] text-muted mt-0.5">
                Waives extra state shipping charges above the threshold below.
              </p>
            </div>
            <input
              type="checkbox"
              checked={freeDeliveryEnabled}
              onChange={(e) => setFreeDeliveryEnabled(e.target.checked)}
              className="w-4 h-4 accent-primary"
            />
          </label>

          <div>
            <label
              htmlFor="free-delivery-threshold"
              className="block text-xs font-bold text-espresso mb-1"
            >
              Minimum Order Amount for Free Delivery (₹)
            </label>
            <input
              id="free-delivery-threshold"
              type="number"
              min={0}
              disabled={!freeDeliveryEnabled}
              value={freeDeliveryThreshold}
              onChange={(e) => setFreeDeliveryThreshold(e.target.value)}
              className="w-full h-10 px-3 bg-cream/70 border border-border rounded-[4px] text-sm tabular-nums text-espresso disabled:opacity-50 focus:border-gold"
            />
          </div>

          <button
            type="submit"
            disabled={savingRules}
            className="px-5 py-2.5 bg-primary text-cream rounded-[4px] text-xs font-bold uppercase tracking-[0.1em] hover:bg-chocolate disabled:opacity-60 inline-flex items-center gap-1.5"
          >
            {savingRules ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>Save Delivery Rules</span>
          </button>
        </form>
      )}

      {tab === 'cod' && (
        <div className="max-w-xl bg-card border border-border rounded-[6px] p-6 shadow-[var(--shadow-card)] space-y-4">
          <div className="p-4 rounded-[6px] bg-beige border border-border-strong flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-success shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-sm font-bold text-espresso">UPI Payments: Enabled (Active)</p>
              <p className="text-xs text-muted mt-1">
                All storefront orders use the WhatsApp + UPI confirmation workflow.
              </p>
            </div>
          </div>

          <div className="p-4 rounded-[6px] bg-error-bg border border-error/25 flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <Ban className="w-5 h-5 text-error shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-sm font-bold text-espresso">
                  Cash on Delivery (COD): Permanently Disabled
                </p>
                <p className="text-xs text-muted mt-1">
                  Per AHRA Fashion store policy, Cash on Delivery is permanently disabled and
                  cannot be enabled. All orders use UPI only.
                </p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={false}
              disabled
              aria-label="Cash on Delivery permanently disabled"
              className="w-4 h-4 mt-1 opacity-50 cursor-not-allowed"
            />
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        title="Delete Shipping Zone"
        description={`Delete shipping zone "${deleteTarget?.name ?? ''}"?`}
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDeleteZone}
      />
    </div>
  );
}
