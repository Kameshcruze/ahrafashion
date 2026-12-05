import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Bold,
  Eye,
  Heading2,
  Italic,
  List,
  Loader2,
  Save,
} from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { useToast } from '../../context/ToastContext';
import {
  adminListCategories,
  adminListProducts,
  adminSetProductImages,
  adminUpsertProduct,
  type AdminCategoryRow,
} from '../../lib/adminApi';
import type { DiscountType } from '../../types/database';
import {
  calculateAutoSalePrice,
  isJewelryCategoryName,
  resolveProductHasSizes,
  slugifyText,
} from '../../utils/adminHelpers';
import { formatINR } from '../../utils/cart';
import { ImageUploader, type UploadedImageItem } from '../../components/admin/ImageUploader';

const STANDARD_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'Free Size'];
const SUGGESTED_COLORS = [
  'Gold',
  'Plum',
  'Ivory',
  'Emerald',
  'Maroon',
  'Lavender',
  'Blush Pink',
  'Royal Blue',
  'Mustard',
  'Pearl White',
];

function SafeRichDescriptionPreview({ text }: { text: string }) {
  const lines = text.split('\n').filter((l) => l.trim().length > 0);
  if (lines.length === 0) {
    return <p className="text-xs text-muted italic">No description entered yet.</p>;
  }
  return (
    <div className="space-y-1.5 text-xs text-espresso leading-relaxed">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (trimmed.startsWith('## ')) {
          return (
            <h4 key={i} className="font-serif text-base font-semibold text-espresso pt-1">
              {trimmed.slice(3)}
            </h4>
          );
        }
        if (trimmed.startsWith('- ') || trimmed.startsWith('• ')) {
          return (
            <p key={i} className="pl-3 flex items-start gap-1.5">
              <span className="text-gold-dark font-bold">•</span>
              <span>{trimmed.slice(2)}</span>
            </p>
          );
        }
        return <p key={i}>{trimmed}</p>;
      })}
    </div>
  );
}

