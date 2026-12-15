import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildHomeCategoryTiles,
  buildHomeFeaturedTabs,
  buildJewelleryDropdownItems,
  computeCategoryRowLayout,
  computeSubcategoryCounts,
  filterAndSortProducts,
  getDiscountPercentage,
  getDisplayPrice,
  getListingSidebarCategories,
  paginateItems,
  selectFeaturedTabProducts,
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

test('buildHomeCategoryTiles uses created top-level category images plus New Arrivals and Bestsellers', () => {
  const categories = [
    { id: 'cat-d', name: 'Dresses', slug: 'dresses', parentId: null, mediaPath: 'categories/dresses.webp', sortOrder: 1 },
    { id: 'cat-j', name: 'Jewellery', slug: 'jewellery', parentId: null, mediaPath: 'categories/jewellery.webp', sortOrder: 2 },
    { id: 'cat-s', name: 'Sarees', slug: 'sarees', parentId: null, mediaPath: 'categories/sarees-custom.webp', sortOrder: 3 },
    { id: 'sub-1', name: 'Silk Sarees', slug: 'silk-sarees', parentId: 'cat-s', mediaPath: 'categories/sub.webp', sortOrder: 1 },
  ];

  const tiles = buildHomeCategoryTiles(categories, sampleProducts);
  assert.deepEqual(
    tiles.map((t) => ({ title: t.title, to: t.to })),
    [
      { title: 'Dresses', to: '/dresses' },
      { title: 'Jewellery', to: '/jewellery' },
      { title: 'Sarees', to: '/category/sarees' },
      { title: 'New Arrivals', to: '/new-arrivals' },
      { title: 'Bestsellers', to: '/best-sellers' },
    ],
  );
  assert.equal(tiles[0].storagePath, 'categories/dresses.webp');
  assert.equal(tiles[2].storagePath, 'categories/sarees-custom.webp');
});

test('buildHomeFeaturedTabs and selectFeaturedTabProducts isolate custom categories from Dresses', () => {
  const categories = [
    { id: 'cat-d', name: 'Dresses', slug: 'dresses', parentId: null, mediaPath: null, sortOrder: 1 },
    { id: 'cat-j', name: 'Jewellery', slug: 'jewellery', parentId: null, mediaPath: null, sortOrder: 2 },
    { id: 'cat-s', name: 'Sarees', slug: 'sarees', parentId: null, mediaPath: 'categories/sarees.webp', sortOrder: 3 },
  ];
  const sareeProduct: StorefrontProduct = {
    ...sampleProducts[0],
    id: '4',
    name: 'Kanjivaram Silk Saree',
    slug: 'kanjivaram-silk-saree',
    sku: 'AF-SR-301',
    categoryId: 'cat-s',
    categorySlug: 'sarees',
    categoryName: 'Sarees',
    subcategoryId: null,
    subcategorySlug: 'sarees',
    subcategoryName: 'Sarees',
    isFeatured: true,
  };
  const allProducts = [...sampleProducts, sareeProduct];
  const tabs = buildHomeFeaturedTabs(categories);

  assert.deepEqual(
    tabs.map((t) => t.label),
    ['All', 'Dresses', 'Jewellery', 'Sarees', 'New Arrivals'],
  );

  const dressesTabProducts = selectFeaturedTabProducts(allProducts, tabs, 'cat:dresses', 5);
  assert.equal(dressesTabProducts.some((p) => p.id === '4'), false);

  const sareesTabProducts = selectFeaturedTabProducts(allProducts, tabs, 'cat:sarees', 5);
  assert.deepEqual(sareesTabProducts.map((p) => p.id), ['4']);

  const allTabProducts = selectFeaturedTabProducts(allProducts, tabs, 'all', 5);
  assert.equal(allTabProducts.some((p) => p.id === '4'), true);
});

