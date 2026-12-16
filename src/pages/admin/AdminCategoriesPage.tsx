import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Edit3, Loader2, Plus, Save, Trash2, X } from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { useToast } from '../../context/ToastContext';
import {
  adminDeleteCategory,
  adminListCategories,
  adminListProducts,
  adminUpsertCategory,
  adminUpsertProduct,
  type AdminCategoryRow,
  type AdminProductRow,
} from '../../lib/adminApi';
import { resolveProductHasSizes, slugifyText } from '../../utils/adminHelpers';
import { formatINR } from '../../utils/cart';
import { normalizeDeliveryCharge } from '../../utils/checkout';
import { ImageUploader, type UploadedImageItem } from '../../components/admin/ImageUploader';
import { StorageImage } from '../../components/ui/StorageImage';
import { ConfirmDeleteModal } from '../../components/admin/ConfirmDeleteModal';

export function AdminCategoriesPage() {
  const { token } = useAdminAuth();
  const { showToast } = useToast();

  const [categories, setCategories] = useState<AdminCategoryRow[]>([]);
  const [products, setProducts] = useState<AdminProductRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [parentId, setParentId] = useState('');
  const [sortOrder, setSortOrder] = useState('1');
  const [deliveryCharge, setDeliveryCharge] = useState('0');
  const [isActive, setIsActive] = useState(true);
  const [imageItems, setImageItems] = useState<UploadedImageItem[]>([]);

  const [deleteTarget, setDeleteTarget] = useState<AdminCategoryRow | null>(null);
  const [reassignCategoryId, setReassignCategoryId] = useState('');
  const [deleting, setDeleting] = useState(false);

  const loadCategories = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [list, prodList] = await Promise.all([
        adminListCategories(token),
        adminListProducts(token).catch(() => [] as AdminProductRow[]),
      ]);
      setCategories(list);
      setProducts(prodList);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Failed to load categories',
        description: err instanceof Error ? err.message : 'Please retry.',
      });
    } finally {
      setLoading(false);
    }
  }, [token, showToast]);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  const linkedProducts = useMemo(() => {
    if (!deleteTarget) return [];
    return products.filter((p) => p.category_id === deleteTarget.id);
  }, [deleteTarget, products]);

  const reassignmentTargets = useMemo(() => {
    if (!deleteTarget) return [];
    const otherTopLevel = categories.filter((c) => !c.parent_id && c.id !== deleteTarget.id);
    if (otherTopLevel.length > 0) return otherTopLevel;
    return categories.filter((c) => c.id !== deleteTarget.id);
  }, [categories, deleteTarget]);

  const openDeleteModal = (cat: AdminCategoryRow) => {
    setDeleteTarget(cat);
    const otherTopLevel = categories.filter((c) => !c.parent_id && c.id !== cat.id);
    const fallbackTargets = otherTopLevel.length > 0
      ? otherTopLevel
      : categories.filter((c) => c.id !== cat.id);
    setReassignCategoryId(fallbackTargets[0]?.id ?? '');
  };

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setSlug('');
    setParentId('');
    setSortOrder(String(categories.length + 1));
    setDeliveryCharge('0');
    setIsActive(true);
    setImageItems([]);
  };

  const startEdit = (cat: AdminCategoryRow) => {
    setEditingId(cat.id);
    setName(cat.name);
    setSlug(cat.slug);
    setParentId(cat.parent_id ?? '');
    setSortOrder(String(cat.sort_order));
    setDeliveryCharge(String(normalizeDeliveryCharge(cat.delivery_charge)));
    setIsActive(cat.is_active);
    setImageItems(
      cat.media_id && cat.storage_path
        ? [
            {
              media_id: cat.media_id,
              storage_path: cat.storage_path,
              thumb_path: cat.thumb_path,
              is_main: true,
              preview_url: cat.preview_url ?? null,
            },
          ]
        : [],
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !name.trim()) return;
    setSaving(true);
    try {
      await adminUpsertCategory(token, {
        id: editingId,
        name: name.trim(),
        slug: slugifyText(slug || name),
        parent_id: parentId || null,
        media_id: imageItems[0]?.media_id ?? null,
        sort_order: Number(sortOrder) || 0,
        delivery_charge: normalizeDeliveryCharge(deliveryCharge),
        is_active: isActive,
      });
      showToast({
        type: 'success',
        title: editingId ? 'Category updated' : 'Category added',
        description: name.trim(),
      });
      resetForm();
      void loadCategories();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Unable to save category.',
      });
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!token || !deleteTarget) return;
    setDeleting(true);
    try {
      // If products are still assigned to this category, reassign them first so the FK constraint allows deletion
      const latestProducts =
        linkedProducts.length > 0
          ? linkedProducts
          : (await adminListProducts(token, { categoryId: deleteTarget.id }).catch(() => [])).filter(
              (p) => p.category_id === deleteTarget.id,
            );

      if (latestProducts.length > 0) {
        const targetId = reassignCategoryId || reassignmentTargets[0]?.id || '';
        if (!targetId) {
          throw new Error(
            'This category still has assigned products. Create another category or delete those products first.',
          );
        }

        for (const prod of latestProducts) {
          const keepSub =
            prod.subcategory_id &&
            prod.subcategory_id !== deleteTarget.id &&
            categories.some((c) => c.id === prod.subcategory_id && c.parent_id === targetId);

          await adminUpsertProduct(token, {
            id: prod.id,
            name: prod.name,
            slug: prod.slug,
            sku: prod.sku,
            category_id: targetId,
            subcategory_id: keepSub ? prod.subcategory_id : null,
            description: prod.description ?? '',
            price: prod.price,
            discount_type: prod.discount_type ?? null,
            discount_value: prod.discount_value ?? null,
            sale_price: prod.sale_price ?? null,
            stock: prod.stock ?? 0,
            low_stock_alert: prod.low_stock_alert ?? 5,
            hasSizes: resolveProductHasSizes(prod),
            sizes: prod.sizes ?? [],
            colors: prod.colors ?? [],
            is_active: prod.is_active,
            is_featured: prod.is_featured,
            is_new_arrival: prod.is_new_arrival,
            is_best_seller: prod.is_best_seller,
          });
        }
      }

      await adminDeleteCategory(token, deleteTarget.id);
      const reassignedCat = categories.find((c) => c.id === (reassignCategoryId || reassignmentTargets[0]?.id));
      showToast({
        type: 'success',
        title: 'Category deleted',
        description:
          latestProducts.length > 0 && reassignedCat
            ? `"${deleteTarget.name}" deleted and ${latestProducts.length} ${latestProducts.length === 1 ? 'product' : 'products'} moved to ${reassignedCat.name}.`
            : deleteTarget.name,
      });
      setDeleteTarget(null);
      if (editingId === deleteTarget.id) resetForm();
      void loadCategories();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Cannot delete category',
        description: err instanceof Error ? err.message : 'Remove or reassign linked products first.',
      });
    } finally {
      setDeleting(false);
    }
  };

  const topLevel = categories.filter((c) => !c.parent_id);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl font-medium text-espresso">Categories</h1>
        <p className="text-xs sm:text-sm text-muted">
          Manage top-level jewellery collections and their subcategories.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Form Card */}
        <form
          onSubmit={handleSubmit}
          className="bg-card border border-border rounded-[6px] p-5 shadow-[var(--shadow-card)] space-y-4 h-fit"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-semibold text-espresso">
              {editingId ? 'Edit Category' : 'Add Category'}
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
            <label htmlFor="cat-name" className="block text-xs font-bold text-espresso mb-1">
              Category Name *
            </label>
            <input
              id="cat-name"
              type="text"
              required
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (!editingId) setSlug(slugifyText(e.target.value));
              }}
              placeholder="e.g. Temple Necklaces"
              className="w-full h-10 px-3 bg-cream/70 border border-border rounded-[4px] text-sm text-espresso focus:border-gold"
            />
          </div>

          <div>
            <label htmlFor="cat-slug" className="block text-xs font-bold text-espresso mb-1">
              Slug
            </label>
            <input
              id="cat-slug"
              type="text"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="temple-necklaces"
              className="w-full h-10 px-3 bg-cream/70 border border-border rounded-[4px] text-xs font-mono text-espresso focus:border-gold"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="cat-parent" className="block text-xs font-bold text-espresso mb-1">
                Parent Category
              </label>
              <select
                id="cat-parent"
                value={parentId}
                onChange={(e) => setParentId(e.target.value)}
                className="w-full h-10 px-2.5 bg-cream/70 border border-border rounded-[4px] text-xs font-bold text-espresso focus:border-gold"
              >
                <option value="">None (Top Level)</option>
                {topLevel
                  .filter((c) => c.id !== editingId)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label htmlFor="cat-order" className="block text-xs font-bold text-espresso mb-1">
                Sort Order
              </label>
              <input
                id="cat-order"
                type="number"
                min={0}
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                className="w-full h-10 px-3 bg-cream/70 border border-border rounded-[4px] text-sm text-espresso tabular-nums focus:border-gold"
              />
            </div>
          </div>

          <div>
            <label htmlFor="cat-delivery-charge" className="block text-xs font-bold text-espresso mb-1">
              Delivery Charge per Product (₹)
            </label>
            <input
              id="cat-delivery-charge"
              type="number"
              min={0}
              step="1"
              value={deliveryCharge}
              onChange={(e) => setDeliveryCharge(e.target.value)}
              placeholder="0"
              className="w-full h-10 px-3 bg-cream/70 border border-border rounded-[4px] text-sm text-espresso tabular-nums focus:border-gold"
            />
            <p className="mt-1 text-[11px] text-muted">
              Extra delivery fee multiplied by item quantity at checkout (e.g. ₹10 × 10 = ₹100).
            </p>
          </div>

          <label className="flex items-center gap-2 text-xs font-bold text-espresso cursor-pointer">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="w-4 h-4 accent-primary"
            />
            <span>Active on storefront</span>
          </label>

          <ImageUploader
            folder="categories"
            multiple={false}
            value={imageItems}
            onChange={setImageItems}
            label="Category Tile Photo"
            helperText="Upload a collection photo (JPG or PNG, up to 10 MB)."
          />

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
            <span>{editingId ? 'Save Category' : 'Add Category'}</span>
          </button>
        </form>

        {/* Categories List */}
        <div className="lg:col-span-2 bg-card border border-border rounded-[6px] shadow-[var(--shadow-card)] overflow-hidden">
          {loading ? (
            <div className="p-8 space-y-3">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-12 bg-cream/80 rounded-[4px] animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-beige border-b border-border text-[11px] uppercase tracking-wider text-muted">
                    <th className="py-3 px-4 font-bold">Category</th>
                    <th className="py-3 px-3 font-bold">Parent</th>
                    <th className="py-3 px-3 font-bold">Delivery Fee</th>
                    <th className="py-3 px-3 font-bold">Order</th>
                    <th className="py-3 px-4 font-bold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {categories.map((cat) => {
                    const parent = categories.find((p) => p.id === cat.parent_id);
                    const fee = normalizeDeliveryCharge(cat.delivery_charge);
                    return (
                      <tr key={cat.id} className="hover:bg-surface-soft">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-[4px] overflow-hidden bg-cream border border-border shrink-0">
                              {cat.preview_url ? (
                                <img
                                  src={cat.preview_url}
                                  alt={cat.name}
                                  loading="lazy"
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <StorageImage
                                  storagePath={cat.storage_path}
                                  alt={cat.name}
                                  fallbackLabel={cat.name}
                                  loading="lazy"
                                />
                              )}
                            </div>
                            <div className="min-w-0">
                              <span className="font-bold text-espresso block">{cat.name}</span>
                              <span className="font-mono text-[11px] text-muted">{cat.slug}</span>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-muted">{parent ? parent.name : 'Top Level'}</td>
                        <td className="py-3 px-3 tabular-nums font-bold">
                          {fee <= 0 ? (
                            <span className="text-success">Free (₹0)</span>
                          ) : (
                            <span className="text-price">{formatINR(fee)} / item</span>
                          )}
                        </td>
                        <td className="py-3 px-3 tabular-nums text-muted">{cat.sort_order}</td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => startEdit(cat)}
                              aria-label={`Edit ${cat.name}`}
                              className="p-1.5 rounded-[4px] border border-border bg-cream text-espresso hover:border-gold"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openDeleteModal(cat)}
                              aria-label={`Delete ${cat.name}`}
                              className="p-1.5 rounded-[4px] border border-border bg-cream text-muted hover:text-error hover:border-error/50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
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

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        title="Delete Category"
        description={
          linkedProducts.length > 0
            ? reassignmentTargets.length > 0
              ? `"${deleteTarget?.name ?? ''}" currently has ${linkedProducts.length} assigned ${linkedProducts.length === 1 ? 'product' : 'products'}. Choose another category to move ${linkedProducts.length === 1 ? 'it' : 'them'} to before deleting.`
              : `"${deleteTarget?.name ?? ''}" currently has ${linkedProducts.length} assigned ${linkedProducts.length === 1 ? 'product' : 'products'} and is the only remaining category. Create another category or delete ${linkedProducts.length === 1 ? 'that product' : 'those products'} first.`
            : `Delete "${deleteTarget?.name ?? ''}"? This action cannot be undone.`
        }
        confirmLabel={
          linkedProducts.length > 0 && reassignmentTargets.length > 0 ? 'Move & Delete' : 'Delete'
        }
        confirmDisabled={linkedProducts.length > 0 && reassignmentTargets.length === 0}
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      >
        {linkedProducts.length > 0 && reassignmentTargets.length > 0 && (
          <div className="space-y-1.5 pt-1">
            <label
              htmlFor="reassign-category-select"
              className="block text-xs font-bold text-espresso"
            >
              Move assigned products to
            </label>
            <select
              id="reassign-category-select"
              value={reassignCategoryId}
              onChange={(e) => setReassignCategoryId(e.target.value)}
              disabled={deleting}
              className="w-full h-10 px-2.5 bg-cream/70 border border-border rounded-[4px] text-xs font-bold text-espresso focus:border-gold"
            >
              {reassignmentTargets.map((target) => (
                <option key={target.id} value={target.id}>
                  {target.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </ConfirmDeleteModal>
    </div>
  );
}