export function AdminProductFormPage() {
  const { id } = useParams<{ id?: string }>();
  const isEditing = Boolean(id);
  const navigate = useNavigate();
  const { token } = useAdminAuth();
  const { showToast } = useToast();
  const descRef = useRef<HTMLTextAreaElement | null>(null);

  const [categories, setCategories] = useState<AdminCategoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showDescPreview, setShowDescPreview] = useState(false);

  // Form fields
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const [sku, setSku] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [subcategoryId, setSubcategoryId] = useState('');
  const [price, setPrice] = useState('');
  const [discountType, setDiscountType] = useState<DiscountType | ''>('');
  const [discountValue, setDiscountValue] = useState('');
  const [stock, setStock] = useState('10');
  const [lowStockAlert, setLowStockAlert] = useState('5');
  const [hasSizes, setHasSizes] = useState(true);
  const [hasSizesManuallyToggled, setHasSizesManuallyToggled] = useState(false);
  const [sizes, setSizes] = useState<string[]>(['S', 'M', 'L', 'XL']);
  const [colors, setColors] = useState<string[]>(['Gold']);
  const [customColor, setCustomColor] = useState('');
  const [description, setDescription] = useState('');
  const [images, setImages] = useState<UploadedImageItem[]>([]);
  const [isActive, setIsActive] = useState(true);
  const [isFeatured, setIsFeatured] = useState(false);
  const [isNewArrival, setIsNewArrival] = useState(true);
  const [isBestSeller, setIsBestSeller] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) return;
    let active = true;
    setLoading(true);

    Promise.all([
      adminListCategories(token),
      isEditing ? adminListProducts(token) : Promise.resolve([]),
    ])
      .then(([cats, prods]) => {
        if (!active) return;
        setCategories(cats);
        const topCats = cats.filter((c) => !c.parent_id);

        if (isEditing && id) {
          const found = prods.find((p) => p.id === id);
          if (!found) {
            setError('Product not found.');
            return;
          }
          setName(found.name);
          setSlug(found.slug);
          setSlugManuallyEdited(true);
          setSku(found.sku);
          setCategoryId(found.category_id);
          setSubcategoryId(found.subcategory_id ?? '');
          setPrice(String(found.price));
          setDiscountType(found.discount_type ?? '');
          setDiscountValue(found.discount_value !== null ? String(found.discount_value) : '');
          setStock(String(found.stock));
          setLowStockAlert(String(found.low_stock_alert));
          const resolvedHasSizes = resolveProductHasSizes(found);
          setHasSizes(resolvedHasSizes);
          setHasSizesManuallyToggled(true);
          setSizes(resolvedHasSizes ? found.sizes : []);
          setColors(found.colors ?? []);
          setDescription(found.description);
          setIsActive(found.is_active);
          setIsFeatured(found.is_featured);
          setIsNewArrival(found.is_new_arrival);
          setIsBestSeller(found.is_best_seller);
          setImages(
            found.images
              .slice()
              .sort((a, b) => a.position - b.position)
              .map((im) => ({
                media_id: im.media_id,
                storage_path: im.storage_path,
                thumb_path: im.thumb_path,
                is_main: im.is_main,
                preview_url: im.preview_url ?? null,
              })),
          );
        } else if (topCats.length > 0) {
          setCategoryId(topCats[0].id);
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load product form.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token, id, isEditing]);

  const topCategories = useMemo(() => categories.filter((c) => !c.parent_id), [categories]);
  const subcategories = useMemo(
    () => categories.filter((c) => c.parent_id === categoryId),
    [categories, categoryId],
  );

  const numericPrice = Number(price);
  const numericDiscount = discountValue === '' ? null : Number(discountValue);
  const autoSalePrice = useMemo(
    () => calculateAutoSalePrice(numericPrice, discountType || null, numericDiscount),
    [numericPrice, discountType, numericDiscount],
  );

  const handleToggleHasSizes = () => {
    setHasSizesManuallyToggled(true);
    setHasSizes((prev) => {
      const next = !prev;
      if (!next) {
        setSizes([]);
      }
      return next;
    });
  };

  const applyCategorySizeDefault = (nextCatId: string, nextSubId: string) => {
    if (isEditing || hasSizesManuallyToggled) return;
    const cat = categories.find((c) => c.id === nextCatId);
    const sub = categories.find((c) => c.id === nextSubId);
    const isJewelry =
      isJewelryCategoryName(cat?.name) ||
      isJewelryCategoryName(cat?.slug) ||
      isJewelryCategoryName(sub?.name) ||
      isJewelryCategoryName(sub?.slug);

    if (isJewelry) {
      setHasSizes(false);
      setSizes([]);
    } else {
      setHasSizes(true);
      setSizes((prev) => (prev.length > 0 ? prev : ['S', 'M', 'L', 'XL']));
    }
  };

  const toggleSize = (sz: string) => {
    setSizes((prev) => (prev.includes(sz) ? prev.filter((s) => s !== sz) : [...prev, sz]));
  };

  const toggleColor = (col: string) => {
    setColors((prev) => (prev.includes(col) ? prev.filter((c) => c !== col) : [...prev, col]));
  };

  const addCustomColor = () => {
    const clean = customColor.trim();
    if (!clean) return;
    if (!colors.includes(clean)) setColors((prev) => [...prev, clean]);
    setCustomColor('');
  };

  const applyFormat = (prefix: string, suffix = '') => {
    const el = descRef.current;
    if (!el) return;
    const start = el.selectionStart ?? description.length;
    const end = el.selectionEnd ?? description.length;
    const selected = description.slice(start, end) || 'text';
    const next = `${description.slice(0, start)}${prefix}${selected}${suffix}${description.slice(end)}`;
    setDescription(next);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setError('');

    if (!name.trim()) {
      setError('Product name is required.');
      return;
    }
    if (!sku.trim()) {
      setError('SKU is required.');
      return;
    }
    if (!categoryId) {
      setError('Please select a category.');
      return;
    }
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      setError('Please enter a valid price greater than ₹0.');
      return;
    }
    if (hasSizes && sizes.length === 0) {
      setError('Select at least one available size (e.g. M or Free Size).');
      return;
    }

    setSaving(true);
    try {
      const saved = await adminUpsertProduct(token, {
        id: isEditing ? id : null,
        name: name.trim(),
        slug: slugifyText(slug || name),
        sku: sku.trim().toUpperCase(),
        category_id: categoryId,
        subcategory_id: subcategoryId || null,
        description: description.trim(),
        price: numericPrice,
        discount_type: discountType || null,
        discount_value: discountType && numericDiscount ? numericDiscount : null,
        sale_price: autoSalePrice,
        stock: Math.max(0, Math.floor(Number(stock) || 0)),
        low_stock_alert: Math.max(0, Math.floor(Number(lowStockAlert) || 0)),
        hasSizes,
        sizes: hasSizes ? sizes : [],
        colors,
        is_active: isActive,
        is_featured: isFeatured,
        is_new_arrival: isNewArrival,
        is_best_seller: isBestSeller,
      });

      const mediaIds = images.map((im) => im.media_id);
      const mainMedia = images.find((im) => im.is_main)?.media_id ?? mediaIds[0] ?? null;
      await adminSetProductImages(token, saved.id, mediaIds, mainMedia);

      showToast({
        type: 'success',
        title: isEditing ? 'Product updated' : 'Product created',
        description: `${saved.name} (${saved.sku}) saved successfully.`,
      });
      navigate('/admin/products');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save product.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="p-10 flex items-center justify-center">
        <Loader2 className="w-6 h-6 text-gold-dark animate-spin" />
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <Link
            to="/admin/products"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-gold-dark hover:text-primary mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to All Products</span>
          </Link>
          <h1 className="font-serif text-2xl sm:text-3xl font-medium text-espresso">
            {isEditing ? 'Edit Product' : 'Add New Product'}
          </h1>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-6 py-2.5 bg-primary text-cream rounded-[4px] text-xs font-bold uppercase tracking-[0.1em] hover:bg-chocolate disabled:opacity-60 inline-flex items-center justify-center gap-2"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          <span>{isEditing ? 'Save Changes' : 'Publish Product'}</span>
        </button>
      </div>

      {error && (
        <div role="alert" className="p-3.5 rounded-[4px] bg-error-bg border border-error/25 text-xs font-bold text-error">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Columns: Core Info, Pricing, Description, Images */}
        <div className="lg:col-span-2 space-y-6">
          {/* Basic Details */}
          <section className="bg-card border border-border rounded-[6px] p-5 sm:p-6 shadow-[var(--shadow-card)] space-y-4">
            <h2 className="font-serif text-xl font-semibold text-espresso">Product Details</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label htmlFor="prod-name" className="block text-xs font-bold text-espresso mb-1">
                  Product Name *
                </label>
                <input
                  id="prod-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (!slugManuallyEdited) setSlug(slugifyText(e.target.value));
                  }}
                  placeholder="e.g. Royal Lavender Embroidered Anarkali Set"
                  className="w-full h-10 px-3 bg-cream/70 border border-border rounded-[4px] text-sm text-espresso focus:border-gold"
                />
              </div>

              <div>
                <label htmlFor="prod-slug" className="block text-xs font-bold text-espresso mb-1">
                  URL Slug
                </label>
                <input
                  id="prod-slug"
                  type="text"
                  value={slug}
                  onChange={(e) => {
                    setSlugManuallyEdited(true);
                    setSlug(e.target.value);
                  }}
                  placeholder="royal-lavender-anarkali"
                  className="w-full h-10 px-3 bg-cream/70 border border-border rounded-[4px] text-xs font-mono text-espresso focus:border-gold"
                />
              </div>

              <div>
                <label htmlFor="prod-sku" className="block text-xs font-bold text-espresso mb-1">
                  SKU *
                </label>
                <input
                  id="prod-sku"
                  type="text"
                  required
                  value={sku}
                  onChange={(e) => setSku(e.target.value.toUpperCase())}
                  placeholder="e.g. AF-DR-115"
                  className="w-full h-10 px-3 bg-cream/70 border border-border rounded-[4px] text-xs font-mono uppercase text-espresso focus:border-gold"
                />
              </div>

              <div>
                <label htmlFor="prod-category" className="block text-xs font-bold text-espresso mb-1">
                  Category *
                </label>
                <select
                  id="prod-category"
                  value={categoryId}
                  onChange={(e) => {
                    const nextCatId = e.target.value;
                    setCategoryId(nextCatId);
                    setSubcategoryId('');
                    applyCategorySizeDefault(nextCatId, '');
                  }}
                  className="w-full h-10 px-3 bg-cream/70 border border-border rounded-[4px] text-xs font-bold text-espresso focus:border-gold"
                >
                  {topCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="prod-subcategory" className="block text-xs font-bold text-espresso mb-1">
                  Subcategory
                </label>
                <select
                  id="prod-subcategory"
                  value={subcategoryId}
                  onChange={(e) => {
                    const nextSubId = e.target.value;
                    setSubcategoryId(nextSubId);
                    applyCategorySizeDefault(categoryId, nextSubId);
                  }}
                  className="w-full h-10 px-3 bg-cream/70 border border-border rounded-[4px] text-xs font-bold text-espresso focus:border-gold"
                >
                  <option value="">None / General</option>
                  {subcategories.map((sc) => (
                    <option key={sc.id} value={sc.id}>
                      {sc.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          {/* Pricing, Discount & Stock */}
          <section className="bg-card border border-border rounded-[6px] p-5 sm:p-6 shadow-[var(--shadow-card)] space-y-4">
            <h2 className="font-serif text-xl font-semibold text-espresso">Pricing &amp; Inventory</h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="prod-price" className="block text-xs font-bold text-espresso mb-1">
                  MRP Price (₹) *
                </label>
                <input
                  id="prod-price"
                  type="number"
                  min={1}
                  required
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="2999"
                  className="w-full h-10 px-3 bg-cream/70 border border-border rounded-[4px] text-sm text-espresso tabular-nums focus:border-gold"
                />
              </div>

              <div>
                <label htmlFor="prod-discount-type" className="block text-xs font-bold text-espresso mb-1">
                  Discount Type
                </label>
                <select
                  id="prod-discount-type"
                  value={discountType}
                  onChange={(e) => setDiscountType(e.target.value as DiscountType | '')}
                  className="w-full h-10 px-3 bg-cream/70 border border-border rounded-[4px] text-xs font-bold text-espresso focus:border-gold"
                >
                  <option value="">No Discount</option>
                  <option value="percent">Percentage (%)</option>
                  <option value="flat">Flat Amount (₹)</option>
                </select>
              </div>

              <div>
                <label htmlFor="prod-discount-val" className="block text-xs font-bold text-espresso mb-1">
                  Discount Value {discountType === 'percent' ? '(%)' : discountType === 'flat' ? '(₹)' : ''}
                </label>
                <input
                  id="prod-discount-val"
                  type="number"
                  min={0}
                  disabled={!discountType}
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  placeholder={discountType === 'percent' ? '15' : '300'}
                  className="w-full h-10 px-3 bg-cream/70 border border-border rounded-[4px] text-sm text-espresso tabular-nums disabled:opacity-50 focus:border-gold"
                />
              </div>
            </div>

            {/* Auto-calculated Sale Price Preview */}
            <div className="p-3.5 rounded-[4px] bg-beige/60 border border-gold/30 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-espresso">Auto-Calculated Sale Price:</span>
              <span className="font-bold text-price text-sm tabular-nums">
                {autoSalePrice ? (
                  <>
                    {formatINR(autoSalePrice)}{' '}
                    <span className="text-xs font-normal text-muted line-through ml-1">
                      {formatINR(numericPrice)}
                    </span>
                  </>
                ) : numericPrice > 0 ? (
                  `${formatINR(numericPrice)} (No discount)`
                ) : (
                  'Enter MRP above'
                )}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="prod-stock" className="block text-xs font-bold text-espresso mb-1">
                  Stock Quantity *
                </label>
                <input
                  id="prod-stock"
                  type="number"
                  min={0}
                  required
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  className="w-full h-10 px-3 bg-cream/70 border border-border rounded-[4px] text-sm text-espresso tabular-nums focus:border-gold"
                />
              </div>

              <div>
                <label htmlFor="prod-low-stock" className="block text-xs font-bold text-espresso mb-1">
                  Low Stock Alert Threshold
                </label>
                <input
                  id="prod-low-stock"
                  type="number"
                  min={0}
                  value={lowStockAlert}
                  onChange={(e) => setLowStockAlert(e.target.value)}
                  className="w-full h-10 px-3 bg-cream/70 border border-border rounded-[4px] text-sm text-espresso tabular-nums focus:border-gold"
                />
              </div>
            </div>
          </section>

          {/* Rich Text Description */}
          <section className="bg-card border border-border rounded-[6px] p-5 sm:p-6 shadow-[var(--shadow-card)] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-serif text-xl font-semibold text-espresso">Product Description</h2>
              <button
                type="button"
                onClick={() => setShowDescPreview((p) => !p)}
                className="text-xs font-bold text-gold-dark hover:text-primary inline-flex items-center gap-1"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{showDescPreview ? 'Edit Text' : 'Preview'}</span>
              </button>
            </div>

            {!showDescPreview ? (
              <>
                <div className="flex items-center gap-1.5 pb-1 border-b border-border/70">
                  <button
                    type="button"
                    onClick={() => applyFormat('## ')}
                    title="Heading"
                    className="p-1.5 rounded-[4px] border border-border bg-cream text-espresso hover:border-gold"
                  >
                    <Heading2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => applyFormat('**', '**')}
                    title="Bold"
                    className="p-1.5 rounded-[4px] border border-border bg-cream text-espresso hover:border-gold"
                  >
                    <Bold className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => applyFormat('_', '_')}
                    title="Italic"
                    className="p-1.5 rounded-[4px] border border-border bg-cream text-espresso hover:border-gold"
                  >
                    <Italic className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => applyFormat('\n- ')}
                    title="Bullet List"
                    className="p-1.5 rounded-[4px] border border-border bg-cream text-espresso hover:border-gold"
                  >
                    <List className="w-3.5 h-3.5" />
                  </button>
                </div>

                <textarea
                  ref={descRef}
                  rows={5}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe fabric, embroidery details, jewellery craftsmanship, care instructions, and styling notes…"
                  className="w-full p-3 bg-cream/70 border border-border rounded-[4px] text-sm text-espresso focus:border-gold"
                />
              </>
            ) : (
              <div className="p-4 rounded-[4px] bg-cream/60 border border-border min-h-[120px]">
                <SafeRichDescriptionPreview text={description} />
              </div>
            )}
          </section>

          {/* Image Uploader */}
          <section className="bg-card border border-border rounded-[6px] p-5 sm:p-6 shadow-[var(--shadow-card)]">
            <ImageUploader
              folder="products"
              multiple
              value={images}
              onChange={setImages}
              label="Product Photos"
            />
          </section>
        </div>

        {/* Right Column: Sizes, Colors & Visibility Flags */}
        <div className="space-y-6">
          {/* Sizes */}
          <section className="bg-card border border-border rounded-[6px] p-5 shadow-[var(--shadow-card)] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-serif text-lg font-semibold text-espresso">Available Sizes</h2>
              <div className="flex items-center gap-2 shrink-0">
                <span id="has-sizes-label" className="text-xs font-medium text-muted">
                  Has Sizes
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={hasSizes}
                  aria-labelledby="has-sizes-label"
                  onClick={handleToggleHasSizes}
                  className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${
                    hasSizes
                      ? 'bg-primary border-primary'
                      : 'bg-border-strong border-border-strong'
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
                      hasSizes ? 'translate-x-4' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>
            </div>
            {hasSizes ? (
              <>
                <p className="text-xs text-muted">Toggle sizes available for this product.</p>
                <div className="flex flex-wrap gap-2">
                  {STANDARD_SIZES.map((sz) => {
                    const selected = sizes.includes(sz);
                    return (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => toggleSize(sz)}
                        aria-pressed={selected}
                        className={`px-3 py-1.5 rounded-[4px] text-xs font-bold border transition-colors ${
                          selected
                            ? 'bg-primary text-cream border-primary'
                            : 'bg-cream text-espresso border-border hover:border-gold'
                        }`}
                      >
                        {sz}
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <p className="text-xs text-muted">Sizes are not applicable for this product.</p>
            )}
          </section>

          {/* Colors */}
          <section className="bg-card border border-border rounded-[6px] p-5 shadow-[var(--shadow-card)] space-y-3">
            <h2 className="font-serif text-lg font-semibold text-espresso">Colors</h2>
            <div className="flex flex-wrap gap-1.5">
              {SUGGESTED_COLORS.map((col) => {
                const selected = colors.includes(col);
                return (
                  <button
                    key={col}
                    type="button"
                    onClick={() => toggleColor(col)}
                    className={`px-2.5 py-1 rounded-[4px] text-[11px] font-bold border transition-colors ${
                      selected
                        ? 'bg-primary text-white border-primary'
                        : 'bg-cream text-espresso border-border hover:border-gold'
                    }`}
                  >
                    {col}
                  </button>
                );
              })}
            </div>
            <div className="flex gap-2 pt-1">
              <input
                type="text"
                value={customColor}
                onChange={(e) => setCustomColor(e.target.value)}
                placeholder="Add custom color…"
                className="flex-1 h-9 px-2.5 bg-cream/70 border border-border rounded-[4px] text-xs text-espresso focus:border-gold"
              />
              <button
                type="button"
                onClick={addCustomColor}
                className="px-3 h-9 bg-beige border border-border rounded-[4px] text-xs font-bold text-espresso hover:border-gold"
              >
                Add
              </button>
            </div>
          </section>

          {/* Merchandising Toggles */}
          <section className="bg-card border border-border rounded-[6px] p-5 shadow-[var(--shadow-card)] space-y-3.5">
            <h2 className="font-serif text-lg font-semibold text-espresso">Storefront Visibility</h2>

            {[
              {
                id: 'toggle-active',
                label: 'Active (Visible in Storefront)',
                checked: isActive,
                set: setIsActive,
              },
              {
                id: 'toggle-featured',
                label: 'Featured Product',
                checked: isFeatured,
                set: setIsFeatured,
              },
              {
                id: 'toggle-new',
                label: 'New Arrival',
                checked: isNewArrival,
                set: setIsNewArrival,
              },
              {
                id: 'toggle-bestseller',
                label: 'Best Seller',
                checked: isBestSeller,
                set: setIsBestSeller,
              },
            ].map((flag) => (
              <label
                key={flag.id}
                htmlFor={flag.id}
                className="flex items-center justify-between gap-3 py-1.5 cursor-pointer"
              >
                <span className="text-xs font-bold text-espresso">{flag.label}</span>
                <input
                  id={flag.id}
                  type="checkbox"
                  checked={flag.checked}
                  onChange={(e) => flag.set(e.target.checked)}
                  className="w-4 h-4 accent-primary"
                />
              </label>
            ))}
          </section>
        </div>
      </div>
    </form>
  );
}
