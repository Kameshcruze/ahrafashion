export type SortOption = 'newest' | 'price-asc' | 'price-desc' | 'popularity';

export interface StorefrontProduct {
  id: string;
  name: string;
  slug: string;
  sku: string;
  categoryId: string;
  categorySlug: string;
  categoryName: string;
  subcategoryId: string | null;
  subcategorySlug: string;
  subcategoryName: string;
  description: string;
  price: number;
  discountType: 'percent' | 'flat' | null;
  discountValue: number | null;
  salePrice: number | null;
  stock: number;
  lowStockAlert: number;
  hasSizes?: boolean;
  sizes: string[];
  colors: string[];
  isActive: boolean;
  isFeatured: boolean;
  isNewArrival: boolean;
  isBestSeller: boolean;
  createdAt: string;
  images: Array<{
    id: string;
    mediaId: string;
    storagePath: string;
    thumbPath: string | null;
    position: number;
    isMain: boolean;
  }>;
}

export interface ProductFilterCriteria {
  parentCategory?: string;
  parentCategoryId?: string | null;
  selectedSubcategories?: string[];
  selectedSubcategoryIds?: string[];
  selectedSizes?: string[];
  selectedColors?: string[];
  minPrice?: number;
  maxPrice?: number;
  onlyNewArrivals?: boolean;
  onlyBestSellers?: boolean;
  searchQuery?: string;
  sortBy?: SortOption;
}

export function getDisplayPrice(product: Pick<StorefrontProduct, 'price' | 'salePrice'>): number {
  if (product.salePrice !== null && product.salePrice > 0 && product.salePrice < product.price) {
    return product.salePrice;
  }
  return product.price;
}

export function getDiscountPercentage(
  price: number,
  salePrice: number | null,
): number | null {
  if (salePrice === null || salePrice <= 0 || salePrice >= price || price <= 0) {
    return null;
  }
  return Math.round(((price - salePrice) / price) * 100);
}

function matchesCategoryTarget(
  product: StorefrontProduct,
  normalizedSlug: string,
  categoryId?: string | null,
): boolean {
  const catSlug = product.categorySlug.trim().toLowerCase();
  const subSlug = product.subcategorySlug.trim().toLowerCase();
  if (catSlug === normalizedSlug || subSlug === normalizedSlug) {
    return true;
  }
  if (categoryId) {
    return product.categoryId === categoryId || product.subcategoryId === categoryId;
  }
  return false;
}

export function filterAndSortProducts(
  products: StorefrontProduct[],
  criteria: ProductFilterCriteria,
): StorefrontProduct[] {
  const {
    parentCategory = 'all',
    parentCategoryId = null,
    selectedSubcategories = [],
    selectedSubcategoryIds = [],
    selectedSizes = [],
    selectedColors = [],
    minPrice = 0,
    maxPrice = Infinity,
    onlyNewArrivals = false,
    onlyBestSellers = false,
    searchQuery = '',
    sortBy = 'newest',
  } = criteria;

  const normalizedParent = parentCategory.trim().toLowerCase() || 'all';
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const normalizedSubs = new Set(
    selectedSubcategories.map((s) => s.trim().toLowerCase()).filter(Boolean),
  );
  const normalizedSubIds = new Set(selectedSubcategoryIds.filter(Boolean));
  const normalizedSizes = new Set(selectedSizes.map((s) => s.toUpperCase()));
  const normalizedColors = new Set(selectedColors.map((c) => c.toLowerCase()));

  const filtered = products.filter((product) => {
    if (!product.isActive) return false;

    if (
      normalizedParent !== 'all' &&
      !matchesCategoryTarget(product, normalizedParent, parentCategoryId)
    ) {
      return false;
    }

    if (onlyNewArrivals && !product.isNewArrival) {
      return false;
    }

    if (onlyBestSellers && !product.isBestSeller) {
      return false;
    }

    if (normalizedSubs.size > 0 || normalizedSubIds.size > 0) {
      const catSlug = product.categorySlug.trim().toLowerCase();
      const subSlug = product.subcategorySlug.trim().toLowerCase();
      const matchesSlug = normalizedSubs.has(subSlug) || normalizedSubs.has(catSlug);
      const matchesId =
        normalizedSubIds.size > 0 &&
        (normalizedSubIds.has(product.categoryId) ||
          (product.subcategoryId !== null && normalizedSubIds.has(product.subcategoryId)));
      if (!matchesSlug && !matchesId) {
        return false;
      }
    }

    if (normalizedSizes.size > 0) {
      const hasSize = product.sizes.some((size) => normalizedSizes.has(size.toUpperCase()));
      if (!hasSize) return false;
    }

    if (normalizedColors.size > 0) {
      const hasColor = product.colors.some((color) =>
        normalizedColors.has(color.toLowerCase()),
      );
      if (!hasColor) return false;
    }

    const effectivePrice = getDisplayPrice(product);
    if (effectivePrice < minPrice || effectivePrice > maxPrice) {
      return false;
    }

    if (normalizedQuery) {
      const haystack = [
        product.name,
        product.sku,
        product.categoryName,
        product.subcategoryName,
        product.description,
        ...product.colors,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(normalizedQuery)) {
        return false;
      }
    }

    return true;
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    switch (sortBy) {
      case 'price-asc':
        return getDisplayPrice(a) - getDisplayPrice(b);
      case 'price-desc':
        return getDisplayPrice(b) - getDisplayPrice(a);
      case 'popularity': {
        const scoreA = (a.isBestSeller ? 4 : 0) + (a.isFeatured ? 2 : 0) + (a.isNewArrival ? 1 : 0);
        const scoreB = (b.isBestSeller ? 4 : 0) + (b.isFeatured ? 2 : 0) + (b.isNewArrival ? 1 : 0);
        if (scoreB !== scoreA) return scoreB - scoreA;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      case 'newest':
      default:
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    }
  });

  return sorted;
}

export function paginateItems<T>(
  items: T[],
  page: number,
  pageSize: number,
): {
  pageItems: T[];
  currentPage: number;
  totalPages: number;
  totalItems: number;
} {
  const safeSize = Math.max(1, pageSize);
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safeSize));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const start = (currentPage - 1) * safeSize;

  return {
    pageItems: items.slice(start, start + safeSize),
    currentPage,
    totalPages,
    totalItems,
  };
}

