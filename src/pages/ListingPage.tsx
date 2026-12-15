import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ChevronRight,
  SlidersHorizontal,
  X,
  SearchX,
  ChevronLeft,
} from 'lucide-react';
import { fetchCategories, fetchProducts } from '../lib/storefrontApi';
import { COLOR_SWATCH_MAP, type StorefrontCategory } from '../data/seedCatalog';
import {
  computeSubcategoryCounts,
  filterAndSortProducts,
  getDisplayPrice,
  getListingSidebarCategories,
  paginateItems,
  type SortOption,
  type StorefrontProduct,
} from '../utils/catalogFilter';
import { formatINR } from '../utils/cart';
import { ProductCard } from '../components/storefront/ProductCard';
import { ProductGridSkeleton } from '../components/ui/Skeleton';
import { StorageImage } from '../components/ui/StorageImage';

interface ListingPageProps {
  mode: 'jewellery' | 'category' | 'new-arrivals' | 'best-sellers' | 'collections';
}

const COLOR_OPTIONS = Object.keys(COLOR_SWATCH_MAP);
const MIN_PRICE = 0;
const DEFAULT_MAX_PRICE = 4999;
const PAGE_SIZE = 6;

export function ListingPage({ mode }: ListingPageProps) {
  const { categorySlug, subcategory } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const searchQuery = searchParams.get('q') ?? '';
  const [products, setProducts] = useState<StorefrontProduct[]>([]);
  const [categories, setCategories] = useState<StorefrontCategory[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedSubcategories, setSelectedSubcategories] = useState<string[]>([]);
  const [selectedSizes, setSelectedSizes] = useState<string[]>([]);
  const [selectedColors, setSelectedColors] = useState<string[]>([]);
  const [maxPriceFilter, setMaxPriceFilter] = useState<number | null>(null);
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [currentPage, setCurrentPage] = useState(1);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  // Sync subcategory URL param and reset stale filters when navigating between listing routes
  useEffect(() => {
    if (subcategory) {
      setSelectedSubcategories([subcategory.trim().toLowerCase()]);
    } else {
      setSelectedSubcategories([]);
    }
    setSelectedSizes([]);
    setSelectedColors([]);
    setMaxPriceFilter(null);
    setCurrentPage(1);
  }, [subcategory, mode, categorySlug]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      fetchProducts().catch(() => [] as StorefrontProduct[]),
      fetchCategories().catch(() => [] as StorefrontCategory[]),
    ])
      .then(([loadedProducts, loadedCategories]) => {
        if (!active) return;
        setProducts(loadedProducts);
        setCategories(loadedCategories);
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const catalogMaxPrice = useMemo(() => {
    const highest = products.reduce((max, p) => Math.max(max, getDisplayPrice(p)), 0);
    return Math.max(DEFAULT_MAX_PRICE, Math.ceil(highest / 100) * 100);
  }, [products]);

  const effectiveMaxPrice =
    maxPriceFilter === null ? catalogMaxPrice : Math.min(maxPriceFilter, catalogMaxPrice);
  const isPriceFilterActive =
    maxPriceFilter !== null && effectiveMaxPrice < catalogMaxPrice;

  const parentCategory: string =
    mode === 'category' && categorySlug
      ? categorySlug.trim().toLowerCase()
      : 'all';

  const availableSizeOptions = useMemo(() => {
    const seen = new Set<string>();
    for (const p of products) {
      if (p.hasSizes === false) continue;
      for (const s of p.sizes) {
        const trimmed = s.trim();
        if (trimmed) seen.add(trimmed);
      }
    }
    return Array.from(seen);
  }, [products]);

  const activeCategoryRecord = useMemo(() => {
    if (parentCategory === 'all') return null;
    const normalized = parentCategory.trim().toLowerCase();
    return (
      categories.find((c) => !c.parentId && c.slug.trim().toLowerCase() === normalized) ??
      categories.find((c) => c.slug.trim().toLowerCase() === normalized) ??
      null
    );
  }, [categories, parentCategory]);

  const selectedSubcategoryIds = useMemo(() => {
    if (selectedSubcategories.length === 0) return [];
    const slugSet = new Set(selectedSubcategories.map((s) => s.trim().toLowerCase()));
    return categories
      .filter((c) => slugSet.has(c.slug.trim().toLowerCase()))
      .map((c) => c.id);
  }, [categories, selectedSubcategories]);

  const sidebarSubcategories = useMemo(
    () =>
      getListingSidebarCategories(
        categories,
        parentCategory,
        activeCategoryRecord?.id ?? null,
      ),
    [categories, parentCategory, activeCategoryRecord],
  );

  const subcategoryCounts = useMemo(
    () => computeSubcategoryCounts(products, parentCategory, activeCategoryRecord?.id ?? null),
    [products, parentCategory, activeCategoryRecord],
  );

  const filteredProducts = useMemo(
    () =>
      filterAndSortProducts(products, {
        parentCategory,
        parentCategoryId: activeCategoryRecord?.id ?? null,
        selectedSubcategories,
        selectedSubcategoryIds,
        selectedSizes,
        selectedColors,
        minPrice: MIN_PRICE,
        maxPrice: isPriceFilterActive ? effectiveMaxPrice : Infinity,
        onlyNewArrivals: mode === 'new-arrivals',
        onlyBestSellers: mode === 'best-sellers',
        searchQuery,
        sortBy,
      }),
    [
      products,
      parentCategory,
      activeCategoryRecord,
      selectedSubcategories,
      selectedSubcategoryIds,
      selectedSizes,
      selectedColors,
      isPriceFilterActive,
      effectiveMaxPrice,
      mode,
      searchQuery,
      sortBy,
    ],
  );

  const pagination = useMemo(
    () => paginateItems(filteredProducts, currentPage, PAGE_SIZE),
    [filteredProducts, currentPage],
  );

  const toggleItem = (list: string[], value: string, setter: (next: string[]) => void) => {
    setter(list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);
    setCurrentPage(1);
  };

  const hasActiveFilters =
    selectedSubcategories.length > 0 ||
    selectedSizes.length > 0 ||
    selectedColors.length > 0 ||
    isPriceFilterActive ||
    Boolean(searchQuery);

  const clearAllFilters = () => {
    setSelectedSubcategories([]);
    setSelectedSizes([]);
    setSelectedColors([]);
    setMaxPriceFilter(null);
    setCurrentPage(1);
    if (searchQuery) {
      setSearchParams({});
    }
    if (subcategory) {
      navigate(
        mode === 'jewellery'
          ? '/jewellery'
          : mode === 'category' && categorySlug
            ? `/category/${encodeURIComponent(categorySlug)}`
            : '/collections',
      );
    }
  };

  const pageTitle = searchQuery
    ? `Search: “${searchQuery}”`
    : mode === 'jewellery'
      ? 'Jewellery'
        : mode === 'category'
          ? (activeCategoryRecord?.name ??
            (categorySlug
              ? categorySlug.replace(/-/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase())
              : 'Collections'))
          : mode === 'new-arrivals'
            ? 'New Arrivals'
            : mode === 'best-sellers'
              ? 'Best Sellers'
              : 'Collections';

  const filterPanelContent = (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-border">
        <h2 className="font-sans text-sm font-bold uppercase tracking-[0.12em] text-espresso">
          Filter
        </h2>
        <button
          type="button"
          onClick={clearAllFilters}
          disabled={!hasActiveFilters}
          className="text-xs font-bold text-gold-dark hover:text-primary disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          Clear All
        </button>
      </div>

      {/* Category Checkboxes with Counts */}
      {sidebarSubcategories.length > 0 && (
        <div>
          <h3 className="text-xs font-bold uppercase tracking-[0.1em] text-espresso mb-3">
            Category
          </h3>
          <ul className="space-y-2.5">
            {sidebarSubcategories.map((sub) => {
              const slugKey = sub.slug.trim().toLowerCase();
              const count = subcategoryCounts[slugKey] ?? 0;
              const checked = selectedSubcategories.includes(slugKey);
              return (
                <li key={sub.id}>
                  <label className="flex items-center justify-between gap-2 text-sm text-espresso/90 cursor-pointer hover:text-primary">
                    <span className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          toggleItem(
                            selectedSubcategories,
                            slugKey,
                            setSelectedSubcategories,
                          )
                        }
                        className="w-4 h-4 rounded-[3px] border-border accent-primary"
                      />
                      <span>{sub.name}</span>
                    </span>
                    <span className="text-xs text-muted tabular-nums">({count})</span>
                  </label>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Size Chips (shown only when catalog products define sizes) */}
      {availableSizeOptions.length > 0 && (
        <div className="pt-4 border-t border-border">
          <h3 className="text-xs font-bold uppercase tracking-[0.1em] text-espresso mb-3">
            Size
          </h3>
          <div className="flex flex-wrap gap-2">
            {availableSizeOptions.map((size) => {
              const active = selectedSizes.includes(size);
              return (
                <button
                  key={size}
                  type="button"
                  onClick={() => toggleItem(selectedSizes, size, setSelectedSizes)}
                  aria-pressed={active}
                  className={`px-3 py-1.5 text-xs font-bold rounded-[4px] border transition-colors ${
                    active
                      ? 'bg-primary text-cream border-primary'
                      : 'bg-card text-espresso border-border hover:border-gold'
                  }`}
                >
                  {size}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Price Range Slider */}
      <div className={sidebarSubcategories.length > 0 || availableSizeOptions.length > 0 ? 'pt-4 border-t border-border' : ''}>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-bold uppercase tracking-[0.1em] text-espresso">
            Price Range
          </h3>
          <span className="text-xs font-bold text-price tabular-nums">
            {formatINR(MIN_PRICE)} – {formatINR(effectiveMaxPrice)}
          </span>
        </div>
        <label htmlFor="price-range-slider" className="sr-only">
          Maximum price filter
        </label>
        <input
          id="price-range-slider"
          type="range"
          min={MIN_PRICE}
          max={catalogMaxPrice}
          step={50}
          value={effectiveMaxPrice}
          onChange={(e) => {
            const next = Number(e.target.value);
            setMaxPriceFilter(next >= catalogMaxPrice ? null : next);
            setCurrentPage(1);
          }}
          className="w-full accent-gold-dark cursor-pointer"
        />
        <div className="mt-1.5 flex justify-between text-[11px] text-muted tabular-nums">
          <span>{formatINR(MIN_PRICE)}</span>
          <span>{formatINR(catalogMaxPrice)}</span>
        </div>
      </div>

      {/* Color Swatches */}
      <div className="pt-4 border-t border-border">
        <h3 className="text-xs font-bold uppercase tracking-[0.1em] text-espresso mb-3">
          Color
        </h3>
        <div className="flex flex-wrap gap-2.5">
          {COLOR_OPTIONS.map((colorName) => {
            const hex = COLOR_SWATCH_MAP[colorName];
            const active = selectedColors.includes(colorName);
            return (
              <button
                key={colorName}
                type="button"
                onClick={() => toggleItem(selectedColors, colorName, setSelectedColors)}
                aria-label={`Filter by color ${colorName}`}
                aria-pressed={active}
                title={colorName}
                className={`w-7 h-7 rounded-full border transition-transform ${
                  active
                    ? 'ring-2 ring-primary ring-offset-2 ring-offset-card scale-105 border-primary'
                    : 'border-espresso/20 hover:scale-105'
                }`}
                style={{ backgroundColor: hex }}
              />
            );
          })}
        </div>
      </div>
    </div>
  );

  const showMobileSubcategoryGrid =
    mode === 'jewellery' && selectedSubcategories.length === 0 && !searchQuery;

  return (
    <div className="bg-cream min-h-[70vh]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-9">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-muted mb-4">
          <Link to="/" className="hover:text-gold-dark transition-colors">
            Home
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-gold/70" aria-hidden="true" />
          <span className="text-espresso font-bold">{pageTitle}</span>
        </nav>

        <div className="flex flex-col lg:flex-row gap-8">
          {/* Desktop Left Filter Sidebar */}
          <aside className="hidden lg:block w-64 shrink-0">
            <div className="sticky top-24 bg-card border border-border rounded-[6px] p-5 shadow-[var(--shadow-card)]">
              {filterPanelContent}
            </div>
          </aside>

          {/* Main Product Listing Column */}
          <div className="flex-1 min-w-0">
            {/* Single Semantic Header, Mobile Filter Trigger & Sort Bar */}
            <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-border">
              <div>
                <h1 className="font-serif text-[30px] sm:text-[36px] font-medium text-espresso leading-tight">
                  {pageTitle}
                </h1>
                <p className="text-xs sm:text-sm text-muted mt-1 tabular-nums">
                  {filteredProducts.length}{' '}
                  {filteredProducts.length === 1 ? 'Product' : 'Products'}
                </p>
              </div>

              <div className="flex items-center justify-between w-full sm:w-auto gap-2.5">
                <button
                  type="button"
                  onClick={() => setMobileFilterOpen(true)}
                  className="lg:hidden inline-flex items-center gap-2 px-4 py-2 bg-card border border-border rounded-[4px] text-xs font-bold text-espresso hover:border-gold"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-gold-dark" aria-hidden="true" />
                  <span>Filter</span>
                </button>

                <label htmlFor="listing-sort" className="sr-only">
                  Sort products
                </label>
                <select
                  id="listing-sort"
                  value={sortBy}
                  onChange={(e) => {
                    setSortBy(e.target.value as SortOption);
                    setCurrentPage(1);
                  }}
                  className="px-3.5 py-2 bg-card border border-border rounded-[4px] text-xs sm:text-sm font-bold text-espresso focus:border-gold"
                >
                  <option value="newest">Sort by: Newest</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                  <option value="popularity">Popularity</option>
                </select>
              </div>
            </div>

            {/* Mobile Jewellery Sub-Category Grid */}
            {showMobileSubcategoryGrid && sidebarSubcategories.length > 0 && (
              <section className="lg:hidden mt-5 mb-2" aria-label={`${pageTitle} subcategories`}>
                <div className="grid grid-cols-2 gap-3">
                  {sidebarSubcategories.slice(0, 4).map((sub) => {
                    const count = subcategoryCounts[sub.slug.toLowerCase()] ?? 0;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        aria-label={`Filter by ${sub.name} (${count} ${count === 1 ? 'Product' : 'Products'})`}
                        onClick={() => {
                          setSelectedSubcategories([sub.slug.toLowerCase()]);
                          setCurrentPage(1);
                        }}
                        className="bg-card border border-border rounded-[6px] overflow-hidden text-center shadow-[var(--shadow-card)] hover:border-gold transition-colors"
                      >
                        <div className="aspect-square overflow-hidden">
                          <StorageImage
                            storagePath={sub.mediaPath}
                            alt={sub.name}
                            fallbackLabel=""
                            loading="lazy"
                          />
                        </div>
                        <div className="py-2.5 px-2">
                          <p className="font-serif text-lg font-medium text-espresso leading-tight">
                            {sub.name}
                          </p>
                          <p className="text-[11px] text-muted mt-0.5 tabular-nums">
                            ({count} {count === 1 ? 'Product' : 'Products'})
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Active Filter Summary Bar */}
            {hasActiveFilters && (
              <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-muted">
                <span>Active filters:</span>
                {selectedSubcategories.map((sub) => (
                  <button
                    key={sub}
                    type="button"
                    onClick={() =>
                      toggleItem(selectedSubcategories, sub, setSelectedSubcategories)
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-card border border-border rounded-[4px] text-espresso hover:border-gold capitalize"
                  >
                    <span>{sub.replace(/-/g, ' ')}</span>
                    <X className="w-3 h-3" aria-hidden="true" />
                  </button>
                ))}
                {selectedSizes.map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => toggleItem(selectedSizes, size, setSelectedSizes)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-card border border-border rounded-[4px] text-espresso hover:border-gold"
                  >
                    <span>Size: {size}</span>
                    <X className="w-3 h-3" aria-hidden="true" />
                  </button>
                ))}
                {selectedColors.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => toggleItem(selectedColors, color, setSelectedColors)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-card border border-border rounded-[4px] text-espresso hover:border-gold"
                  >
                    <span>{color}</span>
                    <X className="w-3 h-3" aria-hidden="true" />
                  </button>
                ))}
                {isPriceFilterActive && (
                  <button
                    type="button"
                    onClick={() => setMaxPriceFilter(null)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-card border border-border rounded-[4px] text-espresso hover:border-gold"
                  >
                    <span>Up to {formatINR(effectiveMaxPrice)}</span>
                    <X className="w-3 h-3" aria-hidden="true" />
                  </button>
                )}
              </div>
            )}

            {/* Product Grid (3 columns desktop, 2 columns mobile) */}
            <div className="mt-6">
              {loading ? (
                <ProductGridSkeleton count={6} />
              ) : pagination.pageItems.length === 0 ? (
                <div className="bg-card border border-border rounded-[6px] p-12 text-center shadow-[var(--shadow-card)]">
                  <SearchX className="w-10 h-10 text-gold mx-auto mb-3" strokeWidth={1.5} aria-hidden="true" />
                  <h2 className="font-serif text-2xl font-medium text-espresso">
                    No matching pieces found
                  </h2>
                  <p className="mt-2 text-sm text-muted max-w-md mx-auto">
                    Try adjusting your selected filters, price range, or search keyword to explore
                    more from AHRA Fashion &amp; Jewels.
                  </p>
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="mt-5 px-6 py-2.5 bg-primary text-cream text-xs font-bold rounded-[4px] hover:bg-chocolate transition-colors"
                  >
                    Clear All Filters
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4 sm:gap-6">
                  {pagination.pageItems.map((product) => (
                    <ProductCard key={product.id} product={product} showAddToCart />
                  ))}
                </div>
              )}
            </div>

            {/* Pagination */}
            {!loading && pagination.totalPages > 1 && (
              <nav
                aria-label="Pagination"
                className="mt-10 flex items-center justify-center gap-2"
              >
                <button
                  type="button"
                  disabled={pagination.currentPage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  aria-label="Previous page"
                  className="w-9 h-9 inline-flex items-center justify-center rounded-[4px] bg-card border border-border text-espresso hover:border-gold disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                {Array.from({ length: pagination.totalPages }).map((_, idx) => {
                  const pageNum = idx + 1;
                  const active = pageNum === pagination.currentPage;
                  return (
                    <button
                      key={pageNum}
                      type="button"
                      onClick={() => setCurrentPage(pageNum)}
                      aria-current={active ? 'page' : undefined}
                      className={`w-9 h-9 rounded-[4px] text-xs font-bold tabular-nums transition-colors ${
                        active
                          ? 'bg-primary text-cream'
                          : 'bg-card border border-border text-espresso hover:border-gold'
                      }`}
                    >
                      {pageNum}
                    </button>
                  );
                })}
                <button
                  type="button"
                  disabled={pagination.currentPage >= pagination.totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(pagination.totalPages, p + 1))}
                  aria-label="Next page"
                  className="w-9 h-9 inline-flex items-center justify-center rounded-[4px] bg-card border border-border text-espresso hover:border-gold disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </nav>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Bottom Sheet Filter Drawer */}
      {mobileFilterOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Filter Products"
          className="fixed inset-0 z-50 lg:hidden flex flex-col justify-end"
        >
          <div
            onClick={() => setMobileFilterOpen(false)}
            className="fixed inset-0 bg-black/45 backdrop-blur-[1px]"
            aria-hidden="true"
          />
          <div className="relative z-10 bg-card rounded-t-[12px] border-t border-border max-h-[85vh] flex flex-col shadow-[var(--shadow-dropdown)]">
            <div className="flex items-center justify-between px-5 py-4 border-b border-border">
              <span className="font-serif text-xl font-medium text-espresso">Filter Products</span>
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                aria-label="Close filter drawer"
                className="w-10 h-10 inline-flex items-center justify-center text-espresso"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto flex-1">{filterPanelContent}</div>
            <div className="p-4 border-t border-border bg-cream/80 flex items-center gap-3">
              <button
                type="button"
                onClick={clearAllFilters}
                className="flex-1 py-2.5 border border-gold text-espresso text-xs font-bold rounded-[4px]"
              >
                Clear All
              </button>
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                className="flex-1 py-2.5 bg-primary text-cream text-xs font-bold rounded-[4px]"
              >
                Show {filteredProducts.length} Results
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
