import type { DbShippingZone, PlaceOrderResult } from '../types/database';
import { formatINR } from './cart';
import {
  isValidIndianPhone,
  isValidIndianPincode,
  normalizeIndianPhone,
} from '../lib/adminUploadValidation';

export const DEFAULT_WHATSAPP_NUMBER = '919585262522';
export const SAVED_ADDRESS_STORAGE_KEY = 'ahra_saved_address_v1';
export const LAST_ORDER_CONFIRMATION_STORAGE_KEY = 'ahra_last_order_confirmation_v1';

export const INDIAN_STATES: readonly string[] = [
  'Andaman and Nicobar Islands',
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chandigarh',
  'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Ladakh',
  'Lakshadweep',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
];

export interface DeliveryDetails {
  fullName: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  notes?: string;
}

export type DeliveryFieldErrors = Partial<Record<keyof DeliveryDetails, string>>;

export interface ShippingQuote {
  charge: number;
  zoneName: string;
  estDaysMin: number;
  estDaysMax: number;
  isFree: boolean;
  freeThresholdApplied: boolean;
}

export interface WhatsAppOrderItemSummary {
  name: string;
  size: string | null;
  qty: number;
  unitPrice: number;
}

export interface WhatsAppOrderMessageInput {
  orderCode: string;
  customerName: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  items: WhatsAppOrderItemSummary[];
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
}

export interface ConfirmedOrderState {
  order: PlaceOrderResult;
  customer: DeliveryDetails;
  items: WhatsAppOrderItemSummary[];
  couponCode: string | null;
  whatsappUrl: string;
  whatsappBlocked: boolean;
  createdAt: string;
}

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

function normalizeStateKey(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, '');
}

/**
 * Validates Step 1 delivery details client-side before moving to Payment / Review
 * or invoking the place_order RPC.
 */
export function validateDeliveryDetails(details: DeliveryDetails): {
  valid: boolean;
  errors: DeliveryFieldErrors;
  normalizedPhone: string;
} {
  const errors: DeliveryFieldErrors = {};
  const normalizedPhone = normalizeIndianPhone(details.phone);

  if (!details.fullName.trim() || details.fullName.trim().length < 2) {
    errors.fullName = 'Please enter your full name.';
  }
  if (!isValidIndianPhone(details.phone)) {
    errors.phone = 'Enter a valid 10-digit Indian mobile number.';
  }
  if (!EMAIL_PATTERN.test(details.email.trim())) {
    errors.email = 'Enter a valid email address.';
  }
  if (!details.address.trim() || details.address.trim().length < 5) {
    errors.address = 'Please enter your complete street address.';
  }
  if (!details.city.trim()) {
    errors.city = 'Please enter your city or town.';
  }
  if (!details.state.trim()) {
    errors.state = 'Please select your state.';
  }
  if (!isValidIndianPincode(details.pincode)) {
    errors.pincode = 'Enter a valid 6-digit Indian pincode.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    normalizedPhone,
  };
}

/**
 * Computes live shipping cost using shipping_zones data + free delivery threshold setting.
 * Mirrors the exact matching logic in Supabase place_order RPC:
 * - Tamil Nadu = Free (₹0)
 * - Other states = configured zone charge (default ₹100)
 * - Honors free_delivery_enabled & free_delivery_threshold on net subtotal (subtotal - discount)
 */
export function computeZoneShipping(params: {
  state: string;
  shippingZones: DbShippingZone[];
  netSubtotal: number;
  freeDeliveryEnabled: boolean;
  freeDeliveryThreshold: number;
}): ShippingQuote | null {
  const trimmedState = params.state.trim();
  if (!trimmedState) return null;

  const stateKey = normalizeStateKey(trimmedState);
  const activeZones = params.shippingZones.filter((z) => z.is_active);

  // 1. Exact state match (sorted by lowest charge first, matching SQL ORDER BY sz.charge ASC)
  const exactMatches = activeZones
    .filter((zone) =>
      zone.states.some((st) => normalizeStateKey(st) === stateKey),
    )
    .sort((a, b) => Number(a.charge) - Number(b.charge));

  let matchedZone = exactMatches[0] ?? null;

  // 2. Fallback to default "Other Indian States" / empty-states zone
  if (!matchedZone) {
    const fallbackZones = activeZones
      .filter(
        (zone) =>
          zone.states.length === 0 || zone.name.toLowerCase().includes('other'),
      )
      .sort((a, b) => Number(a.charge) - Number(b.charge));
    matchedZone = fallbackZones[0] ?? null;
  }

  const isTamilNadu = stateKey === 'tamilnadu';
  let charge = matchedZone
    ? Number(matchedZone.charge)
    : isTamilNadu
      ? 0
      : 100;

  let freeThresholdApplied = false;
  if (
    charge > 0 &&
    params.freeDeliveryEnabled &&
    params.freeDeliveryThreshold > 0 &&
    params.netSubtotal >= params.freeDeliveryThreshold
  ) {
    charge = 0;
    freeThresholdApplied = true;
  }

  return {
    charge,
    zoneName:
      matchedZone?.name ?? (isTamilNadu ? 'Tamil Nadu' : 'Other Indian States'),
    estDaysMin: matchedZone?.est_days_min ?? (isTamilNadu ? 2 : 4),
    estDaysMax: matchedZone?.est_days_max ?? (isTamilNadu ? 4 : 7),
    isFree: charge === 0,
    freeThresholdApplied,
  };
}