export function computeSubcategoryCounts(
  products: StorefrontProduct[],
  parentCategory: string = 'all',
  parentCategoryId: string | null = null,
): Record<string, number> {
  const counts: Record<string, number> = {};
  const normalizedParent = parentCategory.trim().toLowerCase() || 'all';
  for (const product of products) {
    if (!product.isActive) continue;
    if (
      normalizedParent !== 'all' &&
      !matchesCategoryTarget(product, normalizedParent, parentCategoryId)
    ) {
      continue;
    }
    const subKey = product.subcategorySlug.trim().toLowerCase();
    const catKey = product.categorySlug.trim().toLowerCase();
    if (subKey) {
      counts[subKey] = (counts[subKey] ?? 0) + 1;
    }
    if (normalizedParent === 'all' && catKey && catKey !== subKey) {
      counts[catKey] = (counts[catKey] ?? 0) + 1;
    }
  }
  return counts;
}

export function getListingSidebarCategories<
  T extends { id: string; slug: string; parentId: string | null; parentSlug?: string | null },
>(categories: T[], parentCategory: string = 'all', activeCategoryId: string | null = null): T[] {
  const normalizedParent = parentCategory.trim().toLowerCase() || 'all';
  if (normalizedParent !== 'all') {
    return categories.filter((c) => {
      if (!c.parentId) return false;
      return (
        c.parentSlug?.trim().toLowerCase() === normalizedParent ||
        (activeCategoryId !== null && c.parentId === activeCategoryId)
      );
    });
  }

  const parentIdsWithChildren = new Set<string>();
  for (const c of categories) {
    if (c.parentId) parentIdsWithChildren.add(c.parentId);
  }

  return categories.filter((c) => {
    const slug = c.slug.trim().toLowerCase();
    if (slug === 'dresses' || c.parentSlug?.trim().toLowerCase() === 'dresses') {
      return false;
    }
    if (c.parentId) return true;
    return !parentIdsWithChildren.has(c.id);
  });
}

export interface HomeCategoryInput {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  mediaPath: string | null;
  sortOrder: number;
}

export interface HomeCategoryTile {
  key: string;
  title: string;
  to: string;
  storagePath: string | null;
  tone: 'lavender' | 'gold' | 'cream' | 'plum';
}

export interface HomeFeaturedTab {
  key: string;
  label: string;
  kind: 'all' | 'category' | 'new-arrivals';
  categoryId?: string;
  categorySlug?: string;
}

const TILE_TONES: Array<'lavender' | 'gold' | 'cream' | 'plum'> = [
  'lavender',
  'gold',
  'cream',
  'plum',
];