test('buildJewelleryDropdownItems only lists available categories from top-level custom categories or jewellery subcategories', () => {
  // Custom top-level categories only (e.g. Necklace, Necklace 1)
  const topLevelOnly = buildJewelleryDropdownItems([
    { id: 'c2', name: 'Necklace 1', slug: 'necklace1', parentId: null, parentSlug: null, sortOrder: 2 },
    { id: 'c1', name: 'Necklace', slug: 'necklace', parentId: null, parentSlug: null, sortOrder: 1 },
  ]);
  assert.deepEqual(topLevelOnly, [
    { label: 'Necklace', to: '/category/necklace' },
    { label: 'Necklace 1', to: '/category/necklace1' },
  ]);

  // Jewellery parent + subcategories + Dresses excluded
  const withSubcats = buildJewelleryDropdownItems([
    { id: 'd0', name: 'Dresses', slug: 'dresses', parentId: null, parentSlug: null, sortOrder: 1 },
    { id: 'd1', name: 'Anarkali', slug: 'anarkali', parentId: 'd0', parentSlug: 'dresses', sortOrder: 1 },
    { id: 'j0', name: 'Jewellery', slug: 'jewellery', parentId: null, parentSlug: null, sortOrder: 2 },
    { id: 'j1', name: 'Necklaces', slug: 'necklaces', parentId: 'j0', parentSlug: 'jewellery', sortOrder: 1 },
    { id: 'j2', name: 'Bangles', slug: 'bangles', parentId: 'j0', parentSlug: 'jewellery', sortOrder: 2 },
  ]);
  assert.deepEqual(withSubcats, [
    { label: 'Necklaces', to: '/jewellery/necklaces' },
    { label: 'Bangles', to: '/jewellery/bangles' },
  ]);

  // Empty categories -> empty dropdown
  assert.deepEqual(buildJewelleryDropdownItems([]), []);
});

test('buildHomeCategoryTiles falls back to real product/category images instead of missing seed files', () => {
  // While loading (empty arrays), returns null storagePath rather than non-existent seed files
  const loadingTiles = buildHomeCategoryTiles([], []);
  assert.equal(loadingTiles[0].storagePath, null);
  assert.equal(loadingTiles[1].storagePath, null);

  // When products exist without isBestSeller/isNewArrival flags, uses their real uploaded images
  const customCategories = [
    { id: 'c1', name: 'Necklace', slug: 'necklace', parentId: null, mediaPath: 'categories/necklace.webp', sortOrder: 1 },
  ];
  const customProducts: StorefrontProduct[] = [
    {
      ...sampleProducts[2],
      id: 'p1',
      categoryId: 'c1',
      categorySlug: 'necklace',
      isNewArrival: false,
      isBestSeller: false,
      isFeatured: false,
      images: [{ id: 'i1', mediaId: 'm1', storagePath: 'products/live-necklace-1.webp', thumbPath: null, position: 0, isMain: true }],
    },
    {
      ...sampleProducts[2],
      id: 'p2',
      categoryId: 'c1',
      categorySlug: 'necklace',
      isNewArrival: false,
      isBestSeller: false,
      isFeatured: false,
      images: [{ id: 'i2', mediaId: 'm2', storagePath: 'products/live-necklace-2.webp', thumbPath: null, position: 0, isMain: true }],
    },
  ];

  const tiles = buildHomeCategoryTiles(customCategories, customProducts);
  assert.equal(tiles[0].storagePath, 'categories/necklace.webp');
  assert.equal(tiles[1].storagePath, 'products/live-necklace-1.webp');
  assert.equal(tiles[2].storagePath, 'products/live-necklace-2.webp');
});