export const CATEGORY_DELIVERY_BANNER_KEY = 'category_delivery_charges';

export interface CategoryDeliveryInput {
  id: string;
  name: string;
  slug: string;
  parentId?: string | null;
  deliveryCharge?: number | null;
}

export interface ProductCategoryRef {
  id: string;
  categoryId: string;
  categorySlug?: string;
  subcategoryId?: string | null;
  subcategorySlug?: string | null;
}

export interface CartDeliveryItemInput {
  productId: string;
  quantity: number;
  category?: string;
  categoryId?: string;
  subcategoryId?: string | null;
}

export interface CategoryDeliveryBreakdownItem {
  categoryId: string;
  categoryName: string;
  unitCharge: number;
  quantity: number;
  lineTotal: number;
}

export interface CategoryDeliveryQuote {
  totalCharge: number;
  isFree: boolean;
  totalBillableUnits: number;
  breakdown: CategoryDeliveryBreakdownItem[];
}

export function normalizeDeliveryCharge(value: unknown): number {
  if (value === null || value === undefined || value === '') return 0;
  const num =
    typeof value === 'number'
      ? value
      : typeof value === 'string'
        ? Number(value.trim())
        : Number.NaN;
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.round(num * 100) / 100;
}

export function parseCategoryDeliveryMap(rawSubtitle: string | null | undefined): Record<string, number> {
  const trimmed = (rawSubtitle ?? '').trim();
  if (!trimmed) return {};
  try {
    const parsed = JSON.parse(trimmed) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    const out: Record<string, number> = {};
    for (const [key, val] of Object.entries(parsed as Record<string, unknown>)) {
      if (key.trim()) {
        out[key.trim()] = normalizeDeliveryCharge(val);
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function encodeCategoryDeliveryMap(map: Record<string, number>): string {
  const clean: Record<string, number> = {};
  for (const [key, val] of Object.entries(map)) {
    const k = key.trim();
    if (!k) continue;
    clean[k] = normalizeDeliveryCharge(val);
  }
  return JSON.stringify(clean);
}

/**
 * Resolves the per-product delivery fee from the product's subcategory or parent category.
 * If a subcategory has an explicit charge > 0, that rate applies; otherwise falls back to
 * the parent category's delivery charge (or slug match if IDs are unavailable).
 */
export function resolveProductDeliveryCharge(params: {
  categoryId?: string | null;
  subcategoryId?: string | null;
  categorySlug?: string | null;
  categories: CategoryDeliveryInput[];
}): { categoryId: string; categoryName: string; unitCharge: number } {
  const { categoryId, subcategoryId, categorySlug, categories } = params;

  const byId = new Map<string, CategoryDeliveryInput>();
  const bySlug = new Map<string, CategoryDeliveryInput>();
  for (const cat of categories) {
    byId.set(cat.id, cat);
    if (cat.slug) {
      bySlug.set(cat.slug.trim().toLowerCase(), cat);
    }
  }

  const subCat = subcategoryId ? byId.get(subcategoryId) : undefined;
  const parentCat =
    (categoryId ? byId.get(categoryId) : undefined) ??
    (categorySlug ? bySlug.get(categorySlug.trim().toLowerCase()) : undefined);

  if (subCat) {
    const subCharge = normalizeDeliveryCharge(subCat.deliveryCharge);
    if (subCharge > 0) {
      return {
        categoryId: subCat.id,
        categoryName: subCat.name,
        unitCharge: subCharge,
      };
    }
  }

  if (parentCat) {
    return {
      categoryId: parentCat.id,
      categoryName: parentCat.name,
      unitCharge: normalizeDeliveryCharge(parentCat.deliveryCharge),
    };
  }

  if (subCat) {
    return {
      categoryId: subCat.id,
      categoryName: subCat.name,
      unitCharge: normalizeDeliveryCharge(subCat.deliveryCharge),
    };
  }

  return {
    categoryId: categoryId || categorySlug || 'general',
    categoryName: categorySlug || 'Standard',
    unitCharge: 0,
  };
}

/**
 * Computes total checkout delivery charges by summing (unit category delivery fee × quantity)
 * across every item in the cart.
 */
export function computeCategoryDeliveryShipping(params: {
  items: CartDeliveryItemInput[];
  categories: CategoryDeliveryInput[];
  products?: ProductCategoryRef[];
}): CategoryDeliveryQuote {
  const productById = new Map<string, ProductCategoryRef>();
  for (const prod of params.products ?? []) {
    productById.set(prod.id, prod);
  }

  const breakdownMap = new Map<string, CategoryDeliveryBreakdownItem>();
  let totalCharge = 0;
  let totalBillableUnits = 0;

  for (const item of params.items) {
    const qty = Math.max(0, Math.floor(Number(item.quantity) || 0));
    if (qty <= 0) continue;

    const prod = productById.get(item.productId);
    const resolved = resolveProductDeliveryCharge({
      categoryId: prod?.categoryId ?? item.categoryId ?? null,
      subcategoryId: prod?.subcategoryId ?? item.subcategoryId ?? null,
      categorySlug: prod?.categorySlug ?? item.category ?? null,
      categories: params.categories,
    });

    if (resolved.unitCharge <= 0) continue;

    const lineTotal = Math.round(resolved.unitCharge * qty * 100) / 100;
    totalCharge = Math.round((totalCharge + lineTotal) * 100) / 100;
    totalBillableUnits += qty;

    const bucketKey = `${resolved.categoryId}::${resolved.unitCharge}`;
    const existing = breakdownMap.get(bucketKey);
    if (existing) {
      existing.quantity += qty;
      existing.lineTotal = Math.round((existing.lineTotal + lineTotal) * 100) / 100;
    } else {
      breakdownMap.set(bucketKey, {
        categoryId: resolved.categoryId,
        categoryName: resolved.categoryName,
        unitCharge: resolved.unitCharge,
        quantity: qty,
        lineTotal,
      });
    }
  }

  return {
    totalCharge,
    isFree: totalCharge <= 0,
    totalBillableUnits,
    breakdown: Array.from(breakdownMap.values()),
  };
}

/**
 * Formats a WhatsApp number for https://wa.me/<number>.
 * Always falls back to 919585262522 if unset or placeholder.
 */
export function formatWhatsAppPhone(rawNumber?: string | null): string {
  const digits = (rawNumber ?? '').replace(/\D/g, '');
  if (!digits || digits.length < 10) {
    return DEFAULT_WHATSAPP_NUMBER;
  }
  if (digits.length === 10) {
    return `91${digits}`;
  }
  return digits;
}

/**
 * Formats the exact WhatsApp order confirmation message using server-returned totals.
 */
export function buildWhatsAppOrderMessage(input: WhatsAppOrderMessageInput): string {
  const itemLines = input.items.map((item, idx) => {
    const sizeLabel = item.size && item.size.trim() ? item.size.trim() : 'Free Size';
    return `${idx + 1}. ${item.name} | Size ${sizeLabel} | Qty ${item.qty} | ${formatINR(item.unitPrice)}`;
  });

  const shippingLine =
    input.shipping <= 0 ? 'Shipping: Free' : `Shipping: ${formatINR(input.shipping)}`;

  const lines = [
    'Hello Ahra Fashion 👋',
    "I'd like to place an order.",
    `Order ID: ${input.orderCode}`,
    `Name: ${input.customerName.trim()}`,
    `Phone: ${normalizeIndianPhone(input.phone)}`,
    `Address: ${input.address.trim()}, ${input.city.trim()}, ${input.state.trim()} - ${input.pincode.trim()}`,
    'Items:',
    ...itemLines,
    `Subtotal: ${formatINR(input.subtotal)}`,
  ];

  if (input.discount > 0) {
    lines.push(`Discount: -${formatINR(input.discount)}`);
  }

  lines.push(
    shippingLine,
    `Total: ${formatINR(input.total)}`,
    'Payment: UPI only. Please share the UPI details/QR.',
    'Website: www.ahrafashion.in',
  );

  return lines.join('\n');
}

export function buildWhatsAppOrderUrl(
  whatsappNumber: string | null | undefined,
  input: WhatsAppOrderMessageInput,
): string {
  const phone = formatWhatsAppPhone(whatsappNumber);
  const message = buildWhatsAppOrderMessage(input);
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}