export function getCategoryRoutePath(slug: string): string {
  const clean = slug.trim().toLowerCase();
  if (clean === 'dresses') return '/dresses';
  if (clean === 'jewellery') return '/jewellery';
  return `/category/${encodeURIComponent(clean)}`;
}

export function buildHomeCategoryTiles(
  categories: HomeCategoryInput[],
  products: StorefrontProduct[],
): HomeCategoryTile[] {
  const topCategories = categories
    .filter((c) => !c.parentId)
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const categoryTiles: HomeCategoryTile[] = topCategories.map((cat, idx) => {
    const slugLower = cat.slug.trim().toLowerCase();
    const fallbackProductImage =
      products.find(
        (p) =>
          (p.categoryId === cat.id || p.categorySlug.toLowerCase() === slugLower) &&
          p.images[0]?.storagePath,
      )?.images[0]?.storagePath ?? null;

    return {
      key: `cat-${cat.id}`,
      title: cat.name,
      to: getCategoryRoutePath(cat.slug),
      storagePath: cat.mediaPath || fallbackProductImage,
      tone: TILE_TONES[idx % TILE_TONES.length],
    };
  });

  const anyProductImages = products
    .map((p) => p.images[0]?.storagePath)
    .filter((path): path is string => Boolean(path));
  const anyCategoryImages = topCategories
    .map((c) => c.mediaPath)
    .filter((path): path is string => Boolean(path));

  const newArrivalImage =
    products.find((p) => p.isNewArrival && p.images[0]?.storagePath)?.images[0]?.storagePath ??
    anyProductImages[0] ??
    anyCategoryImages[0] ??
    null;

  const bestSellerImage =
    products.find((p) => p.isBestSeller && p.images[0]?.storagePath)?.images[0]?.storagePath ??
    products.find(
      (p) =>
        p.isFeatured &&
        p.images[0]?.storagePath &&
        p.images[0].storagePath !== newArrivalImage,
    )?.images[0]?.storagePath ??
    anyProductImages.find((path) => path !== newArrivalImage) ??
    anyProductImages[0] ??
    anyCategoryImages.find((path) => path !== newArrivalImage) ??
    anyCategoryImages[0] ??
    null;

  return [
    ...categoryTiles,
    {
      key: 'new-arrivals',
      title: 'New Arrivals',
      to: '/new-arrivals',
      storagePath: newArrivalImage,
      tone: 'cream',
    },
    {
      key: 'best-sellers',
      title: 'Bestsellers',
      to: '/best-sellers',
      storagePath: bestSellerImage,
      tone: 'plum',
    },
  ];
}

export const MAX_MOBILE_CATEGORIES_PER_VIEW = 4;
export const MAX_DESKTOP_CATEGORIES_PER_VIEW = 6;

export interface CategoryRowLayout {
  totalCount: number;
  mobileVisibleSlots: number;
  desktopVisibleSlots: number;
  mobileSwipeable: boolean;
  desktopSwipeable: boolean;
  mobilePageCount: number;
  desktopPageCount: number;
}

/**
 * Computes responsive single-row slot counts and swipeability for "Shop by Category":
 * - Always single row (never wraps)
 * - Max 4 visible per view on mobile/tablet (swipeable when > 4)
 * - Max 6 visible per view on desktop (swipeable when > 6)
 */
export function computeCategoryRowLayout(count: number): CategoryRowLayout {
  const totalCount = Math.max(0, Math.floor(Number.isFinite(count) ? count : 0));
  const mobileVisibleSlots = Math.min(Math.max(totalCount, 1), MAX_MOBILE_CATEGORIES_PER_VIEW);
  const desktopVisibleSlots = Math.min(Math.max(totalCount, 1), MAX_DESKTOP_CATEGORIES_PER_VIEW);
  return {
    totalCount,
    mobileVisibleSlots,
    desktopVisibleSlots,
    mobileSwipeable: totalCount > MAX_MOBILE_CATEGORIES_PER_VIEW,
    desktopSwipeable: totalCount > MAX_DESKTOP_CATEGORIES_PER_VIEW,
    mobilePageCount: Math.max(1, Math.ceil(totalCount / MAX_MOBILE_CATEGORIES_PER_VIEW)),
    desktopPageCount: Math.max(1, Math.ceil(totalCount / MAX_DESKTOP_CATEGORIES_PER_VIEW)),
  };
}

