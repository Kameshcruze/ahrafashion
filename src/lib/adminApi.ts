import { isSupabaseConfigured, supabase } from './supabase';
import type {
  AdminCustomerSummary,
  AdminDashboardStats,
  AdminLoginResult,
  AdminReportsResult,
  DbBanner,
  DbCategory,
  DbCoupon,
  DbHeroSlide,
  DbMessage,
  DbOrder,
  DbOrderItem,
  DbPolicy,
  DbProduct,
  DbShippingZone,
  OrderStatus,
  PaymentStatus,
  SignUploadResponse,
  UploadFolder,
} from '../types/database';
import {
  SEED_CATEGORIES,
  SEED_HERO_SLIDES,
  SEED_JEWELLERY_BANNER,
  SEED_POLICIES,
  SEED_PRODUCTS,
  SEED_PUBLIC_SETTINGS,
  SEED_SHIPPING_ZONES,
} from '../data/seedCatalog';
import { calculateAutoSalePrice, slugifyText } from '../utils/adminHelpers';
import { classifyAdminLoginError, toFriendlyErrorMessage } from '../utils/friendlyErrors';
import {
  encodeHeroMobileMeta,
  HERO_CAROUSEL_BANNER_KEY,
  normalizeHeroSlideIntervalSeconds,
  parseHeroMobileMeta,
  resolveHeroSlideTitle,
  sanitizeSlideNavigationLink,
} from '../utils/heroCarousel';
import {
  CATEGORY_DELIVERY_BANNER_KEY,
  encodeCategoryDeliveryMap,
  normalizeDeliveryCharge,
  parseCategoryDeliveryMap,
} from '../utils/checkout';
import {
  extractEdgeFunctionError,
  logUploadStageError,
  sanitizeSignedStoragePath,
  UPLOAD_STAGE_LABELS,
  UploadStageError,
  type UploadErrorDetails,
  type UploadStageResult,
} from './imageUploadPipeline';

export const ADMIN_SESSION_STORAGE_KEY = 'ahra_admin_session_v1';
export const ADMIN_SESSION_EXPIRED_EVENT = 'ahra:admin-session-expired';
const PREVIEW_ORDERS_SYNC_KEY = 'ahra_preview_orders_v1';
const PREVIEW_STOCK_SYNC_KEY = 'ahra_preview_stock_v1';
const PREVIEW_CATEGORIES_SYNC_KEY = 'ahra_preview_categories_v1';
const UUID_TOKEN_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class AdminSessionExpiredError extends Error {
  constructor(message = 'Your admin session has expired. Please sign in again.') {
    super(message);
    this.name = 'AdminSessionExpiredError';
  }
}

export interface AdminProductImageRow {
  id: string;
  media_id: string;
  position: number;
  is_main: boolean;
  storage_path: string;
  thumb_path: string | null;
  preview_url?: string | null;
}

export interface AdminProductRow extends DbProduct {
  category_name: string | null;
  subcategory_name: string | null;
  images: AdminProductImageRow[];
}

export interface AdminOrderListItem {
  id: string;
  order_code: string;
  customer_name: string;
  phone: string;
  email: string;
  city: string;
  state: string;
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  status: OrderStatus;
  payment_method: string;
  payment_status: PaymentStatus;
  upi_reference: string | null;
  tracking_number: string | null;
  stock_deducted: boolean;
  created_at: string;
  item_count: number;
}

export interface AdminOrderDetail extends DbOrder {
  items: DbOrderItem[];
}

export interface AdminCategoryRow extends DbCategory {
  storage_path: string | null;
  thumb_path: string | null;
  preview_url?: string | null;
}

export interface AdminHeroSlideRow extends DbHeroSlide {
  storage_path: string | null;
  preview_url?: string | null;
  mobile_media_id?: string | null;
  mobile_storage_path?: string | null;
  mobile_preview_url?: string | null;
}

export interface AdminBannerRow extends DbBanner {
  storage_path: string | null;
  preview_url?: string | null;
}

export interface AdminAllSettings {
  whatsapp_number: string;
  email: string;
  instagram: string;
  upi_id: string;
  upi_qr_media_id: string | null;
  upi_qr_storage_path?: string | null;
  upi_qr_preview_url?: string | null;
  free_delivery_enabled: boolean;
  free_delivery_threshold: number;
  cod_enabled: boolean;
  upi_enabled: boolean;
  hero_slide_interval_seconds: number;
}

export interface RegisteredMediaItem {
  media_id: string;
  storage_path: string;
  thumb_path: string | null;
  width: number;
  height: number;
  size_bytes: number;
  preview_url?: string | null;
}

function isAuthErrorMessage(message: string, code?: string): boolean {
  const lower = (message || '').toLowerCase();
  return (
    code === '42501' ||
    lower.includes('invalid or expired admin session') ||
    lower.includes('unauthorized') ||
    lower.includes('session token')
  );
}

function handleSupabaseRpcError(error: { message?: string; code?: string }): never {
  const msg = error.message || '';
  if (isAuthErrorMessage(msg, error.code)) {
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
      window.dispatchEvent(new CustomEvent(ADMIN_SESSION_EXPIRED_EVENT));
    }
    throw new AdminSessionExpiredError();
  }
  throw new Error(toFriendlyErrorMessage(msg, 'Something went wrong. Please try again.'));
}

// ============================================================================
// PREVIEW-MODE IN-MEMORY STORE (Used ONLY when Supabase env vars are not set)
// ============================================================================

interface PreviewMediaRecord {
  id: string;
  storage_path: string;
  thumb_path: string | null;
  preview_url: string | null;
}

interface PreviewAdminStore {
  password: string;
  failedAttempts: number[];
  activeTokens: Set<string>;
  media: Map<string, PreviewMediaRecord>;
  categories: AdminCategoryRow[];
  products: AdminProductRow[];
  orders: AdminOrderDetail[];
  coupons: DbCoupon[];
  shippingZones: DbShippingZone[];
  settings: AdminAllSettings;
  policies: DbPolicy[];
  heroSlides: AdminHeroSlideRow[];
  banners: AdminBannerRow[];
  messages: DbMessage[];
}

function createDaysAgoIso(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString();
}