test('filterAndSortProducts includes items below ₹499 and above ₹4,999 by default and matches top-level or subcategory necklace routes', () => {
  const catalog: StorefrontProduct[] = [
    {
      ...sampleProducts[2],
      id: 'n-low',
      name: 'Butterfly Pearl Necklace',
      slug: 'butterfly-pearl-necklace',
      categoryId: 'cat-necklace',
      categorySlug: 'necklace',
      categoryName: 'Necklace',
      subcategoryId: null,
      subcategorySlug: 'necklace',
      subcategoryName: 'Necklace',
      price: 299,
      salePrice: null,
    },
    {
      ...sampleProducts[2],
      id: 'n-sub',
      name: 'Kundan Choker Necklace',
      slug: 'kundan-choker-necklace',
      categoryId: 'cat-jewellery',
      categorySlug: 'jewellery',
      categoryName: 'Jewellery',
      subcategoryId: 'sub-necklace',
      subcategorySlug: 'necklace',
      subcategoryName: 'Necklace',
      price: 5999,
      salePrice: null,
    },
    {
      ...sampleProducts[2],
      id: 'n-id-only',
      name: 'Unjoined Category Necklace',
      slug: 'unjoined-category-necklace',
      categoryId: 'cat-necklace',
      categorySlug: 'uncategorized',
      categoryName: 'Collection',
      subcategoryId: null,
      subcategorySlug: 'uncategorized',
      subcategoryName: 'Collection',
      price: 450,
      salePrice: null,
    },
    {
      ...sampleProducts[2],
      id: 'e-1',
      name: 'Stud Earrings',
      slug: 'stud-earrings',
      categoryId: 'cat-earrings',
      categorySlug: 'earrings',
      categoryName: 'Earrings',
      subcategoryId: null,
      subcategorySlug: 'earrings',
      subcategoryName: 'Earrings',
      price: 199,
      salePrice: null,
    },
  ];

  // Collections default (minPrice 0, maxPrice Infinity) returns all 4 items including <499 and >4999
  const collections = filterAndSortProducts(catalog, {
    parentCategory: 'all',
    minPrice: 0,
    maxPrice: Infinity,
  });
  assert.equal(collections.length, 4);

  // /category/necklace matches top-level categorySlug, subcategorySlug, and parentCategoryId fallback
  const categoryNecklace = filterAndSortProducts(catalog, {
    parentCategory: 'necklace',
    parentCategoryId: 'cat-necklace',
    minPrice: 0,
    maxPrice: Infinity,
  });
  assert.deepEqual(
    categoryNecklace.map((p) => p.id).sort(),
    ['n-id-only', 'n-low', 'n-sub'],
  );

  // /jewellery/necklace (parentCategory 'all', selectedSubcategories ['necklace']) matches all 3 too
  const jewelleryNecklace = filterAndSortProducts(catalog, {
    parentCategory: 'all',
    selectedSubcategories: ['necklace'],
    selectedSubcategoryIds: ['cat-necklace', 'sub-necklace'],
    minPrice: 0,
    maxPrice: Infinity,
  });
  assert.deepEqual(
    jewelleryNecklace.map((p) => p.id).sort(),
    ['n-id-only', 'n-low', 'n-sub'],
  );

  // Sidebar categories on Collections include childless top-level categories like Necklace
  const sidebar = getListingSidebarCategories(
    [
      { id: 'cat-necklace', name: 'Necklace', slug: 'necklace', parentId: null, parentSlug: null },
      { id: 'cat-earrings', name: 'Earrings', slug: 'earrings', parentId: null, parentSlug: null },
    ],
    'all',
  );
  assert.deepEqual(
    sidebar.map((c) => c.slug),
    ['necklace', 'earrings'],
  );

  const counts = computeSubcategoryCounts(catalog, 'all');
  assert.equal(counts.necklace, 2);
  assert.equal(counts.earrings, 1);
});

test('computeCategoryRowLayout caps single-row views at 4 on mobile/tablet and 6 on desktop before swiping', () => {
  // 3 items: fits in 1 view on both mobile and desktop
  const three = computeCategoryRowLayout(3);
  assert.equal(three.mobileVisibleSlots, 3);
  assert.equal(three.desktopVisibleSlots, 3);
  assert.equal(three.mobileSwipeable, false);
  assert.equal(three.desktopSwipeable, false);

  // 4 items: fits in 1 row on both mobile (max 4) and desktop (max 6)
  const four = computeCategoryRowLayout(4);
  assert.equal(four.mobileVisibleSlots, 4);
  assert.equal(four.desktopVisibleSlots, 4);
  assert.equal(four.mobileSwipeable, false);
  assert.equal(four.desktopSwipeable, false);

  // 5 items: swipeable on mobile (> 4), fits in single row on desktop (<= 6)
  const five = computeCategoryRowLayout(5);
  assert.equal(five.mobileVisibleSlots, 4);
  assert.equal(five.desktopVisibleSlots, 5);
  assert.equal(five.mobileSwipeable, true);
  assert.equal(five.desktopSwipeable, false);
  assert.equal(five.mobilePageCount, 2);
  assert.equal(five.desktopPageCount, 1);

  // 6 items: swipeable on mobile (> 4), max 6 fits on desktop (<= 6)
  const six = computeCategoryRowLayout(6);
  assert.equal(six.mobileVisibleSlots, 4);
  assert.equal(six.desktopVisibleSlots, 6);
  assert.equal(six.mobileSwipeable, true);
  assert.equal(six.desktopSwipeable, false);

  // 7 items: swipeable on both mobile (> 4) and desktop (> 6)
  const seven = computeCategoryRowLayout(7);
  assert.equal(seven.mobileVisibleSlots, 4);
  assert.equal(seven.desktopVisibleSlots, 6);
  assert.equal(seven.mobileSwipeable, true);
  assert.equal(seven.desktopSwipeable, true);
  assert.equal(seven.mobilePageCount, 2);
  assert.equal(seven.desktopPageCount, 2);
});
