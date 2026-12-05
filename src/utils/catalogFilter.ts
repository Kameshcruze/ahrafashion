export type SortOption = 'newest' | 'price-asc' | 'price-desc' | 'popularity';

export interface StorefrontProduct {
  id: string;
  name: string;
  slug: string;
  sku: string;
  categoryId: string;
  categorySlug: 'dresses' | 'jewellery';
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
  parentCategory?: 'dresses' | 'jewellery' | 'all';
  selectedSubcategories?: string[];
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

export function filterAndSortProducts(
  products: StorefrontProduct[],
  criteria: ProductFilterCriteria,
): StorefrontProduct[] {
  const {
    parentCategory = 'all',
    selectedSubcategories = [],
    selectedSizes = [],
    selectedColors = [],
    minPrice = 0,
    maxPrice = Infinity,
    onlyNewArrivals = false,
    onlyBestSellers = false,
    searchQuery = '',
    sortBy = 'newest',
  } = criteria;

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const normalizedSubs = new Set(selectedSubcategories.map((s) => s.toLowerCase()));
  const normalizedSizes = new Set(selectedSizes.map((s) => s.toUpperCase()));
  const normalizedColors = new Set(selectedColors.map((c) => c.toLowerCase()));

  const filtered = products.filter((product) => {
    if (!product.isActive) return false;

    if (parentCategory !== 'all' && product.categorySlug !== parentCategory) {
      return false;
    }

    if (onlyNewArrivals && !product.isNewArrival) {
      return false;
    }

    if (onlyBestSellers && !product.isBestSeller) {
      return false;
    }

    if (normalizedSubs.size > 0 && !normalizedSubs.has(product.subcategorySlug.toLowerCase())) {
      return false;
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
  parentCategory: 'dresses' | 'jewellery' | 'all' = 'all',
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const product of products) {
    if (!product.isActive) continue;
    if (parentCategory !== 'all' && product.categorySlug !== parentCategory) continue;
    const key = product.subcategorySlug.toLowerCase();
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return counts;
}