function initPreviewStore(): PreviewAdminStore {
  const mediaMap = new Map<string, PreviewMediaRecord>();

  const categories: AdminCategoryRow[] = SEED_CATEGORIES.map((c, idx) => {
    const mid = `11000000-0000-4000-8000-${String(idx + 1).padStart(12, '0')}`;
    if (c.mediaPath) {
      mediaMap.set(mid, { id: mid, storage_path: c.mediaPath, thumb_path: null, preview_url: null });
    }
    return {
      id: c.id,
      name: c.name,
      slug: c.slug,
      parent_id: c.parentId,
      media_id: c.mediaPath ? mid : null,
      sort_order: c.sortOrder,
      delivery_charge: normalizeDeliveryCharge(c.deliveryCharge),
      is_active: true,
      created_at: createDaysAgoIso(60),
      storage_path: c.mediaPath,
      thumb_path: null,
    };
  });

  const products: AdminProductRow[] = SEED_PRODUCTS.map((p) => {
    const imgs: AdminProductImageRow[] = p.images.map((im) => {
      mediaMap.set(im.mediaId, {
        id: im.mediaId,
        storage_path: im.storagePath,
        thumb_path: im.thumbPath,
        preview_url: null,
      });
      return {
        id: im.id,
        media_id: im.mediaId,
        position: im.position,
        is_main: im.isMain,
        storage_path: im.storagePath,
        thumb_path: im.thumbPath,
      };
    });

    return {
      id: p.id,
      name: p.name,
      slug: p.slug,
      sku: p.sku,
      category_id: p.categoryId,
      subcategory_id: p.subcategoryId,
      description: p.description,
      price: p.price,
      discount_type: p.discountType,
      discount_value: p.discountValue,
      sale_price: p.salePrice,
      stock: p.stock,
      low_stock_alert: p.lowStockAlert,
      sizes: [...p.sizes],
      colors: [...p.colors],
      is_active: p.isActive,
      is_featured: p.isFeatured,
      is_new_arrival: p.isNewArrival,
      is_best_seller: p.isBestSeller,
      created_at: p.createdAt,
      updated_at: p.createdAt,
      category_name: p.categoryName,
      subcategory_name: p.subcategoryName,
      images: imgs,
    };
  });

  const orders: AdminOrderDetail[] = [
    {
      id: '90000000-0000-4000-8000-000000000001',
      order_code: 'AHRA258746',
      customer_name: 'Neha Sharma',
      phone: '9840123456',
      email: 'neha.sharma@example.com',
      address: '14, Cathedral Road, Gopalapuram',
      city: 'Chennai',
      state: 'Tamil Nadu',
      pincode: '600086',
      subtotal: 2999,
      discount: 0,
      shipping: 0,
      total: 2999,
      coupon_code: null,
      status: 'Pending Payment',
      payment_method: 'UPI (via WhatsApp)',
      payment_status: 'Unpaid',
      upi_reference: null,
      tracking_number: null,
      notes: 'Requested gift wrap on WhatsApp',
      stock_deducted: false,
      created_at: createDaysAgoIso(0),
      items: [
        {
          id: 'oi-1',
          order_id: '90000000-0000-4000-8000-000000000001',
          product_id: products[0]?.id ?? null,
          name_snapshot: products[0]?.name ?? 'Royal Kundan Necklace Set',
          sku_snapshot: products[0]?.sku ?? 'AF-JW-201',
          size: 'Free Size',
          qty: 1,
          unit_price: 1499,
          image_path_snapshot: products[0]?.images[0]?.storage_path ?? null,
        },
      ],
    },
    {
      id: '90000000-0000-4000-8000-000000000002',
      order_code: 'AHRA258744',
      customer_name: 'Divya Krishnan',
      phone: '9884512390',
      email: 'divya.k@example.com',
      address: '42, Race Course Road',
      city: 'Coimbatore',
      state: 'Tamil Nadu',
      pincode: '641018',
      subtotal: 1499,
      discount: 0,
      shipping: 0,
      total: 1499,
      coupon_code: null,
      status: 'Processing',
      payment_method: 'UPI (via WhatsApp)',
      payment_status: 'Paid',
      upi_reference: 'UTR432198765401',
      tracking_number: null,
      notes: null,
      stock_deducted: true,
      created_at: createDaysAgoIso(2),
      items: [
        {
          id: 'oi-2',
          order_id: '90000000-0000-4000-8000-000000000002',
          product_id: products[8]?.id ?? null,
          name_snapshot: products[8]?.name ?? 'Royal Kundan Necklace Set',
          sku_snapshot: products[8]?.sku ?? 'AF-JW-201',
          size: 'Free Size',
          qty: 1,
          unit_price: 1499,
          image_path_snapshot: products[8]?.images[0]?.storage_path ?? null,
        },
      ],
    },
    {
      id: '90000000-0000-4000-8000-000000000003',
      order_code: 'AHRA258740',
      customer_name: 'Priya Menon',
      phone: '9585262522',
      email: 'priya.menon@example.com',
      address: '18, 2nd Main, Anna Nagar East',
      city: 'Chennai',
      state: 'Tamil Nadu',
      pincode: '600102',
      subtotal: 4498,
      discount: 450,
      shipping: 0,
      total: 4048,
      coupon_code: 'FESTIVE10',
      status: 'Shipped',
      payment_method: 'UPI (via WhatsApp)',
      payment_status: 'Paid',
      upi_reference: 'UTR432198760912',
      tracking_number: 'DTDC88451209IN',
      notes: 'Dispatched via DTDC Express',
      stock_deducted: true,
      created_at: createDaysAgoIso(5),
      items: [
        {
          id: 'oi-3a',
          order_id: '90000000-0000-4000-8000-000000000003',
          product_id: products[0]?.id ?? null,
          name_snapshot: products[0]?.name ?? 'Royal Kundan Necklace Set',
          sku_snapshot: products[0]?.sku ?? 'AF-JW-201',
          size: 'Free Size',
          qty: 1,
          unit_price: 1499,
          image_path_snapshot: products[0]?.images[0]?.storage_path ?? null,
        },
        {
          id: 'oi-3b',
          order_id: '90000000-0000-4000-8000-000000000003',
          product_id: products[1]?.id ?? null,
          name_snapshot: products[1]?.name ?? 'Traditional Temple Jhumka Earrings',
          sku_snapshot: products[1]?.sku ?? 'AF-JW-202',
          size: 'Free Size',
          qty: 1,
          unit_price: 699,
          image_path_snapshot: products[1]?.images[0]?.storage_path ?? null,
        },
      ],
    },
    {
      id: '90000000-0000-4000-8000-000000000004',
      order_code: 'AHRA258735',
      customer_name: 'Ananya Iyer',
      phone: '9900234511',
      email: 'ananya.iyer@example.com',
      address: 'No. 78, Indiranagar 100ft Road',
      city: 'Bengaluru',
      state: 'Karnataka',
      pincode: '560038',
      subtotal: 4299,
      discount: 200,
      shipping: 100,
      total: 4199,
      coupon_code: 'AHRA200',
      status: 'Delivered',
      payment_method: 'UPI (via WhatsApp)',
      payment_status: 'Paid',
      upi_reference: 'UTR432198749876',
      tracking_number: 'BLUEDART7712490',
      notes: null,
      stock_deducted: true,
      created_at: createDaysAgoIso(11),
      items: [
        {
          id: 'oi-4',
          order_id: '90000000-0000-4000-8000-000000000004',
          product_id: products[3]?.id ?? null,
          name_snapshot: products[3]?.name ?? 'Royal Pearl Choker Bridal Set',
          sku_snapshot: products[3]?.sku ?? 'AF-JW-204',
          size: 'Free Size',
          qty: 1,
          unit_price: 1899,
          image_path_snapshot: products[3]?.images[0]?.storage_path ?? null,
        },
      ],
    },
    {
      id: '90000000-0000-4000-8000-000000000005',
      order_code: 'AHRA258729',
      customer_name: 'Meera Nair',
      phone: '9447128900',
      email: 'meera.nair@example.com',
      address: 'Villa 9, Panampilly Nagar',
      city: 'Kochi',
      state: 'Kerala',
      pincode: '682036',
      subtotal: 3399,
      discount: 0,
      shipping: 100,
      total: 3499,
      coupon_code: null,
      status: 'Delivered',
      payment_method: 'UPI (via WhatsApp)',
      payment_status: 'Paid',
      upi_reference: 'UTR432198711223',
      tracking_number: 'DELHIVERY552901',
      notes: null,
      stock_deducted: true,
      created_at: createDaysAgoIso(19),
      items: [
        {
          id: 'oi-5',
          order_id: '90000000-0000-4000-8000-000000000005',
          product_id: products[2]?.id ?? null,
          name_snapshot: products[2]?.name ?? 'Antique Gold Kundan Bangles Set',
          sku_snapshot: products[2]?.sku ?? 'AF-JW-203',
          size: '2.6',
          qty: 1,
          unit_price: 1199,
          image_path_snapshot: products[2]?.images[0]?.storage_path ?? null,
        },
      ],
    },
    {
      id: '90000000-0000-4000-8000-000000000006',
      order_code: 'AHRA258721',
      customer_name: 'Kavya Reddy',
      phone: '9849011223',
      email: 'kavya.reddy@example.com',
      address: 'Plot 21, Jubilee Hills',
      city: 'Hyderabad',
      state: 'Telangana',
      pincode: '500033',
      subtotal: 1899,
      discount: 0,
      shipping: 100,
      total: 1999,
      coupon_code: null,
      status: 'Delivered',
      payment_method: 'UPI (via WhatsApp)',
      payment_status: 'Paid',
      upi_reference: 'UTR432198689100',
      tracking_number: 'DTDC88100231IN',
      notes: null,
      stock_deducted: true,
      created_at: createDaysAgoIso(25),
      items: [
        {
          id: 'oi-6',
          order_id: '90000000-0000-4000-8000-000000000006',
          product_id: products[11]?.id ?? null,
          name_snapshot: products[11]?.name ?? 'Royal Pearl Choker Bridal Set',
          sku_snapshot: products[11]?.sku ?? 'AF-JW-204',
          size: 'Free Size',
          qty: 1,
          unit_price: 1899,
          image_path_snapshot: products[11]?.images[0]?.storage_path ?? null,
        },
      ],
    },
  ];

  const coupons: DbCoupon[] = [
    {
      id: '80000000-0000-4000-8000-000000000001',
      code: 'FESTIVE10',
      type: 'percent',
      value: 10,
      min_order: 999,
      expires_at: new Date(Date.now() + 90 * 86400_000).toISOString(),
      is_active: true,
      usage_count: 14,
      created_at: createDaysAgoIso(40),
    },
    {
      id: '80000000-0000-4000-8000-000000000002',
      code: 'AHRA200',
      type: 'flat',
      value: 200,
      min_order: 1499,
      expires_at: new Date(Date.now() + 120 * 86400_000).toISOString(),
      is_active: true,
      usage_count: 9,
      created_at: createDaysAgoIso(30),
    },
  ];

  const heroSlides: AdminHeroSlideRow[] = SEED_HERO_SLIDES.map((s, idx) => ({
    id: s.id,
    title: s.title,
    subtitle: s.subtitle,
    button_text: s.buttonText,
    button_link: s.buttonLink,
    media_id: `12000000-0000-4000-8000-${String(idx + 1).padStart(12, '0')}`,
    sort_order: s.sortOrder,
    is_active: true,
    created_at: createDaysAgoIso(30),
    storage_path: s.mediaPath,
  }));

  const banners: AdminBannerRow[] = [
    {
      id: '50000000-0000-4000-8000-000000000001',
      key: SEED_JEWELLERY_BANNER.key,
      title: SEED_JEWELLERY_BANNER.title,
      subtitle: SEED_JEWELLERY_BANNER.subtitle,
      button_text: SEED_JEWELLERY_BANNER.buttonText,
      button_link: SEED_JEWELLERY_BANNER.buttonLink,
      media_id: '13000000-0000-4000-8000-000000000001',
      updated_at: createDaysAgoIso(10),
      storage_path: SEED_JEWELLERY_BANNER.mediaPath,
    },
  ];

  const messages: DbMessage[] = [
    {
      id: 'msg-1',
      name: 'Shruti V',
      email: 'shruti.v@example.com',
      message: 'Hi Ahra team, is the Royal Kundan Necklace Set available with matching temple earrings?',
      created_at: createDaysAgoIso(1),
    },
    {
      id: 'msg-2',
      name: 'Lakshmi Narayanan',
      email: 'lakshmi.n@example.com',
      message: 'Checking delivery timeline to Madurai for a wedding this weekend.',
      created_at: createDaysAgoIso(3),
    },
  ];

  return {
    password: 'ChangeMe@Ahra2026',
    failedAttempts: [],
    activeTokens: new Set<string>(),
    media: mediaMap,
    categories,
    products,
    orders,
    coupons,
    shippingZones: SEED_SHIPPING_ZONES.map((z) => ({ ...z, states: [...z.states] })),
    settings: {
      ...SEED_PUBLIC_SETTINGS,
      upi_id: 'ahrafashion@okicici',
      upi_qr_media_id: null,
      upi_qr_storage_path: null,
      upi_qr_preview_url: null,
    },
    policies: SEED_POLICIES.map((p) => ({ ...p })),
    heroSlides,
    banners,
    messages,
  };
}

let previewStoreSingleton: PreviewAdminStore | null = null;
function getPreviewStore(): PreviewAdminStore {
  if (!previewStoreSingleton) {
    previewStoreSingleton = initPreviewStore();
    if (typeof window !== 'undefined') {
      try {
        const raw = window.sessionStorage.getItem(PREVIEW_ORDERS_SYNC_KEY);
        if (raw) {
          const saved = JSON.parse(raw) as AdminOrderDetail[];
          if (Array.isArray(saved)) {
            for (const ord of [...saved].reverse()) {
              if (!ord?.order_code) continue;
              const existingIdx = previewStoreSingleton.orders.findIndex(
                (o) => o.order_code === ord.order_code,
              );
              if (existingIdx >= 0) {
                previewStoreSingleton.orders[existingIdx] = ord;
              } else {
                previewStoreSingleton.orders.unshift(ord);
              }
            }
          }
        }
        const rawStock = window.sessionStorage.getItem(PREVIEW_STOCK_SYNC_KEY);
        if (rawStock) {
          const savedStock = JSON.parse(rawStock) as Record<string, number>;
          if (savedStock && typeof savedStock === 'object') {
            for (const prod of previewStoreSingleton.products) {
              if (typeof savedStock[prod.id] === 'number') {
                prod.stock = Math.max(0, Math.floor(savedStock[prod.id]));
              }
            }
          }
        }
        const rawCats = window.sessionStorage.getItem(PREVIEW_CATEGORIES_SYNC_KEY);
        if (rawCats) {
          const savedCats = JSON.parse(rawCats) as AdminCategoryRow[];
          if (Array.isArray(savedCats) && savedCats.length > 0) {
            previewStoreSingleton.categories = savedCats.map((c) => ({
              ...c,
              delivery_charge: normalizeDeliveryCharge(c.delivery_charge),
            }));
          }
        }
      } catch {
        // Ignore storage errors
      }
    }
  }
  return previewStoreSingleton;
}

function persistPreviewCategoriesToSession(categories: AdminCategoryRow[]) {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(PREVIEW_CATEGORIES_SYNC_KEY, JSON.stringify(categories));
  } catch {
    // Ignore storage errors
  }
}

