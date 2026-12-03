import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeSubcategoryCounts,
  filterAndSortProducts,
  getDiscountPercentage,
  getDisplayPrice,
  paginateItems,
  type StorefrontProduct,
} from './catalogFilter';

const sampleProducts: StorefrontProduct[] = [
  {
    id: '1',
    name: 'Lavender Anarkali Set',
    slug: 'lavender-anarkali',
    sku: 'AF-DR-101',
    categoryId: 'cat-d',
    categorySlug: 'dresses',
    categoryName: 'Dresses',
    subcategoryId: 'sub-anarkali',
    subcategorySlug: 'anarkali',
    subcategoryName: 'Anarkali',
    description: 'Embroidered festive anarkali',
    price: 3499,
    discountType: 'flat',
    discountValue: 500,
    salePrice: 2999,
    stock: 10,
    lowStockAlert: 5,
    sizes: ['S', 'M', 'L'],
    colors: ['Lavender', 'Ivory'],
    isActive: true,
    isFeatured: true,
    isNewArrival: true,
    isBestSeller: true,
    createdAt: '2026-11-28T10:00:00Z',
    images: [],
  },
  {
    id: '2',
    name: 'Ivory Cotton Kurti',
    slug: 'ivory-kurti',
    sku: 'AF-DR-102',
    categoryId: 'cat-d',
    categorySlug: 'dresses',
    categoryName: 'Dresses',
    subcategoryId: 'sub-kurti',
    subcategorySlug: 'kurti',
    subcategoryName: 'Kurti',
    description: 'Cotton embroidered kurti',
    price: 1299,
    discountType: null,
    discountValue: null,
    salePrice: null,
    stock: 3,
    lowStockAlert: 5,
    sizes: ['XS', 'M'],
    colors: ['Ivory'],
    isActive: true,
    isFeatured: false,
    isNewArrival: true,
    isBestSeller: false,
    createdAt: '2026-11-29T10:00:00Z',
    images: [],
  },
  {
    id: '3',
    name: 'Temple Jhumka Earrings',
    slug: 'temple-jhumka',
    sku: 'AF-JW-202',
    categoryId: 'cat-j',
    categorySlug: 'jewellery',
    categoryName: 'Jewellery',
    subcategoryId: 'sub-earrings',
    subcategorySlug: 'earrings',
    subcategoryName: 'Earrings',
    description: 'Gold temple jhumka',
    price: 899,
    discountType: 'flat',
    discountValue: 200,
    salePrice: 699,
    stock: 20,
    lowStockAlert: 5,
    sizes: ['Free Size'],
    colors: ['Gold'],
    isActive: true,
    isFeatured: true,
    isNewArrival: false,
    isBestSeller: true,
    createdAt: '2026-11-25T10:00:00Z',
    images: [],
  },
];

test('filterAndSortProducts filters by category, subcategory, size, color, price, and search', () => {
  const dresses = filterAndSortProducts(sampleProducts, { parentCategory: 'dresses' });
  assert.equal(dresses.length, 2);

  const anarkalis = filterAndSortProducts(sampleProducts, {
    parentCategory: 'dresses',
    selectedSubcategories: ['anarkali'],
  });
  assert.equal(anarkalis.length, 1);
  assert.equal(anarkalis[0].slug, 'lavender-anarkali');

  const under1500 = filterAndSortProducts(sampleProducts, {
    minPrice: 499,
    maxPrice: 1500,
  });
  assert.equal(under1500.length, 2);

  const goldSearch = filterAndSortProducts(sampleProducts, { searchQuery: 'jhumka' });
  assert.equal(goldSearch.length, 1);
  assert.equal(goldSearch[0].sku, 'AF-JW-202');

  const sizeXS = filterAndSortProducts(sampleProducts, { selectedSizes: ['XS'] });
  assert.equal(sizeXS.length, 1);
  assert.equal(sizeXS[0].id, '2');
});

test('filterAndSortProducts sorts by newest, price-asc, price-desc, and popularity', () => {
  const asc = filterAndSortProducts(sampleProducts, { sortBy: 'price-asc' });
  assert.deepEqual(
    asc.map((p) => getDisplayPrice(p)),
    [699, 1299, 2999],
  );

  const desc = filterAndSortProducts(sampleProducts, { sortBy: 'price-desc' });
  assert.deepEqual(
    desc.map((p) => getDisplayPrice(p)),
    [2999, 1299, 699],
  );

  const newest = filterAndSortProducts(sampleProducts, { sortBy: 'newest' });
  assert.equal(newest[0].id, '2');

  const popular = filterAndSortProducts(sampleProducts, { sortBy: 'popularity' });
  assert.equal(popular[0].id, '1');
});

test('paginateItems clamps page numbers and slices correctly', () => {
  const page1 = paginateItems([1, 2, 3, 4, 5], 1, 2);
  assert.deepEqual(page1.pageItems, [1, 2]);
  assert.equal(page1.totalPages, 3);

  const overflowPage = paginateItems([1, 2, 3, 4, 5], 99, 2);
  assert.equal(overflowPage.currentPage, 3);
  assert.deepEqual(overflowPage.pageItems, [5]);
});

test('computeSubcategoryCounts and getDiscountPercentage compute accurate numbers', () => {
  const counts = computeSubcategoryCounts(sampleProducts, 'dresses');
  assert.deepEqual(counts, { anarkali: 1, kurti: 1 });

  assert.equal(getDiscountPercentage(3499, 2999), 14);
  assert.equal(getDiscountPercentage(1299, null), null);
});