export function buildHomeFeaturedTabs(categories: HomeCategoryInput[]): HomeFeaturedTab[] {
  const topCategories = categories
    .filter((c) => !c.parentId)
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder);

  return [
    { key: 'all', label: 'All', kind: 'all' },
    ...topCategories.map((cat) => ({
      key: `cat:${cat.slug.trim().toLowerCase()}`,
      label: cat.name,
      kind: 'category' as const,
      categoryId: cat.id,
      categorySlug: cat.slug.trim().toLowerCase(),
    })),
    { key: 'new-arrivals', label: 'New Arrivals', kind: 'new-arrivals' },
  ];
}

export function selectFeaturedTabProducts(
  products: StorefrontProduct[],
  tabs: HomeFeaturedTab[],
  activeTabKey: string,
  limit = 5,
): StorefrontProduct[] {
  const activeTab = tabs.find((t) => t.key === activeTabKey) ?? tabs[0];
  if (!activeTab) return products.slice(0, limit);

  if (activeTab.kind === 'category') {
    const slugLower = (activeTab.categorySlug ?? '').toLowerCase();
    return products
      .filter(
        (p) =>
          (activeTab.categoryId && p.categoryId === activeTab.categoryId) ||
          p.categorySlug.toLowerCase() === slugLower,
      )
      .slice(0, limit);
  }

  if (activeTab.kind === 'new-arrivals') {
    return products.filter((p) => p.isNewArrival).slice(0, limit);
  }

  // "All" tab: interleave across all categories present in the featured/bestseller pool
  const pool = products.filter((p) => p.isFeatured || p.isBestSeller);
  const source = pool.length > 0 ? pool : products;

  const grouped = new Map<string, StorefrontProduct[]>();
  for (const tab of tabs) {
    if (tab.kind === 'category' && tab.categorySlug) {
      grouped.set(tab.categorySlug, []);
    }
  }
  for (const p of source) {
    const key = p.categorySlug.toLowerCase();
    const bucket = grouped.get(key) ?? [];
    bucket.push(p);
    grouped.set(key, bucket);
  }

  const buckets = Array.from(grouped.values()).filter((b) => b.length > 0);
  const mixed: StorefrontProduct[] = [];
  const maxLen = buckets.reduce((max, b) => Math.max(max, b.length), 0);
  for (let i = 0; i < maxLen && mixed.length < limit; i += 1) {
    for (const bucket of buckets) {
      if (bucket[i] && mixed.length < limit) {
        mixed.push(bucket[i]);
      }
    }
  }
  return mixed;
}

export interface JewelleryDropdownCategoryInput {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  parentSlug?: string | null;
  sortOrder: number;
}

export interface JewelleryDropdownNavItem {
  label: string;
  to: string;
  description?: string;
}

/**
 * Builds the Jewellery navigation dropdown solely from currently available active categories:
 * - active subcategories under the "jewellery" parent (linking to /jewellery/:slug)
 * - plus any active custom top-level categories other than "dresses" and "jewellery" (linking to /category/:slug)
 */
export function buildJewelleryDropdownItems(
  categories: JewelleryDropdownCategoryInput[],
): JewelleryDropdownNavItem[] {
  const sorted = [...categories].sort((a, b) => a.sortOrder - b.sortOrder);
  const jewelleryParent = sorted.find(
    (c) => !c.parentId && c.slug.trim().toLowerCase() === 'jewellery',
  );

  const items: JewelleryDropdownNavItem[] = [];
  const seenSlugs = new Set<string>();

  for (const cat of sorted) {
    if (!cat.parentId) continue;
    const isUnderJewellery =
      cat.parentSlug?.trim().toLowerCase() === 'jewellery' ||
      (jewelleryParent !== undefined && cat.parentId === jewelleryParent.id);
    if (!isUnderJewellery) continue;
    const cleanSlug = cat.slug.trim().toLowerCase();
    if (!cleanSlug || seenSlugs.has(cleanSlug)) continue;
    seenSlugs.add(cleanSlug);
    items.push({
      label: cat.name,
      to: `/jewellery/${encodeURIComponent(cleanSlug)}`,
    });
  }

  for (const cat of sorted) {
    if (cat.parentId) continue;
    const cleanSlug = cat.slug.trim().toLowerCase();
    if (!cleanSlug || cleanSlug === 'dresses' || cleanSlug === 'jewellery') continue;
    if (seenSlugs.has(cleanSlug)) continue;
    seenSlugs.add(cleanSlug);
    items.push({
      label: cat.name,
      to: getCategoryRoutePath(cleanSlug),
    });
  }

  return items;
}