function persistPreviewOrdersToSession(orders: AdminOrderDetail[]) {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(PREVIEW_ORDERS_SYNC_KEY, JSON.stringify(orders.slice(0, 25)));
  } catch {
    // Ignore storage errors
  }
}

function persistPreviewStockToSession(products: AdminProductRow[]) {
  if (typeof window === 'undefined') return;
  try {
    const stockMap: Record<string, number> = {};
    for (const p of products) {
      stockMap[p.id] = p.stock;
    }
    window.sessionStorage.setItem(PREVIEW_STOCK_SYNC_KEY, JSON.stringify(stockMap));
  } catch {
    // Ignore storage errors
  }
}

export function recordPreviewCustomerOrder(order: AdminOrderDetail): void {
  const store = getPreviewStore();
  store.orders.unshift(order);
  persistPreviewOrdersToSession(store.orders);
}

export function getPreviewStockOverride(productId: string): number | null {
  const store = getPreviewStore();
  const found = store.products.find((p) => p.id === productId);
  return found ? found.stock : null;
}

export function getPreviewCategories(): AdminCategoryRow[] {
  const store = getPreviewStore();
  return [...store.categories].sort((a, b) => a.sort_order - b.sort_order);
}

export function getPreviewProducts(): AdminProductRow[] {
  const store = getPreviewStore();
  return [...store.products];
}

export function getPreviewHeroSlides(): AdminHeroSlideRow[] {
  const store = getPreviewStore();
  return [...store.heroSlides]
    .filter((s) => s.is_active)
    .sort((a, b) => a.sort_order - b.sort_order);
}

export function getPreviewHeroSlideIntervalSeconds(): number {
  const store = getPreviewStore();
  return normalizeHeroSlideIntervalSeconds(store.settings.hero_slide_interval_seconds);
}

export function findPreviewOrderByCodeAndPhone(
  orderCode: string,
  normalizedPhone: string,
): AdminOrderDetail | null {
  const store = getPreviewStore();
  const cleanCode = orderCode.trim().toUpperCase();
  const match = store.orders.find(
    (o) =>
      o.order_code.toUpperCase() === cleanCode &&
      o.phone.replace(/\D/g, '').slice(-10) === normalizedPhone,
  );
  return match ? { ...match, items: [...match.items] } : null;
}

function readStoredPreviewToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(ADMIN_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { token?: string; expires_at?: string };
    if (!parsed?.token || !parsed?.expires_at) return null;
    if (new Date(parsed.expires_at).getTime() <= Date.now()) return null;
    return parsed.token;
  } catch {
    return null;
  }
}

function assertPreviewToken(token: string): PreviewAdminStore {
  const store = getPreviewStore();
  const clean = typeof token === 'string' ? token.trim() : '';
  const storedToken = readStoredPreviewToken();
  const isKnownToken =
    UUID_TOKEN_RE.test(clean) &&
    (store.activeTokens.has(clean) || (storedToken !== null && storedToken === clean));

  if (!isKnownToken) {
    if (typeof window !== 'undefined' && storedToken === clean) {
      window.sessionStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
      window.dispatchEvent(new CustomEvent(ADMIN_SESSION_EXPIRED_EVENT));
    }
    throw new AdminSessionExpiredError();
  }

  store.activeTokens.add(clean);
  return store;
}

// ============================================================================
// AUTH RPCs (NEVER queries admins table directly)
// ============================================================================

export async function adminLogin(username: string, password: string): Promise<AdminLoginResult> {
  const cleanUser = username.trim();
  if (!cleanUser || !password) {
    throw new Error('Invalid username or password');
  }

  if (isSupabaseConfigured && supabase) {
    const isDev = Boolean((import.meta as { env?: { DEV?: boolean } }).env?.DEV);
    let rpcResult: Awaited<ReturnType<typeof supabase.rpc>>;
    try {
      rpcResult = await supabase.rpc('admin_login', {
        p_username: cleanUser,
        p_password: password,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (isDev) {
        console.error('[admin_login] network exception:', err);
      }
      throw new Error(classifyAdminLoginError({ message: msg }, { isDev }));
    }

    const { data, error, status } = rpcResult;
    if (error) {
      if (isDev) {
        console.error('[admin_login] RPC error:', {
          status,
          code: error.code,
          message: error.message,
          details: error.details,
          hint: error.hint,
        });
      }
      throw new Error(
        classifyAdminLoginError(
          {
            code: error.code,
            message: error.message,
            details: error.details,
            hint: error.hint,
            status,
          },
          { isDev },
        ),
      );
    }
    if (!data || typeof data !== 'object' || !('token' in data)) {
      if (isDev) {
        console.error('[admin_login] unexpected RPC payload:', { status, data });
      }
      throw new Error(
        isDev
          ? `Admin login failed [HTTP ${status}]: Unexpected empty or malformed response payload.`
          : 'Unable to sign in right now. Please try again shortly.',
      );
    }
    return data as AdminLoginResult;
  }

  // Preview mode login with real 5-attempt / 15-minute lockout enforcement
  const store = getPreviewStore();
  const now = Date.now();
  store.failedAttempts = store.failedAttempts.filter((ts) => now - ts < 15 * 60 * 1000);
  if (store.failedAttempts.length >= 5) {
    throw new Error('Too many failed login attempts. Please try again in 15 minutes.');
  }

  if (cleanUser.toLowerCase() !== 'admin' || password !== store.password) {
    store.failedAttempts.push(now);
    if (store.failedAttempts.length >= 5) {
      throw new Error('Too many failed login attempts. Please try again in 15 minutes.');
    }
    throw new Error('Invalid username or password');
  }

  store.failedAttempts = [];
  const token =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : '11111111-1111-4111-8111-111111111111';
  store.activeTokens.add(token);

  return {
    token,
    username: 'admin',
    expires_at: new Date(now + 12 * 60 * 60 * 1000).toISOString(),
  };
}

export async function adminLogout(token: string): Promise<void> {
  if (!token) return;
  if (isSupabaseConfigured && supabase) {
    await supabase.rpc('admin_logout', { p_token: token });
    return;
  }
  const store = getPreviewStore();
  store.activeTokens.delete(token);
}

export async function adminChangePassword(
  token: string,
  oldPassword: string,
  newPassword: string,
): Promise<void> {
  if (newPassword.length < 8) {
    throw new Error('New password must be at least 8 characters long.');
  }
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.rpc('admin_change_password', {
      p_token: token,
      p_old_password: oldPassword,
      p_new_password: newPassword,
    });
    if (error) handleSupabaseRpcError(error);
    return;
  }

  const store = assertPreviewToken(token);
  if (oldPassword !== store.password) {
    throw new Error('Current password is incorrect.');
  }
  store.password = newPassword;
}

// ============================================================================
// DASHBOARD & REPORTS RPCs
// ============================================================================

export async function adminFetchDashboardStats(token: string): Promise<AdminDashboardStats> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc('admin_dashboard_stats', { p_token: token });
    if (error) handleSupabaseRpcError(error);
    return data as AdminDashboardStats;
  }

  const store = assertPreviewToken(token);
  const totalOrders = store.orders.length;
  const pendingOrders = store.orders.filter((o) =>
    ['Pending Payment', 'Confirmed', 'Processing'].includes(o.status),
  ).length;
  const totalRevenue = store.orders
    .filter((o) => o.status !== 'Cancelled' && o.payment_status === 'Paid')
    .reduce((sum, o) => sum + Number(o.total), 0);
  const totalProducts = store.products.length;
  const uniqueCustomers = new Set(store.orders.map((o) => o.phone)).size;

  const lowStockProducts = store.products
    .filter((p) => p.is_active && p.stock <= p.low_stock_alert)
    .sort((a, b) => a.stock - b.stock)
    .slice(0, 6)
    .map((p) => ({
      id: p.id,
      name: p.name,
      sku: p.sku,
      stock: p.stock,
      low_stock_alert: p.low_stock_alert,
      image_path: p.images[0]?.storage_path ?? null,
    }));

  const recentOrders = [...store.orders]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 8)
    .map((o) => ({
      id: o.id,
      order_code: o.order_code,
      customer_name: o.customer_name,
      total: o.total,
      payment_status: o.payment_status,
      status: o.status,
      created_at: o.created_at,
      item_count: o.items.reduce((s, it) => s + it.qty, 0),
    }));

  const categoryMap = new Map<string, number>();
  for (const o of store.orders) {
    if (o.status === 'Cancelled' || o.payment_status !== 'Paid') continue;
    for (const item of o.items) {
      const prod = store.products.find((p) => p.id === item.product_id);
      const cat = prod?.category_name || 'Jewellery';
      categoryMap.set(cat, (categoryMap.get(cat) ?? 0) + item.qty * item.unit_price);
    }
  }
  const categorySales = Array.from(categoryMap.entries())
    .map(([category, revenue]) => ({ category, revenue }))
    .sort((a, b) => b.revenue - a.revenue);

  return {
    total_orders: totalOrders,
    pending_orders: pendingOrders,
    total_revenue: totalRevenue,
    total_products: totalProducts,
    total_customers: uniqueCustomers,
    low_stock_products: lowStockProducts,
    recent_orders: recentOrders,
    category_sales: categorySales,
  };
}

export async function adminFetchReports(
  token: string,
  days = 30,
): Promise<AdminReportsResult> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc('admin_reports', {
      p_token: token,
      p_days: days,
    });
    if (error) handleSupabaseRpcError(error);
    return data as AdminReportsResult;
  }

  const store = assertPreviewToken(token);
  const cutoff = Date.now() - days * 86400_000;
  const paidOrders = store.orders.filter(
    (o) => o.status !== 'Cancelled' && o.payment_status === 'Paid',
  );

  const byDayMap = new Map<string, { orders: number; revenue: number }>();
  for (const o of paidOrders) {
    if (new Date(o.created_at).getTime() < cutoff) continue;
    const key = o.created_at.slice(0, 10);
    const cur = byDayMap.get(key) ?? { orders: 0, revenue: 0 };
    cur.orders += 1;
    cur.revenue += o.total;
    byDayMap.set(key, cur);
  }

  const byMonthMap = new Map<string, { orders: number; revenue: number }>();
  for (const o of paidOrders) {
    const key = o.created_at.slice(0, 7);
    const cur = byMonthMap.get(key) ?? { orders: 0, revenue: 0 };
    cur.orders += 1;
    cur.revenue += o.total;
    byMonthMap.set(key, cur);
  }

  const byCatMap = new Map<string, { units: number; revenue: number }>();
  const topProdMap = new Map<
    string,
    { product_id: string | null; name: string; sku: string; units_sold: number; revenue: number }
  >();

  for (const o of paidOrders) {
    for (const item of o.items) {
      const prod = store.products.find((p) => p.id === item.product_id);
      const cat = prod?.category_name || 'Jewellery';
      const cEntry = byCatMap.get(cat) ?? { units: 0, revenue: 0 };
      cEntry.units += item.qty;
      cEntry.revenue += item.qty * item.unit_price;
      byCatMap.set(cat, cEntry);

      const pKey = item.product_id || item.sku_snapshot;
      const pEntry = topProdMap.get(pKey) ?? {
        product_id: item.product_id,
        name: item.name_snapshot,
        sku: item.sku_snapshot,
        units_sold: 0,
        revenue: 0,
      };
      pEntry.units_sold += item.qty;
      pEntry.revenue += item.qty * item.unit_price;
      topProdMap.set(pKey, pEntry);
    }
  }

  return {
    sales_by_day: Array.from(byDayMap.entries())
      .map(([date, val]) => ({ date, ...val }))
      .sort((a, b) => a.date.localeCompare(b.date)),
    sales_by_month: Array.from(byMonthMap.entries())
      .map(([month, val]) => ({ month, ...val }))
      .sort((a, b) => a.month.localeCompare(b.month)),
    sales_by_category: Array.from(byCatMap.entries())
      .map(([category, val]) => ({ category, ...val }))
      .sort((a, b) => b.revenue - a.revenue),
    top_products: Array.from(topProdMap.values()).sort((a, b) => b.revenue - a.revenue),
  };
}

