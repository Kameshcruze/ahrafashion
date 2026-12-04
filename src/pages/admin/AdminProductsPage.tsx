import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckSquare,
  Edit3,
  Plus,
  Search,
  Square,
  Trash2,
  ToggleLeft,
  ToggleRight,
} from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { useToast } from '../../context/ToastContext';
import {
  adminDeleteProduct,
  adminListCategories,
  adminListProducts,
  adminUpsertProduct,
  type AdminCategoryRow,
  type AdminProductRow,
} from '../../lib/adminApi';
import { formatINR } from '../../utils/cart';
import { StorageImage } from '../../components/ui/StorageImage';
import { ConfirmDeleteModal } from '../../components/admin/ConfirmDeleteModal';

export function AdminProductsPage() {
  const { token } = useAdminAuth();
  const { showToast } = useToast();

  const [products, setProducts] = useState<AdminProductRow[]>([]);
  const [categories, setCategories] = useState<AdminCategoryRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [activeFilter, setActiveFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const [deleteTarget, setDeleteTarget] = useState<{ ids: string[]; label: string } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const onlyActive =
        activeFilter === 'all' ? null : activeFilter === 'active' ? true : false;
      const [prods, cats] = await Promise.all([
        adminListProducts(token, {
          search,
          categoryId: categoryFilter || null,
          onlyActive,
        }),
        adminListCategories(token),
      ]);
      setProducts(prods);
      setCategories(cats);
      setSelectedIds(new Set());
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Failed to load products',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setLoading(false);
    }
  }, [token, search, categoryFilter, activeFilter, showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === products.length && products.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(products.map((p) => p.id)));
    }
  };

  const toggleProductActive = async (prod: AdminProductRow, nextActive: boolean) => {
    if (!token) return;
    try {
      await adminUpsertProduct(token, {
        id: prod.id,
        name: prod.name,
        slug: prod.slug,
        sku: prod.sku,
        category_id: prod.category_id,
        subcategory_id: prod.subcategory_id,
        description: prod.description,
        price: prod.price,
        discount_type: prod.discount_type,
        discount_value: prod.discount_value,
        sale_price: prod.sale_price,
        stock: prod.stock,
        low_stock_alert: prod.low_stock_alert,
        sizes: prod.sizes,
        colors: prod.colors,
        is_active: nextActive,
        is_featured: prod.is_featured,
        is_new_arrival: prod.is_new_arrival,
        is_best_seller: prod.is_best_seller,
      });
      setProducts((prev) =>
        prev.map((p) => (p.id === prod.id ? { ...p, is_active: nextActive } : p)),
      );
      showToast({
        type: 'success',
        title: nextActive ? 'Product activated' : 'Product deactivated',
        description: prod.name,
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Status update failed',
        description: err instanceof Error ? err.message : 'Could not update product.',
      });
    }
  };

  const handleBulkStatus = async (nextActive: boolean) => {
    if (!token || selectedIds.size === 0) return;
    const targets = products.filter((p) => selectedIds.has(p.id));
    try {
      await Promise.all(
        targets.map((prod) =>
          adminUpsertProduct(token, {
            id: prod.id,
            name: prod.name,
            slug: prod.slug,
            sku: prod.sku,
            category_id: prod.category_id,
            subcategory_id: prod.subcategory_id,
            description: prod.description,
            price: prod.price,
            discount_type: prod.discount_type,
            discount_value: prod.discount_value,
            sale_price: prod.sale_price,
            stock: prod.stock,
            low_stock_alert: prod.low_stock_alert,
            sizes: prod.sizes,
            colors: prod.colors,
            is_active: nextActive,
            is_featured: prod.is_featured,
            is_new_arrival: prod.is_new_arrival,
            is_best_seller: prod.is_best_seller,
          }),
        ),
      );
      showToast({
        type: 'success',
        title: `${targets.length} products ${nextActive ? 'activated' : 'deactivated'}`,
      });
      void loadData();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Bulk update failed',
        description: err instanceof Error ? err.message : 'Unable to complete bulk update.',
      });
    }
  };

  const confirmDelete = async () => {
    if (!token || !deleteTarget) return;
    setDeleting(true);
    try {
      await Promise.all(deleteTarget.ids.map((id) => adminDeleteProduct(token, id)));
      showToast({
        type: 'success',
        title: deleteTarget.ids.length === 1 ? 'Product deleted' : `${deleteTarget.ids.length} products deleted`,
      });
      setDeleteTarget(null);
      void loadData();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Delete failed',
        description: err instanceof Error ? err.message : 'Could not delete product.',
      });
    } finally {
      setDeleting(false);
    }
  };

  const topCategories = categories.filter((c) => !c.parent_id);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-medium text-espresso">All Products</h1>
          <p className="text-xs sm:text-sm text-muted">
            Manage your dresses and jewellery catalog, pricing, visibility, and stock.
          </p>
        </div>

        <Link
          to="/admin/products/new"
          className="px-4 py-2.5 bg-primary text-cream rounded-[4px] text-xs font-bold uppercase tracking-[0.1em] hover:bg-chocolate inline-flex items-center justify-center gap-1.5"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Add New Product</span>
        </Link>
      </div>

      {/* Filters + Bulk Action Bar */}
      <div className="bg-card border border-border rounded-[6px] p-4 shadow-[var(--shadow-card)] space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by product name or SKU…"
              aria-label="Search products"
              className="w-full h-10 pl-10 pr-4 bg-cream/70 border border-border rounded-[4px] text-xs sm:text-sm text-espresso focus:border-gold"
            />
          </div>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-10 px-3 bg-cream/70 border border-border rounded-[4px] text-xs font-bold text-espresso focus:border-gold"
          >
            <option value="">All Categories</option>
            {topCategories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by status"
            value={activeFilter}
            onChange={(e) => setActiveFilter(e.target.value as 'all' | 'active' | 'inactive')}
            className="h-10 px-3 bg-cream/70 border border-border rounded-[4px] text-xs font-bold text-espresso focus:border-gold"
          >
            <option value="all">All Status</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive Only</option>
          </select>
        </div>

        {selectedIds.size > 0 && (
          <div className="pt-3 border-t border-border flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-espresso">{selectedIds.size} selected</span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleBulkStatus(true)}
                className="px-3 py-1.5 rounded-[4px] bg-success/12 text-success border border-success/30 font-bold hover:bg-success/20"
              >
                Activate Selected
              </button>
              <button
                type="button"
                onClick={() => handleBulkStatus(false)}
                className="px-3 py-1.5 rounded-[4px] bg-beige text-espresso border border-border font-bold hover:border-gold"
              >
                Deactivate Selected
              </button>
              <button
                type="button"
                onClick={() =>
                  setDeleteTarget({
                    ids: Array.from(selectedIds),
                    label: `${selectedIds.size} selected products`,
                  })
                }
                className="px-3 py-1.5 rounded-[4px] bg-error/12 text-error border border-error/30 font-bold hover:bg-error/20"
              >
                Delete Selected
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Products Table */}
      <div className="bg-card border border-border rounded-[6px] shadow-[var(--shadow-card)] overflow-hidden">
        {loading ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-14 bg-cream/80 rounded-[4px] animate-pulse" />
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm text-muted">No products found for your current filters.</p>
            <Link
              to="/admin/products/new"
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-primary text-cream rounded-[4px] text-xs font-bold"
            >
              <Plus className="w-4 h-4" />
              <span>Add First Product</span>
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-cream/80 border-b border-border text-[11px] uppercase tracking-wider text-muted">
                  <th className="py-3 px-4 w-10">
                    <button
                      type="button"
                      onClick={toggleSelectAll}
                      aria-label="Select all products"
                      className="text-espresso hover:text-gold-dark"
                    >
                      {selectedIds.size === products.length && products.length > 0 ? (
                        <CheckSquare className="w-4 h-4 text-gold-dark" />
                      ) : (
                        <Square className="w-4 h-4" />
                      )}
                    </button>
                  </th>
                  <th className="py-3 px-3 font-bold">Product</th>
                  <th className="py-3 px-3 font-bold">SKU</th>
                  <th className="py-3 px-3 font-bold">Category</th>
                  <th className="py-3 px-3 font-bold">Price</th>
                  <th className="py-3 px-3 font-bold">Stock</th>
                  <th className="py-3 px-3 font-bold">Status</th>
                  <th className="py-3 px-4 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {products.map((prod) => {
                  const mainImg = prod.images.find((i) => i.is_main) ?? prod.images[0];
                  const isLow = prod.stock <= prod.low_stock_alert;
                  const checked = selectedIds.has(prod.id);
                  return (
                    <tr key={prod.id} className="hover:bg-cream/40 transition-colors">
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => toggleSelect(prod.id)}
                          aria-label={`Select ${prod.name}`}
                          className="text-espresso hover:text-gold-dark"
                        >
                          {checked ? (
                            <CheckSquare className="w-4 h-4 text-gold-dark" />
                          ) : (
                            <Square className="w-4 h-4" />
                          )}
                        </button>
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-3 min-w-[200px]">
                          <div className="w-11 h-12 rounded-[4px] overflow-hidden bg-cream border border-border shrink-0">
                            {mainImg?.preview_url ? (
                              <img
                                src={mainImg.preview_url}
                                alt={prod.name}
                                loading="lazy"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <StorageImage
                                storagePath={mainImg?.thumb_path || mainImg?.storage_path || null}
                                alt={prod.name}
                                fallbackLabel="Product"
                                loading="lazy"
                              />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-espresso truncate max-w-[220px]">{prod.name}</p>
                            <div className="flex flex-wrap gap-1 mt-0.5">
                              {prod.is_featured && (
                                <span className="text-[10px] font-bold text-gold-dark">Featured</span>
                              )}
                              {prod.is_new_arrival && (
                                <span className="text-[10px] font-bold text-plum">· New</span>
                              )}
                              {prod.is_best_seller && (
                                <span className="text-[10px] font-bold text-primary">· Best Seller</span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px] text-muted">{prod.sku}</td>
                      <td className="py-3 px-3 text-espresso">
                        {prod.category_name || '—'}
                        {prod.subcategory_name && (
                          <span className="block text-[11px] text-muted">{prod.subcategory_name}</span>
                        )}
                      </td>
                      <td className="py-3 px-3 tabular-nums">
                        {prod.sale_price ? (
                          <div>
                            <span className="font-bold text-espresso">{formatINR(prod.sale_price)}</span>
                            <span className="block text-[11px] text-muted line-through">
                              {formatINR(prod.price)}
                            </span>
                          </div>
                        ) : (
                          <span className="font-bold text-espresso">{formatINR(prod.price)}</span>
                        )}
                      </td>
                      <td className="py-3 px-3 tabular-nums">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-[4px] font-bold ${
                            prod.stock === 0
                              ? 'bg-error/15 text-error'
                              : isLow
                                ? 'bg-beige text-gold-dark border border-gold/40'
                                : 'bg-success/12 text-success'
                          }`}
                        >
                          {prod.stock === 0 ? 'Out of stock' : `${prod.stock} in stock`}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <button
                          type="button"
                          onClick={() => toggleProductActive(prod, !prod.is_active)}
                          className={`inline-flex items-center gap-1.5 text-xs font-bold ${
                            prod.is_active ? 'text-success' : 'text-muted'
                          }`}
                        >
                          {prod.is_active ? (
                            <ToggleRight className="w-5 h-5 text-success" aria-hidden="true" />
                          ) : (
                            <ToggleLeft className="w-5 h-5 text-muted" aria-hidden="true" />
                          )}
                          <span>{prod.is_active ? 'Active' : 'Inactive'}</span>
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            to={`/admin/products/${prod.id}/edit`}
                            aria-label={`Edit ${prod.name}`}
                            className="p-1.5 rounded-[4px] border border-border bg-cream text-espresso hover:border-gold"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget({ ids: [prod.id], label: prod.name })}
                            aria-label={`Delete ${prod.name}`}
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

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        title="Delete Product"
        description={`Are you sure you want to permanently delete "${deleteTarget?.label ?? ''}"? Existing order snapshots will remain intact.`}
        confirmLabel="Delete Permanently"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
