import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Edit3, Loader2, Plus, Save, Trash2, X } from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { useToast } from '../../context/ToastContext';
import {
  adminDeleteCategory,
  adminListCategories,
  adminUpsertCategory,
  type AdminCategoryRow,
} from '../../lib/adminApi';
import { slugifyText } from '../../utils/adminHelpers';
import { ImageUploader, type UploadedImageItem } from '../../components/admin/ImageUploader';
import { StorageImage } from '../../components/ui/StorageImage';
import { ConfirmDeleteModal } from '../../components/admin/ConfirmDeleteModal';

export function AdminCategoriesPage() {
  const { token } = useAdminAuth();
  const { showToast } = useToast();

  const [categories, setCategories] = useState<AdminCategoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [parentId, setParentId] = useState('');
  const [sortOrder, setSortOrder] = useState('1');
  const [isActive, setIsActive] = useState(true);
  const [imageItems, setImageItems] = useState<UploadedImageItem[]>([]);

  const [deleteTarget, setDeleteTarget] = useState<AdminCategoryRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadCategories = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const list = await adminListCategories(token);
      setCategories(list);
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

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setSlug('');
    setParentId('');
    setSortOrder(String(categories.length + 1));
    setIsActive(true);
    setImageItems([]);
  };

  const startEdit = (cat: AdminCategoryRow) => {
    setEditingId(cat.id);
    setName(cat.name);
    setSlug(cat.slug);
    setParentId(cat.parent_id ?? '');
    setSortOrder(String(cat.sort_order));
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
      await adminDeleteCategory(token, deleteTarget.id);
      showToast({ type: 'success', title: 'Category deleted', description: deleteTarget.name });
      setDeleteTarget(null);
      if (editingId === deleteTarget.id) resetForm();
      void loadCategories();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Cannot delete category',
        description: err instanceof Error ? err.message : 'Remove linked products first.',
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
          Manage top-level collections (Dresses, Jewellery) and their subcategories with WebP imagery.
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
              placeholder="e.g. Silk Sarees"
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
              placeholder="silk-sarees"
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
            label="Category Tile Image"
            helperText="WebP converted automatically (max 10 MB)."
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
                  <tr className="bg-cream/80 border-b border-border text-[11px] uppercase tracking-wider text-muted">
                    <th className="py-3 px-4 font-bold">Category</th>
                    <th className="py-3 px-3 font-bold">Parent</th>
                    <th className="py-3 px-3 font-bold">Slug</th>
                    <th className="py-3 px-3 font-bold">Order</th>
                    <th className="py-3 px-4 font-bold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {categories.map((cat) => {
                    const parent = categories.find((p) => p.id === cat.parent_id);
                    return (
                      <tr key={cat.id} className="hover:bg-cream/40">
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
                            <span className="font-bold text-espresso">{cat.name}</span>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-muted">{parent ? parent.name : 'Top Level'}</td>
                        <td className="py-3 px-3 font-mono text-[11px] text-muted">{cat.slug}</td>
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
                              onClick={() => setDeleteTarget(cat)}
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
        description={`Delete "${deleteTarget?.name ?? ''}"? Categories with assigned products cannot be deleted until reassigned.`}
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