// ============================================================================
// ORDERS RPCs
// ============================================================================

export async function adminListOrders(
  token: string,
  params: { search?: string; status?: string; limit?: number; offset?: number } = {},
): Promise<{ orders: AdminOrderListItem[]; total: number }> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc('admin_list_orders', {
      p_token: token,
      p_search: params.search?.trim() || null,
      p_status: params.status && params.status !== 'All' ? params.status : null,
      p_limit: params.limit ?? 20,
      p_offset: params.offset ?? 0,
    });
    if (error) handleSupabaseRpcError(error);
    return data as { orders: AdminOrderListItem[]; total: number };
  }

  const store = assertPreviewToken(token);
  const q = (params.search ?? '').trim().toLowerCase();
  const statusFilter = params.status && params.status !== 'All' ? params.status : null;

  const filtered = store.orders
    .filter((o) => {
      if (statusFilter && o.status !== statusFilter) return false;
      if (
        q &&
        !o.order_code.toLowerCase().includes(q) &&
        !o.customer_name.toLowerCase().includes(q) &&
        !o.phone.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    })
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  const offset = params.offset ?? 0;
  const limit = params.limit ?? 20;
  const pageRows: AdminOrderListItem[] = filtered.slice(offset, offset + limit).map((o) => ({
    id: o.id,
    order_code: o.order_code,
    customer_name: o.customer_name,
    phone: o.phone,
    email: o.email,
    city: o.city,
    state: o.state,
    subtotal: o.subtotal,
    discount: o.discount,
    shipping: o.shipping,
    total: o.total,
    status: o.status,
    payment_method: o.payment_method,
    payment_status: o.payment_status,
    upi_reference: o.upi_reference,
    tracking_number: o.tracking_number,
    stock_deducted: o.stock_deducted,
    created_at: o.created_at,
    item_count: o.items.reduce((s, it) => s + it.qty, 0),
  }));

  return { orders: pageRows, total: filtered.length };
}

export async function adminGetOrder(token: string, orderId: string): Promise<AdminOrderDetail> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc('admin_get_order', {
      p_token: token,
      p_order_id: orderId,
    });
    if (error) handleSupabaseRpcError(error);
    return data as AdminOrderDetail;
  }

  const store = assertPreviewToken(token);
  const found = store.orders.find((o) => o.id === orderId);
  if (!found) throw new Error('Order not found');
  return { ...found, items: [...found.items] };
}

export async function adminUpdateOrderStatus(
  token: string,
  payload: {
    orderId: string;
    status: OrderStatus;
    paymentStatus?: PaymentStatus | null;
    upiReference?: string | null;
    trackingNumber?: string | null;
    notes?: string | null;
  },
): Promise<AdminOrderDetail> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc('admin_update_order_status', {
      p_token: token,
      p_order_id: payload.orderId,
      p_status: payload.status,
      p_payment_status: payload.paymentStatus ?? null,
      p_upi_reference: payload.upiReference ?? null,
      p_tracking_number: payload.trackingNumber ?? null,
      p_notes: payload.notes ?? null,
    });
    if (error) handleSupabaseRpcError(error);
    return data as AdminOrderDetail;
  }

  const store = assertPreviewToken(token);
  const idx = store.orders.findIndex((o) => o.id === payload.orderId);
  if (idx < 0) throw new Error('Order not found');

  const existing = store.orders[idx];
  const nextStatus = payload.status || existing.status;
  const nextPayment = payload.paymentStatus ?? existing.payment_status;
  let stockDeducted = existing.stock_deducted;

  // Mirror atomic Postgres stock deduction ONCE when Confirmed + Paid
  if (nextStatus === 'Confirmed' && nextPayment === 'Paid' && !stockDeducted) {
    for (const item of existing.items) {
      const prod = store.products.find((p) => p.id === item.product_id);
      if (prod && prod.stock < item.qty) {
        throw new Error(`Insufficient stock to confirm order for "${item.name_snapshot}".`);
      }
    }
    for (const item of existing.items) {
      const prod = store.products.find((p) => p.id === item.product_id);
      if (prod) prod.stock -= item.qty;
    }
    stockDeducted = true;
  }

  // Mirror stock restoration ONCE when Cancelled if previously deducted
  if (nextStatus === 'Cancelled' && stockDeducted) {
    for (const item of existing.items) {
      const prod = store.products.find((p) => p.id === item.product_id);
      if (prod) prod.stock += item.qty;
    }
    stockDeducted = false;
  }

  const updated: AdminOrderDetail = {
    ...existing,
    status: nextStatus,
    payment_status: nextPayment,
    upi_reference: payload.upiReference !== undefined ? payload.upiReference : existing.upi_reference,
    tracking_number:
      payload.trackingNumber !== undefined ? payload.trackingNumber : existing.tracking_number,
    notes: payload.notes !== undefined ? payload.notes : existing.notes,
    stock_deducted: stockDeducted,
  };
  store.orders[idx] = updated;
  persistPreviewOrdersToSession(store.orders);
  persistPreviewStockToSession(store.products);
  return updated;
}

// ============================================================================
// PRODUCTS, CATEGORIES & INVENTORY RPCs
// ============================================================================

export async function adminListProducts(
  token: string,
  params: { search?: string; categoryId?: string | null; onlyActive?: boolean | null } = {},
): Promise<AdminProductRow[]> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc('admin_list_products', {
      p_token: token,
      p_search: params.search?.trim() || null,
      p_category_id: params.categoryId || null,
      p_only_active: params.onlyActive ?? null,
    });
    if (error) handleSupabaseRpcError(error);
    return (data as AdminProductRow[]) ?? [];
  }

  const store = assertPreviewToken(token);
  const q = (params.search ?? '').trim().toLowerCase();
  return store.products
    .filter((p) => {
      if (params.categoryId && p.category_id !== params.categoryId && p.subcategory_id !== params.categoryId) {
        return false;
      }
      if (params.onlyActive !== null && params.onlyActive !== undefined && p.is_active !== params.onlyActive) {
        return false;
      }
      if (q && !p.name.toLowerCase().includes(q) && !p.sku.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    })
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
}

export interface UpsertProductInput {
  id?: string | null;
  name: string;
  slug: string;
  sku: string;
  category_id: string;
  subcategory_id?: string | null;
  description: string;
  price: number;
  discount_type: 'percent' | 'flat' | null;
  discount_value: number | null;
  sale_price: number | null;
  stock: number;
  low_stock_alert: number;
  hasSizes?: boolean;
  sizes: string[];
  colors: string[];
  is_active: boolean;
  is_featured: boolean;
  is_new_arrival: boolean;
  is_best_seller: boolean;
}

export async function adminUpsertProduct(
  token: string,
  payload: UpsertProductInput,
): Promise<DbProduct> {
  const resolvedHasSizes =
    typeof payload.hasSizes === 'boolean' ? payload.hasSizes : payload.sizes.length > 0;
  const normalizedSizes = resolvedHasSizes ? payload.sizes : [];

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc('admin_upsert_product', {
      p_token: token,
      p_payload: {
        ...payload,
        hasSizes: resolvedHasSizes,
        sizes: normalizedSizes,
      },
    });
    if (error) handleSupabaseRpcError(error);
    return data as DbProduct;
  }

  const store = assertPreviewToken(token);
  const now = new Date().toISOString();
  const cat = store.categories.find((c) => c.id === payload.category_id);
  const sub = store.categories.find((c) => c.id === payload.subcategory_id);
  const salePrice =
    payload.sale_price ??
    calculateAutoSalePrice(payload.price, payload.discount_type, payload.discount_value);

  if (payload.id) {
    const idx = store.products.findIndex((p) => p.id === payload.id);
    if (idx < 0) throw new Error('Product not found');
    const updated: AdminProductRow = {
      ...store.products[idx],
      ...payload,
      id: payload.id,
      subcategory_id: payload.subcategory_id || null,
      sale_price: salePrice,
      hasSizes: resolvedHasSizes,
      sizes: normalizedSizes,
      sku: payload.sku.trim().toUpperCase(),
      slug: slugifyText(payload.slug || payload.name),
      category_name: cat?.name ?? store.products[idx].category_name,
      subcategory_name: sub?.name ?? null,
      updated_at: now,
    };
    store.products[idx] = updated;
    return updated;
  }

  const newId =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `prod-${Date.now()}`;
  const created: AdminProductRow = {
    id: newId,
    name: payload.name.trim(),
    slug: slugifyText(payload.slug || payload.name),
    sku: payload.sku.trim().toUpperCase(),
    category_id: payload.category_id,
    subcategory_id: payload.subcategory_id || null,
    description: payload.description,
    price: payload.price,
    discount_type: payload.discount_type,
    discount_value: payload.discount_value,
    sale_price: salePrice,
    stock: payload.stock,
    low_stock_alert: payload.low_stock_alert,
    hasSizes: resolvedHasSizes,
    sizes: normalizedSizes,
    colors: payload.colors,
    is_active: payload.is_active,
    is_featured: payload.is_featured,
    is_new_arrival: payload.is_new_arrival,
    is_best_seller: payload.is_best_seller,
    created_at: now,
    updated_at: now,
    category_name: cat?.name ?? 'Jewellery',
    subcategory_name: sub?.name ?? null,
    images: [],
  };
  store.products.unshift(created);
  return created;
}

export async function adminSetProductImages(
  token: string,
  productId: string,
  mediaIds: string[],
  mainMediaId: string | null,
): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.rpc('admin_set_product_images', {
      p_token: token,
      p_product_id: productId,
      p_media_ids: mediaIds,
      p_main_media_id: mainMediaId,
    });
    if (error) handleSupabaseRpcError(error);
    return;
  }

  const store = assertPreviewToken(token);
  const prod = store.products.find((p) => p.id === productId);
  if (!prod) throw new Error('Product not found');
  const resolvedMain = mainMediaId && mediaIds.includes(mainMediaId) ? mainMediaId : mediaIds[0] ?? null;

  prod.images = mediaIds.map((mid, position) => {
    const rec = store.media.get(mid);
    return {
      id: `pi-${productId}-${mid}`,
      media_id: mid,
      position,
      is_main: mid === resolvedMain,
      storage_path: rec?.storage_path ?? 'products/placeholder.webp',
      thumb_path: rec?.thumb_path ?? null,
      preview_url: rec?.preview_url ?? null,
    };
  });
}

export async function adminDeleteProduct(token: string, productId: string): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.rpc('admin_delete_product', {
      p_token: token,
      p_product_id: productId,
    });
    if (error) handleSupabaseRpcError(error);
    return;
  }
  const store = assertPreviewToken(token);
  store.products = store.products.filter((p) => p.id !== productId);
}

export async function adminUpdateStock(
  token: string,
  productId: string,
  stock: number,
  lowStockAlert?: number,
): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.rpc('admin_update_stock', {
      p_token: token,
      p_product_id: productId,
      p_stock: stock,
      p_low_stock_alert: lowStockAlert ?? null,
    });
    if (error) handleSupabaseRpcError(error);
    return;
  }

  const store = assertPreviewToken(token);
  const prod = store.products.find((p) => p.id === productId);
  if (!prod) throw new Error('Product not found');
  prod.stock = Math.max(0, Math.floor(stock));
  if (lowStockAlert !== undefined) {
    prod.low_stock_alert = Math.max(0, Math.floor(lowStockAlert));
  }
  persistPreviewStockToSession(store.products);
}

export async function adminListCategories(token: string): Promise<AdminCategoryRow[]> {
  if (isSupabaseConfigured && supabase) {
    // Public read on active categories + join media; also read banner mirror for delivery charges
    const [{ data, error }, { data: chargeBanner }] = await Promise.all([
      supabase
        .from('categories')
        .select('*, media:media_id(storage_path, thumb_path)')
        .order('sort_order', { ascending: true }),
      supabase
        .from('banners')
        .select('subtitle')
        .eq('key', CATEGORY_DELIVERY_BANNER_KEY)
        .maybeSingle(),
    ]);
    if (error) handleSupabaseRpcError(error);
    const chargeMap = parseCategoryDeliveryMap(chargeBanner?.subtitle as string | null | undefined);
    return (data ?? []).map((row) => {
      const m = Array.isArray(row.media) ? row.media[0] : row.media;
      const mediaObj = m as { storage_path?: string; thumb_path?: string | null } | null;
      const id = String(row.id);
      const rawDbCharge = (row as Record<string, unknown>).delivery_charge;
      const deliveryCharge =
        id in chargeMap ? chargeMap[id] : normalizeDeliveryCharge(rawDbCharge);
      return {
        id,
        name: String(row.name),
        slug: String(row.slug),
        parent_id: (row.parent_id as string | null) ?? null,
        media_id: (row.media_id as string | null) ?? null,
        sort_order: Number(row.sort_order ?? 0),
        delivery_charge: deliveryCharge,
        is_active: Boolean(row.is_active),
        created_at: String(row.created_at ?? ''),
        storage_path: mediaObj?.storage_path ?? null,
        thumb_path: mediaObj?.thumb_path ?? null,
      };
    });
  }

  const store = assertPreviewToken(token);
  return [...store.categories]
    .map((c) => ({
      ...c,
      delivery_charge: normalizeDeliveryCharge(c.delivery_charge),
    }))
    .sort((a, b) => a.sort_order - b.sort_order);
}

export async function adminUpsertCategory(
  token: string,
  payload: {
    id?: string | null;
    name: string;
    slug: string;
    parent_id?: string | null;
    media_id?: string | null;
    sort_order: number;
    delivery_charge?: number;
    is_active: boolean;
  },
): Promise<DbCategory> {
  const normalizedCharge = normalizeDeliveryCharge(payload.delivery_charge);

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc('admin_upsert_category', {
      p_token: token,
      p_payload: {
        ...payload,
        delivery_charge: normalizedCharge,
      },
    });
    if (error) handleSupabaseRpcError(error);

    const savedCategory = data as DbCategory;
    if (savedCategory?.id) {
      const { data: chargeBanner } = await supabase
        .from('banners')
        .select('subtitle')
        .eq('key', CATEGORY_DELIVERY_BANNER_KEY)
        .maybeSingle();
      const chargeMap = parseCategoryDeliveryMap(
        chargeBanner?.subtitle as string | null | undefined,
      );
      chargeMap[savedCategory.id] = normalizedCharge;

      const { error: bannerError } = await supabase.rpc('admin_upsert_banner', {
        p_token: token,
        p_payload: {
          key: CATEGORY_DELIVERY_BANNER_KEY,
          title: 'Category Delivery Charges',
          subtitle: encodeCategoryDeliveryMap(chargeMap),
          button_text: '0',
          button_link: '/collections',
          media_id: null,
        },
      });
      if (bannerError) handleSupabaseRpcError(bannerError);
      return {
        ...savedCategory,
        delivery_charge: normalizedCharge,
      };
    }

    return savedCategory;
  }

  const store = assertPreviewToken(token);
  const mediaRec = payload.media_id ? store.media.get(payload.media_id) : null;
  if (payload.id) {
    const idx = store.categories.findIndex((c) => c.id === payload.id);
    if (idx < 0) throw new Error('Category not found');
    store.categories[idx] = {
      ...store.categories[idx],
      name: payload.name.trim(),
      slug: slugifyText(payload.slug || payload.name),
      parent_id: payload.parent_id || null,
      media_id: payload.media_id || null,
      sort_order: payload.sort_order,
      delivery_charge: normalizedCharge,
      is_active: payload.is_active,
      storage_path: mediaRec?.storage_path ?? (payload.media_id ? store.categories[idx].storage_path : null),
      thumb_path: mediaRec?.thumb_path ?? null,
      preview_url: mediaRec?.preview_url ?? store.categories[idx].preview_url ?? null,
    };
    persistPreviewCategoriesToSession(store.categories);
    return store.categories[idx];
  }

  const created: AdminCategoryRow = {
    id: crypto.randomUUID ? crypto.randomUUID() : `cat-${Date.now()}`,
    name: payload.name.trim(),
    slug: slugifyText(payload.slug || payload.name),
    parent_id: payload.parent_id || null,
    media_id: payload.media_id || null,
    sort_order: payload.sort_order,
    delivery_charge: normalizedCharge,
    is_active: payload.is_active,
    created_at: new Date().toISOString(),
    storage_path: mediaRec?.storage_path ?? null,
    thumb_path: mediaRec?.thumb_path ?? null,
    preview_url: mediaRec?.preview_url ?? null,
  };
  store.categories.push(created);
  persistPreviewCategoriesToSession(store.categories);
  return created;
}

export async function adminDeleteCategory(token: string, categoryId: string): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.rpc('admin_delete_category', {
      p_token: token,
      p_category_id: categoryId,
    });
    if (error) {
      console.error('[admin_delete_category] RPC error:', error);
      const code = (error as { code?: string }).code ?? '';
      const rawMessage = error.message ?? '';
      if (code === '23503' || /foreign key|products_category_id_fkey/i.test(rawMessage)) {
        throw new Error(
          'This category still has products assigned to it. Move or delete those products first.',
        );
      }
      if (code === 'PGRST202' || /could not find the function/i.test(rawMessage)) {
        throw new Error(
          'Category deletion service is unavailable. Please refresh the page and try again.',
        );
      }
      handleSupabaseRpcError(error);
    }

    try {
      const { data: chargeBanner } = await supabase
        .from('banners')
        .select('subtitle')
        .eq('key', CATEGORY_DELIVERY_BANNER_KEY)
        .maybeSingle();
      const chargeMap = parseCategoryDeliveryMap(
        chargeBanner?.subtitle as string | null | undefined,
      );
      if (categoryId in chargeMap) {
        delete chargeMap[categoryId];
        await supabase.rpc('admin_upsert_banner', {
          p_token: token,
          p_payload: {
            key: CATEGORY_DELIVERY_BANNER_KEY,
            title: 'Category Delivery Charges',
            subtitle: encodeCategoryDeliveryMap(chargeMap),
            button_text: '0',
            button_link: '/collections',
            media_id: null,
          },
        });
      }
    } catch {
      // Ignore best-effort cleanup error
    }
    return;
  }
  const store = assertPreviewToken(token);
  if (store.products.some((p) => p.category_id === categoryId)) {
    throw new Error(
      'This category still has products assigned to it. Move or delete those products first.',
    );
  }
  store.products = store.products.map((p) =>
    p.subcategory_id === categoryId
      ? { ...p, subcategory_id: null, subcategory_name: null }
      : p,
  );
  store.categories = store.categories
    .filter((c) => c.id !== categoryId)
    .map((c) => (c.parent_id === categoryId ? { ...c, parent_id: null } : c));
  persistPreviewCategoriesToSession(store.categories);
}

// ============================================================================
// CUSTOMERS & MESSAGES RPCs
// ============================================================================

export async function adminListCustomers(
  token: string,
  search = '',
): Promise<AdminCustomerSummary[]> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc('admin_list_customers', {
      p_token: token,
      p_search: search.trim() || null,
      p_limit: 100,
      p_offset: 0,
    });
    if (error) handleSupabaseRpcError(error);
    return (data as AdminCustomerSummary[]) ?? [];
  }

  const store = assertPreviewToken(token);
  const q = search.trim().toLowerCase();
  const map = new Map<string, AdminCustomerSummary>();

  const sortedOrders = [...store.orders].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  );
  for (const o of sortedOrders) {
    if (
      q &&
      !o.customer_name.toLowerCase().includes(q) &&
      !o.phone.toLowerCase().includes(q) &&
      !o.email.toLowerCase().includes(q)
    ) {
      continue;
    }
    const existing = map.get(o.phone);
    const spent = o.status !== 'Cancelled' ? o.total : 0;
    if (!existing) {
      map.set(o.phone, {
        phone: o.phone,
        customer_name: o.customer_name,
        email: o.email,
        city: o.city,
        state: o.state,
        orders_count: 1,
        total_spent: spent,
        last_order_at: o.created_at,
      });
    } else {
      existing.orders_count += 1;
      existing.total_spent += spent;
    }
  }
  return Array.from(map.values());
}

export async function adminListMessages(token: string): Promise<DbMessage[]> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc('admin_list_messages', {
      p_token: token,
      p_limit: 50,
      p_offset: 0,
    });
    if (error) handleSupabaseRpcError(error);
    return (data as DbMessage[]) ?? [];
  }
  const store = assertPreviewToken(token);
  return [...store.messages];
}

// ============================================================================
// COUPONS, SHIPPING ZONES, SETTINGS, POLICIES, HERO & BANNERS
// ============================================================================

export async function adminListCoupons(token: string): Promise<DbCoupon[]> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc('admin_list_coupons', { p_token: token });
    if (error) handleSupabaseRpcError(error);
    return (data as DbCoupon[]) ?? [];
  }
  const store = assertPreviewToken(token);
  return [...store.coupons];
}

export async function adminUpsertCoupon(
  token: string,
  payload: {
    id?: string | null;
    code: string;
    type: 'percent' | 'flat';
    value: number;
    min_order: number;
    expires_at?: string | null;
    is_active: boolean;
  },
): Promise<DbCoupon> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc('admin_upsert_coupon', {
      p_token: token,
      p_payload: payload,
    });
    if (error) handleSupabaseRpcError(error);
    return data as DbCoupon;
  }

  const store = assertPreviewToken(token);
  if (payload.id) {
    const idx = store.coupons.findIndex((c) => c.id === payload.id);
    if (idx < 0) throw new Error('Coupon not found');
    store.coupons[idx] = {
      ...store.coupons[idx],
      code: payload.code.trim().toUpperCase(),
      type: payload.type,
      value: payload.value,
      min_order: payload.min_order,
      expires_at: payload.expires_at || null,
      is_active: payload.is_active,
    };
    return store.coupons[idx];
  }

  const created: DbCoupon = {
    id: crypto.randomUUID ? crypto.randomUUID() : `cpn-${Date.now()}`,
    code: payload.code.trim().toUpperCase(),
    type: payload.type,
    value: payload.value,
    min_order: payload.min_order,
    expires_at: payload.expires_at || null,
    is_active: payload.is_active,
    usage_count: 0,
    created_at: new Date().toISOString(),
  };
  store.coupons.unshift(created);
  return created;
}

export async function adminDeleteCoupon(token: string, couponId: string): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.rpc('admin_delete_coupon', {
      p_token: token,
      p_coupon_id: couponId,
    });
    if (error) handleSupabaseRpcError(error);
    return;
  }
  const store = assertPreviewToken(token);
  store.coupons = store.coupons.filter((c) => c.id !== couponId);
}

export async function adminListShippingZones(token: string): Promise<DbShippingZone[]> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('shipping_zones')
      .select('id, name, states, charge, est_days_min, est_days_max, is_active')
      .order('charge', { ascending: true });
    if (error) handleSupabaseRpcError(error);
    return (data ?? []).map((r) => ({
      id: String(r.id),
      name: String(r.name),
      states: Array.isArray(r.states) ? (r.states as string[]) : [],
      charge: Number(r.charge ?? 0),
      est_days_min: Number(r.est_days_min ?? 2),
      est_days_max: Number(r.est_days_max ?? 7),
      is_active: Boolean(r.is_active),
    }));
  }

  const store = assertPreviewToken(token);
  return [...store.shippingZones];
}

export async function adminUpsertShippingZone(
  token: string,
  payload: {
    id?: string | null;
    name: string;
    states: string[];
    charge: number;
    est_days_min: number;
    est_days_max: number;
    is_active: boolean;
  },
): Promise<DbShippingZone> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc('admin_upsert_shipping_zone', {
      p_token: token,
      p_payload: payload,
    });
    if (error) handleSupabaseRpcError(error);
    return data as DbShippingZone;
  }

  const store = assertPreviewToken(token);
  if (payload.id) {
    const idx = store.shippingZones.findIndex((z) => z.id === payload.id);
    if (idx < 0) throw new Error('Shipping zone not found');
    store.shippingZones[idx] = { ...payload, id: payload.id };
    return store.shippingZones[idx];
  }

  const created: DbShippingZone = {
    ...payload,
    id: crypto.randomUUID ? crypto.randomUUID() : `zone-${Date.now()}`,
  };
  store.shippingZones.push(created);
  return created;
}

export async function adminDeleteShippingZone(token: string, zoneId: string): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.rpc('admin_delete_shipping_zone', {
      p_token: token,
      p_zone_id: zoneId,
    });
    if (error) handleSupabaseRpcError(error);
    return;
  }
  const store = assertPreviewToken(token);
  store.shippingZones = store.shippingZones.filter((z) => z.id !== zoneId);
}

export async function adminGetAllSettings(token: string): Promise<AdminAllSettings> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc('admin_get_all_settings', { p_token: token });
    if (error) handleSupabaseRpcError(error);
    const obj = (data as Record<string, unknown>) ?? {};
    const qrMediaId = obj.upi_qr_media_id ? String(obj.upi_qr_media_id) : null;
    let qrPath: string | null = null;
    if (qrMediaId) {
      const { data: mRow } = await supabase
        .from('media')
        .select('storage_path')
        .eq('id', qrMediaId)
        .maybeSingle();
      qrPath = (mRow?.storage_path as string | null) ?? null;
    }

    return {
      whatsapp_number: String(obj.whatsapp_number ?? SEED_PUBLIC_SETTINGS.whatsapp_number),
      email: String(obj.email ?? SEED_PUBLIC_SETTINGS.email),
      instagram: String(obj.instagram ?? SEED_PUBLIC_SETTINGS.instagram),
      upi_id: String(obj.upi_id ?? ''),
      upi_qr_media_id: qrMediaId,
      upi_qr_storage_path: qrPath,
      free_delivery_enabled: Boolean(obj.free_delivery_enabled ?? false),
      free_delivery_threshold: Number(obj.free_delivery_threshold ?? 1999),
      cod_enabled: false,
      upi_enabled: Boolean(obj.upi_enabled ?? true),
      hero_slide_interval_seconds: normalizeHeroSlideIntervalSeconds(
        obj.hero_slide_interval_seconds,
      ),
    };
  }

  const store = assertPreviewToken(token);
  const qrRec = store.settings.upi_qr_media_id
    ? store.media.get(store.settings.upi_qr_media_id)
    : null;
  return {
    ...store.settings,
    upi_qr_storage_path: qrRec?.storage_path ?? store.settings.upi_qr_storage_path ?? null,
    upi_qr_preview_url: qrRec?.preview_url ?? store.settings.upi_qr_preview_url ?? null,
    cod_enabled: false,
    hero_slide_interval_seconds: normalizeHeroSlideIntervalSeconds(
      store.settings.hero_slide_interval_seconds,
    ),
  };
}

export async function adminUpdateSetting(
  token: string,
  key: string,
  value: unknown,
): Promise<void> {
  // Policy invariant: COD is permanently disabled
  const safeVal =
    key === 'cod_enabled'
      ? false
      : key === 'hero_slide_interval_seconds'
        ? normalizeHeroSlideIntervalSeconds(value)
        : value;

  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.rpc('admin_update_setting', {
      p_token: token,
      p_key: key,
      p_value: safeVal,
    });
    if (error) handleSupabaseRpcError(error);

    // Mirror hero slide interval into public banners table so storefronts with an
    // existing settings RLS allowlist still read the live interval without a DB migration.
    if (key === 'hero_slide_interval_seconds') {
      await supabase.rpc('admin_upsert_banner', {
        p_token: token,
        p_payload: {
          key: HERO_CAROUSEL_BANNER_KEY,
          title: 'Hero Carousel Timing',
          subtitle: String(safeVal),
          button_text: String(safeVal),
          button_link: '/collections',
          media_id: null,
        },
      });
    }
    return;
  }

  const store = assertPreviewToken(token);
  (store.settings as unknown as Record<string, unknown>)[key] = safeVal;
  if (key === 'upi_qr_media_id') {
    const rec = typeof safeVal === 'string' ? store.media.get(safeVal) : null;
    store.settings.upi_qr_storage_path = rec?.storage_path ?? null;
    store.settings.upi_qr_preview_url = rec?.preview_url ?? null;
  }
}

export async function adminListPolicies(token: string): Promise<DbPolicy[]> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('policies')
      .select('slug, title, body, updated_at')
      .order('slug', { ascending: true });
    if (error) handleSupabaseRpcError(error);
    return (data as DbPolicy[]) ?? [];
  }
  const store = assertPreviewToken(token);
  return [...store.policies];
}

export async function adminUpdatePolicy(
  token: string,
  slug: string,
  title: string,
  body: string,
): Promise<DbPolicy> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc('admin_update_policy', {
      p_token: token,
      p_slug: slug,
      p_title: title,
      p_body: body,
    });
    if (error) handleSupabaseRpcError(error);
    return data as DbPolicy;
  }

  const store = assertPreviewToken(token);
  const now = new Date().toISOString();
  const idx = store.policies.findIndex((p) => p.slug === slug);
  const updated: DbPolicy = { slug, title, body, updated_at: now };
  if (idx >= 0) store.policies[idx] = updated;
  else store.policies.push(updated);
  return updated;
}

export async function adminListHeroSlides(token: string): Promise<AdminHeroSlideRow[]> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('hero_slides')
      .select('id, title, subtitle, button_text, button_link, media_id, sort_order, is_active, created_at, media:media_id(storage_path)')
      .order('sort_order', { ascending: true });
    if (error) handleSupabaseRpcError(error);
    return (data ?? []).map((r) => {
      const m = Array.isArray(r.media) ? r.media[0] : r.media;
      const subtitleStr = String(r.subtitle ?? '');
      const mobileMeta = parseHeroMobileMeta(subtitleStr);
      return {
        id: String(r.id),
        title: String(r.title),
        subtitle: subtitleStr,
        button_text: String(r.button_text ?? 'Shop the Collection'),
        button_link: String(r.button_link ?? '/collections'),
        media_id: (r.media_id as string | null) ?? null,
        sort_order: Number(r.sort_order ?? 0),
        is_active: Boolean(r.is_active),
        created_at: String(r.created_at ?? ''),
        storage_path: (m as { storage_path?: string } | null)?.storage_path ?? null,
        mobile_media_id: mobileMeta.mediaId,
        mobile_storage_path: mobileMeta.storagePath,
      };
    });
  }

  const store = assertPreviewToken(token);
  return [...store.heroSlides]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((s) => {
      const mobileMeta = parseHeroMobileMeta(s.subtitle);
      const mobileId = s.mobile_media_id ?? mobileMeta.mediaId;
      const mobileMediaRec = mobileId ? store.media.get(mobileId) : null;
      return {
        ...s,
        mobile_media_id: mobileId,
        mobile_storage_path: s.mobile_storage_path ?? mobileMeta.storagePath ?? mobileMediaRec?.storage_path ?? null,
        mobile_preview_url: s.mobile_preview_url ?? mobileMediaRec?.preview_url ?? null,
      };
    });
}

export async function adminUpsertHeroSlide(
  token: string,
  payload: {
    id?: string | null;
    title: string;
    subtitle: string;
    button_text: string;
    button_link: string;
    media_id: string | null;
    mobile_media_id?: string | null;
    mobile_storage_path?: string | null;
    sort_order: number;
    is_active: boolean;
  },
): Promise<DbHeroSlide> {
  const encodedMobileSubtitle =
    payload.mobile_media_id !== undefined || payload.mobile_storage_path !== undefined
      ? encodeHeroMobileMeta({
          mediaId: payload.mobile_media_id ?? null,
          storagePath: payload.mobile_storage_path ?? null,
        })
      : (payload.subtitle ?? '').trim();

  const normalizedPayload = {
    id: payload.id ?? null,
    title: resolveHeroSlideTitle(payload.title, payload.sort_order),
    subtitle: encodedMobileSubtitle,
    button_text: (payload.button_text ?? '').trim() || 'Shop the Collection',
    button_link: sanitizeSlideNavigationLink(payload.button_link),
    media_id: payload.media_id,
    sort_order: payload.sort_order,
    is_active: payload.is_active,
  };

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc('admin_upsert_hero_slide', {
      p_token: token,
      p_payload: normalizedPayload,
    });
    if (error) handleSupabaseRpcError(error);
    return data as DbHeroSlide;
  }

  const store = assertPreviewToken(token);
  const mediaRec = normalizedPayload.media_id ? store.media.get(normalizedPayload.media_id) : null;
  const mobileMediaRec = payload.mobile_media_id ? store.media.get(payload.mobile_media_id) : null;
  const mobilePath = payload.mobile_storage_path ?? mobileMediaRec?.storage_path ?? null;

  if (normalizedPayload.id) {
    const idx = store.heroSlides.findIndex((s) => s.id === normalizedPayload.id);
    if (idx < 0) throw new Error('Hero slide not found');
    store.heroSlides[idx] = {
      ...store.heroSlides[idx],
      ...normalizedPayload,
      id: normalizedPayload.id,
      storage_path: mediaRec?.storage_path ?? (normalizedPayload.media_id ? store.heroSlides[idx].storage_path : null),
      preview_url: mediaRec?.preview_url ?? (normalizedPayload.media_id ? store.heroSlides[idx].preview_url : null),
      mobile_media_id: payload.mobile_media_id ?? null,
      mobile_storage_path: mobilePath,
      mobile_preview_url: mobileMediaRec?.preview_url ?? (payload.mobile_media_id ? store.heroSlides[idx].mobile_preview_url : null),
    };
    return store.heroSlides[idx];
  }

  const created: AdminHeroSlideRow = {
    id: crypto.randomUUID ? crypto.randomUUID() : `slide-${Date.now()}`,
    title: normalizedPayload.title,
    subtitle: normalizedPayload.subtitle,
    button_text: normalizedPayload.button_text,
    button_link: normalizedPayload.button_link,
    media_id: normalizedPayload.media_id,
    sort_order: normalizedPayload.sort_order,
    is_active: normalizedPayload.is_active,
    created_at: new Date().toISOString(),
    storage_path: mediaRec?.storage_path ?? null,
    preview_url: mediaRec?.preview_url ?? null,
    mobile_media_id: payload.mobile_media_id ?? null,
    mobile_storage_path: mobilePath,
    mobile_preview_url: mobileMediaRec?.preview_url ?? null,
  };
  store.heroSlides.push(created);
  return created;
}

export async function adminDeleteHeroSlide(token: string, slideId: string): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.rpc('admin_delete_hero_slide', {
      p_token: token,
      p_slide_id: slideId,
    });
    if (error) handleSupabaseRpcError(error);
    return;
  }
  const store = assertPreviewToken(token);
  store.heroSlides = store.heroSlides.filter((s) => s.id !== slideId);
}

export async function adminListBanners(token: string): Promise<AdminBannerRow[]> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('banners')
      .select('id, key, title, subtitle, button_text, button_link, media_id, updated_at, media:media_id(storage_path)');
    if (error) handleSupabaseRpcError(error);
    return (data ?? [])
      .filter(
        (r) =>
          String(r.key) !== HERO_CAROUSEL_BANNER_KEY &&
          String(r.key) !== CATEGORY_DELIVERY_BANNER_KEY,
      )
      .map((r) => {
        const m = Array.isArray(r.media) ? r.media[0] : r.media;
        return {
          id: String(r.id),
          key: String(r.key),
          title: String(r.title),
          subtitle: String(r.subtitle ?? ''),
          button_text: String(r.button_text ?? 'Explore'),
          button_link: String(r.button_link ?? '/jewellery'),
          media_id: (r.media_id as string | null) ?? null,
          updated_at: String(r.updated_at ?? ''),
          storage_path: (m as { storage_path?: string } | null)?.storage_path ?? null,
        };
      });
  }
  const store = assertPreviewToken(token);
  return store.banners.filter(
    (b) => b.key !== HERO_CAROUSEL_BANNER_KEY && b.key !== CATEGORY_DELIVERY_BANNER_KEY,
  );
}

export async function adminUpsertBanner(
  token: string,
  payload: {
    key: string;
    title: string;
    subtitle: string;
    button_text: string;
    button_link: string;
    media_id: string | null;
  },
): Promise<DbBanner> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc('admin_upsert_banner', {
      p_token: token,
      p_payload: payload,
    });
    if (error) handleSupabaseRpcError(error);
    return data as DbBanner;
  }

  const store = assertPreviewToken(token);
  const mediaRec = payload.media_id ? store.media.get(payload.media_id) : null;
  const idx = store.banners.findIndex((b) => b.key === payload.key);
  const updated: AdminBannerRow = {
    id: idx >= 0 ? store.banners[idx].id : `banner-${Date.now()}`,
    ...payload,
    updated_at: new Date().toISOString(),
    storage_path: mediaRec?.storage_path ?? (idx >= 0 ? store.banners[idx].storage_path : null),
    preview_url: mediaRec?.preview_url ?? (idx >= 0 ? store.banners[idx].preview_url : null),
  };
  if (idx >= 0) store.banners[idx] = updated;
  else store.banners.push(updated);
  return updated;
}

// ============================================================================
// MEDIA PIPELINE (Edge Function admin-upload + Storage Signed URL + Register/Delete RPC)
// ============================================================================

export async function uploadWebpMediaPipeline(params: {
  token: string;
  folder: UploadFolder;
  mainBlob: Blob;
  thumbBlob: Blob;
  width: number;
  height: number;
  onProgress?: (percent: number, stage: string) => void;
  onStageResult?: (result: UploadStageResult) => void;
}): Promise<RegisteredMediaItem> {
  const { token, folder, mainBlob, thumbBlob, width, height, onProgress, onStageResult } = params;

  if (isSupabaseConfigured && supabase) {
    // Stage (d): Request signed upload URLs from "admin-upload" Edge Function
    const tEdgeStart = performance.now();
    let bucketName = 'ahra-media';
    let mainStoragePath = '';
    let mainUploadToken = '';
    let thumbStoragePath: string | null = null;
    let thumbUploadToken: string | null = null;

    try {
      onProgress?.(40, 'Uploading…');
      if (!token || !token.trim()) {
        throw new UploadStageError({
          stage: 'edge-function',
          stageLabel: UPLOAD_STAGE_LABELS['edge-function'],
          status: 401,
          code: '42501',
          message: 'Missing admin session token in sessionStorage. Please sign in again.',
        });
      }

      const { data: rawSignedData, error: fnError } = await supabase.functions.invoke<
        SignUploadResponse & {
          path?: string;
          token?: string;
          thumb?: {
            thumb_path?: string;
            path?: string;
            signed_url?: string;
            upload_token?: string;
            token?: string;
          } | null;
        }
      >('admin-upload', {
        body: {
          action: 'sign-upload',
          token: token.trim(),
          folder,
          contentType: 'image/webp',
          sizeBytes: mainBlob.size,
          includeThumb: true,
          thumbSizeBytes: thumbBlob.size,
        },
        headers: {
          'x-admin-token': token.trim(),
        },
      });

      if (fnError || !rawSignedData) {
        const extracted = await extractEdgeFunctionError(fnError);
        if (extracted.status === 401 || isAuthErrorMessage(extracted.message)) {
          if (typeof window !== 'undefined') {
            window.sessionStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
            window.dispatchEvent(new CustomEvent(ADMIN_SESSION_EXPIRED_EVENT));
          }
        }
        throw new UploadStageError({
          stage: 'edge-function',
          stageLabel: UPLOAD_STAGE_LABELS['edge-function'],
          status: extracted.status,
          code: extracted.code,
          message: extracted.message,
          details: extracted.details,
          hint: extracted.hint,
          raw: fnError,
        });
      }

      bucketName = (rawSignedData.bucket || 'ahra-media').trim() || 'ahra-media';
      mainStoragePath = sanitizeSignedStoragePath(rawSignedData.storage_path || rawSignedData.path);
      mainUploadToken = (rawSignedData.upload_token || rawSignedData.token || '').trim();
      if (!mainUploadToken) {
        throw new Error('Edge Function did not return an upload token for the main image.');
      }

      if (rawSignedData.thumb) {
        thumbStoragePath = sanitizeSignedStoragePath(
          rawSignedData.thumb.thumb_path || rawSignedData.thumb.path,
        );
        thumbUploadToken = (
          rawSignedData.thumb.upload_token ||
          rawSignedData.thumb.token ||
          ''
        ).trim();
        if (!thumbUploadToken) {
          throw new Error('Edge Function did not return an upload token for the thumbnail.');
        }
      }

      onStageResult?.({
        stage: 'edge-function',
        label: UPLOAD_STAGE_LABELS['edge-function'],
        status: 'pass',
        durationMs: Math.round(performance.now() - tEdgeStart),
        detail: `Signed paths ready in "${bucketName}": ${mainStoragePath}${thumbStoragePath ? ` + ${thumbStoragePath}` : ''}`,
      });
    } catch (err) {
      const stageErr =
        err instanceof UploadStageError
          ? err
          : new UploadStageError({
              stage: 'edge-function',
              stageLabel: UPLOAD_STAGE_LABELS['edge-function'],
              message: err instanceof Error ? err.message : String(err),
              raw: err,
            });
      logUploadStageError({
        stage: stageErr.stage,
        stageLabel: stageErr.stageLabel,
        message: stageErr.message,
        status: stageErr.status,
        code: stageErr.code,
        details: stageErr.details,
        hint: stageErr.hint,
        raw: stageErr.raw,
      });
      onStageResult?.({
        stage: 'edge-function',
        label: UPLOAD_STAGE_LABELS['edge-function'],
        status: 'fail',
        durationMs: Math.round(performance.now() - tEdgeStart),
        detail: stageErr.message,
      });
      throw stageErr;
    }

    // Stage (e): Upload main WebP blob directly to Storage via uploadToSignedUrl(path, token, blob)
    const tMainUpStart = performance.now();
    try {
      onProgress?.(60, 'Uploading…');
      const { error: mainUploadErr } = await supabase.storage
        .from(bucketName)
        .uploadToSignedUrl(mainStoragePath, mainUploadToken, mainBlob, {
          contentType: 'image/webp',
          upsert: false,
        });

      if (mainUploadErr) {
        const storageErr = mainUploadErr as {
          message?: string;
          statusCode?: string | number;
          error?: string;
        };
        const statusNum =
          storageErr.statusCode != null && !Number.isNaN(Number(storageErr.statusCode))
            ? Number(storageErr.statusCode)
            : null;
        throw new UploadStageError({
          stage: 'upload-main',
          stageLabel: UPLOAD_STAGE_LABELS['upload-main'],
          status: statusNum,
          code: storageErr.error ?? null,
          message: storageErr.message || 'Storage rejected main image upload.',
          details: `bucket=${bucketName}, path=${mainStoragePath}, size=${mainBlob.size}, type=${mainBlob.type}`,
          raw: mainUploadErr,
        });
      }

      onStageResult?.({
        stage: 'upload-main',
        label: UPLOAD_STAGE_LABELS['upload-main'],
        status: 'pass',
        durationMs: Math.round(performance.now() - tMainUpStart),
        detail: `Uploaded ${mainStoragePath} (${mainBlob.size} bytes)`,
      });
    } catch (err) {
      const stageErr =
        err instanceof UploadStageError
          ? err
          : new UploadStageError({
              stage: 'upload-main',
              stageLabel: UPLOAD_STAGE_LABELS['upload-main'],
              message: err instanceof Error ? err.message : String(err),
              raw: err,
            });
      logUploadStageError({
        stage: stageErr.stage,
        stageLabel: stageErr.stageLabel,
        message: stageErr.message,
        status: stageErr.status,
        code: stageErr.code,
        details: stageErr.details,
        hint: stageErr.hint,
        raw: stageErr.raw,
      });
      onStageResult?.({
        stage: 'upload-main',
        label: UPLOAD_STAGE_LABELS['upload-main'],
        status: 'fail',
        durationMs: Math.round(performance.now() - tMainUpStart),
        detail: stageErr.message,
      });
      throw stageErr;
    }

    // Stage (f): Upload 480px WebP thumbnail via uploadToSignedUrl(thumbPath, thumbToken, thumbBlob)
    const tThumbUpStart = performance.now();
    let uploadedThumbPath: string | null = null;
    try {
      onProgress?.(78, 'Uploading…');
      if (!thumbStoragePath || !thumbUploadToken) {
        throw new Error('Missing thumbnail signed upload path or token from admin-upload.');
      }

      const { error: thumbErr } = await supabase.storage
        .from(bucketName)
        .uploadToSignedUrl(thumbStoragePath, thumbUploadToken, thumbBlob, {
          contentType: 'image/webp',
          upsert: false,
        });

      if (thumbErr) {
        const storageErr = thumbErr as {
          message?: string;
          statusCode?: string | number;
          error?: string;
        };
        const statusNum =
          storageErr.statusCode != null && !Number.isNaN(Number(storageErr.statusCode))
            ? Number(storageErr.statusCode)
            : null;
        throw new UploadStageError({
          stage: 'upload-thumb',
          stageLabel: UPLOAD_STAGE_LABELS['upload-thumb'],
          status: statusNum,
          code: storageErr.error ?? null,
          message: storageErr.message || 'Storage rejected thumbnail upload.',
          details: `bucket=${bucketName}, path=${thumbStoragePath}, size=${thumbBlob.size}, type=${thumbBlob.type}`,
          raw: thumbErr,
        });
      }

      uploadedThumbPath = thumbStoragePath;
      onStageResult?.({
        stage: 'upload-thumb',
        label: UPLOAD_STAGE_LABELS['upload-thumb'],
        status: 'pass',
        durationMs: Math.round(performance.now() - tThumbUpStart),
        detail: `Uploaded ${uploadedThumbPath} (${thumbBlob.size} bytes)`,
      });
    } catch (err) {
      const stageErr =
        err instanceof UploadStageError
          ? err
          : new UploadStageError({
              stage: 'upload-thumb',
              stageLabel: UPLOAD_STAGE_LABELS['upload-thumb'],
              message: err instanceof Error ? err.message : String(err),
              raw: err,
            });
      logUploadStageError({
        stage: stageErr.stage,
        stageLabel: stageErr.stageLabel,
        message: stageErr.message,
        status: stageErr.status,
        code: stageErr.code,
        details: stageErr.details,
        hint: stageErr.hint,
        raw: stageErr.raw,
      });
      onStageResult?.({
        stage: 'upload-thumb',
        label: UPLOAD_STAGE_LABELS['upload-thumb'],
        status: 'fail',
        durationMs: Math.round(performance.now() - tThumbUpStart),
        detail: stageErr.message,
      });
      throw stageErr;
    }

    // Stage (g): Register uploaded media row in Postgres via admin_register_media RPC
    const tRegStart = performance.now();
    try {
      onProgress?.(92, 'Finishing upload…');
      const { data: mediaId, error: regError, status: regStatus } = await supabase.rpc(
        'admin_register_media',
        {
          p_token: token.trim(),
          p_storage_path: mainStoragePath,
          p_thumb_path: uploadedThumbPath,
          p_width: width,
          p_height: height,
          p_size_bytes: mainBlob.size,
        },
      );

      if (regError || !mediaId) {
        const errDetails: UploadErrorDetails = {
          stage: 'register-media',
          stageLabel: UPLOAD_STAGE_LABELS['register-media'],
          status: regStatus ?? null,
          code: regError?.code ?? null,
          message: regError?.message || 'admin_register_media did not return a media ID.',
          details: regError?.details ?? null,
          hint: regError?.hint ?? null,
          raw: regError,
        };
        if (regError && (regError.code === '42501' || isAuthErrorMessage(regError.message))) {
          if (typeof window !== 'undefined') {
            window.sessionStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
            window.dispatchEvent(new CustomEvent(ADMIN_SESSION_EXPIRED_EVENT));
          }
        }
        throw new UploadStageError(errDetails);
      }

      onStageResult?.({
        stage: 'register-media',
        label: UPLOAD_STAGE_LABELS['register-media'],
        status: 'pass',
        durationMs: Math.round(performance.now() - tRegStart),
        detail: `Registered media_id=${String(mediaId)}`,
      });

      onProgress?.(100, 'Uploaded');
      return {
        media_id: String(mediaId),
        storage_path: mainStoragePath,
        thumb_path: uploadedThumbPath,
        width,
        height,
        size_bytes: mainBlob.size,
      };
    } catch (err) {
      const stageErr =
        err instanceof UploadStageError
          ? err
          : new UploadStageError({
              stage: 'register-media',
              stageLabel: UPLOAD_STAGE_LABELS['register-media'],
              message: err instanceof Error ? err.message : String(err),
              raw: err,
            });
      logUploadStageError({
        stage: stageErr.stage,
        stageLabel: stageErr.stageLabel,
        message: stageErr.message,
        status: stageErr.status,
        code: stageErr.code,
        details: stageErr.details,
        hint: stageErr.hint,
        raw: stageErr.raw,
      });
      onStageResult?.({
        stage: 'register-media',
        label: UPLOAD_STAGE_LABELS['register-media'],
        status: 'fail',
        durationMs: Math.round(performance.now() - tRegStart),
        detail: stageErr.message,
      });
      throw stageErr;
    }
  }

  // Preview mode simulation: stores browser-converted WebP object URL & registers media ID
  const store = assertPreviewToken(token);
  const id = crypto.randomUUID ? crypto.randomUUID() : `media-${Date.now()}`;
  const storagePath = `${folder}/${id}.webp`;
  const thumbPath = `thumbs/${id}.webp`;

  onProgress?.(45, 'Uploading…');
  await new Promise((r) => setTimeout(r, 80));
  onStageResult?.({
    stage: 'edge-function',
    label: UPLOAD_STAGE_LABELS['edge-function'],
    status: 'pass',
    durationMs: 80,
    detail: `Preview signed paths: ${storagePath} + ${thumbPath}`,
  });

  onProgress?.(65, 'Uploading…');
  await new Promise((r) => setTimeout(r, 80));
  onStageResult?.({
    stage: 'upload-main',
    label: UPLOAD_STAGE_LABELS['upload-main'],
    status: 'pass',
    durationMs: 80,
    detail: `Stored ${storagePath} (${mainBlob.size} bytes)`,
  });

  onProgress?.(82, 'Uploading…');
  await new Promise((r) => setTimeout(r, 60));
  onStageResult?.({
    stage: 'upload-thumb',
    label: UPLOAD_STAGE_LABELS['upload-thumb'],
    status: 'pass',
    durationMs: 60,
    detail: `Stored ${thumbPath} (${thumbBlob.size} bytes)`,
  });

  onProgress?.(94, 'Finishing upload…');
  const previewUrl = URL.createObjectURL(mainBlob);
  store.media.set(id, {
    id,
    storage_path: storagePath,
    thumb_path: thumbPath,
    preview_url: previewUrl,
  });
  onStageResult?.({
    stage: 'register-media',
    label: UPLOAD_STAGE_LABELS['register-media'],
    status: 'pass',
    durationMs: 25,
    detail: `Registered media_id=${id}`,
  });

  onProgress?.(100, 'Uploaded');
  return {
    media_id: id,
    storage_path: storagePath,
    thumb_path: thumbPath,
    width,
    height,
    size_bytes: mainBlob.size,
    preview_url: previewUrl,
  };
}

export async function adminDeleteMedia(token: string, mediaId: string): Promise<void> {
  if (!mediaId) return;
  if (isSupabaseConfigured && supabase) {
    const { error: fnError } = await supabase.functions.invoke('admin-upload', {
      body: {
        action: 'delete-media',
        token,
        mediaId,
      },
      headers: {
        'x-admin-token': token,
      },
    });
    if (fnError) {
      // Fallback to direct DB RPC if Edge Function returned an error on storage removal
      const { error: rpcErr } = await supabase.rpc('admin_delete_media', {
        p_token: token,
        p_media_id: mediaId,
      });
      if (rpcErr) handleSupabaseRpcError(rpcErr);
    }
    return;
  }

  const store = assertPreviewToken(token);
  const existing = store.media.get(mediaId);
  if (existing?.preview_url && existing.preview_url.startsWith('blob:')) {
    try {
      URL.revokeObjectURL(existing.preview_url);
    } catch {
      // Ignore revoke errors
    }
  }
  store.media.delete(mediaId);
}
