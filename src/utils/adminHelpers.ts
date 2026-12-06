import type { DiscountType, OrderStatus } from '../types/database';
import { formatINR } from './cart';
import { normalizeIndianPhone } from '../lib/adminUploadValidation';

export const MAX_RAW_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB before client WebP conversion
export const MAX_MAIN_IMAGE_DIMENSION = 1600;
export const MAX_THUMB_DIMENSION = 480;
export const WEBP_QUALITY = 0.85;

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

const ALLOWED_IMAGE_EXTENSIONS = /\.(jpe?g|png|webp|heic|heif)$/i;

/**
 * Generates a URL-safe slug from a product or category name.
 */
export function slugifyText(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Auto-calculates sale price from MRP and optional percent or flat discount.
 * Returns null if no valid discount applies.
 */
export function calculateAutoSalePrice(
  price: number,
  discountType: DiscountType | null | '',
  discountValue: number | null,
): number | null {
  if (!Number.isFinite(price) || price <= 0) return null;
  if (!discountType || discountValue === null || !Number.isFinite(discountValue) || discountValue <= 0) {
    return null;
  }

  let sale = price;
  if (discountType === 'percent') {
    const pct = Math.min(99, Math.max(0, discountValue));
    sale = Math.round(price * (1 - pct / 100));
  } else if (discountType === 'flat') {
    sale = Math.round(Math.max(1, price - discountValue));
  }

  return sale < price ? sale : null;
}

/**
 * Computes resized dimensions preserving aspect ratio so the longest side is at most maxSide.
 * Never upscales images smaller than maxSide.
 */
export function computeResizedDimensions(
  width: number,
  height: number,
  maxSide: number,
): { width: number; height: number } {
  const safeW = Math.max(1, Math.round(width));
  const safeH = Math.max(1, Math.round(height));
  const longest = Math.max(safeW, safeH);

  if (longest <= maxSide) {
    return { width: safeW, height: safeH };
  }

  const scale = maxSide / longest;
  return {
    width: Math.max(1, Math.round(safeW * scale)),
    height: Math.max(1, Math.round(safeH * scale)),
  };
}

/**
 * Validates raw uploaded image file before WebP conversion (jpg/png/webp/heic, max 10 MB).
 */
export function validateRawImageFile(file: {
  name: string;
  type: string;
  size: number;
}): { valid: true } | { valid: false; error: string } {
  if (!Number.isFinite(file.size) || file.size <= 0) {
    return { valid: false, error: `"${file.name}" appears to be empty.` };
  }
  if (file.size > MAX_RAW_IMAGE_BYTES) {
    return {
      valid: false,
      error: `"${file.name}" exceeds the 10 MB limit (${formatFileSize(file.size)}).`,
    };
  }
  const mime = (file.type || '').toLowerCase();
  const hasAllowedMime = mime ? ALLOWED_IMAGE_MIME_TYPES.has(mime) : false;
  const hasAllowedExt = ALLOWED_IMAGE_EXTENSIONS.test(file.name || '');

  if (!hasAllowedMime && !hasAllowedExt) {
    return {
      valid: false,
      error: `"${file.name}" is not a supported image format. Use JPG, PNG, WebP, or HEIC.`,
    };
  }

  return { valid: true };
}

/**
 * Formats byte count into a clean KB/MB label.
 */
export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Computes percentage change between current and previous periods.
 */
export function computePercentDelta(current: number, previous: number): number {
  if (!Number.isFinite(previous) || previous <= 0) {
    return current > 0 ? 100 : 0;
  }
  return Math.round(((current - previous) / previous) * 100);
}

/**
 * Builds a WhatsApp link to message a customer about their order status.
 */
export function buildCustomerStatusWhatsAppUrl(params: {
  customerPhone: string;
  customerName: string;
  orderCode: string;
  status: OrderStatus;
  trackingNumber?: string | null;
}): string {
  const digits = normalizeIndianPhone(params.customerPhone);
  const lines = [
    `Hello ${params.customerName.trim() || 'Customer'} 👋`,
    `Update from AHRA FASHION | JEWELS for your order ${params.orderCode}:`,
    `Current Status: ${params.status}`,
  ];

  if (params.trackingNumber?.trim()) {
    lines.push(`Tracking Number: ${params.trackingNumber.trim()}`);
  }

  lines.push(
    'You can track your order anytime at https://www.ahrafashion.in/track-order',
    'Thank you for shopping with AHRA FASHION | JEWELS!',
  );

  return `https://wa.me/91${digits}?text=${encodeURIComponent(lines.join('\n'))}`;
}

/**
 * Builds a WhatsApp link sending UPI payment instructions to the customer.
 */
export function buildSendUpiDetailsWhatsAppUrl(params: {
  customerPhone: string;
  customerName: string;
  orderCode: string;
  total: number;
  upiId?: string | null;
}): string {
  const digits = normalizeIndianPhone(params.customerPhone);
  const upiDisplay = params.upiId?.trim() || 'ahrafashion@upi';
  const lines = [
    `Hello ${params.customerName.trim() || 'Customer'} 👋`,
    `Thank you for your order ${params.orderCode} with AHRA FASHION | JEWELS!`,
    `Total Payable (UPI Only): ${formatINR(params.total)}`,
    `UPI ID: ${upiDisplay}`,
    'Please complete the UPI payment and share the payment screenshot or UTR / UPI reference number here so we can confirm and dispatch your order.',
    'Note: UPI Only & No COD. Strict No Return and No Refund policy applies.',
    'Website: www.ahrafashion.in',
  ];

  return `https://wa.me/91${digits}?text=${encodeURIComponent(lines.join('\n'))}`;
}

/**
 * Safely serializes tabular data into RFC-4180 CSV with formula-injection neutralization.
 */
export function buildSafeCsv(headers: string[], rows: Array<Array<string | number | null | undefined>>): string {
  const escapeCell = (raw: string | number | null | undefined): string => {
    let str = raw === null || raw === undefined ? '' : String(raw);
    // Prevent CSV formula execution in spreadsheet software
    if (/^[=+\-@\t\r]/.test(str)) {
      str = `'${str}`;
    }
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => row.map(escapeCell).join(',')),
  ];
  return lines.join('\r\n');
}

/**
 * Reorders an array immutably by moving an item from sourceIndex to targetIndex.
 */
export function reorderArray<T>(items: T[], sourceIndex: number, targetIndex: number): T[] {
  if (
    sourceIndex === targetIndex ||
    sourceIndex < 0 ||
    targetIndex < 0 ||
    sourceIndex >= items.length ||
    targetIndex >= items.length
  ) {
    return items;
  }
  const next = [...items];
  const [moved] = next.splice(sourceIndex, 1);
  next.splice(targetIndex, 0, moved);
  return next;
}

const JEWELRY_CATEGORY_RE =
  /\b(jewel(?:le)?ry|jewels?|necklaces?|earrings?|bangles?|rings?|bracelets?|pendants?|jhumkas?|chokers?|anklets?|brooch(?:es)?|maang|kundan)\b/i;

/**
 * Returns true if a category or subcategory name/slug represents jewellery that typically has no sizes.
 */
export function isJewelryCategoryName(value?: string | null): boolean {
  if (!value) return false;
  return JEWELRY_CATEGORY_RE.test(value.replace(/[-_]+/g, ' '));
}

/**
 * Resolves whether a saved product uses sizes, inferring from sizes[] on older products without hasSizes.
 */
export function resolveProductHasSizes(product: {
  hasSizes?: boolean;
  sizes?: string[] | null;
}): boolean {
  if (typeof product.hasSizes === 'boolean') {
    return product.hasSizes;
  }
  return Array.isArray(product.sizes) && product.sizes.length > 0;
}

export interface SecretTapState {
  count: number;
  lastTapAt: number;
}

/**
 * Tracks rapid consecutive clicks/taps within a rolling time window and triggers once
 * the exact target tap count is reached, then resets the counter.
 */
export function recordSecretTap(
  state: SecretTapState,
  nowMs: number,
  options: { requiredTaps?: number; windowMs?: number } = {},
): { nextState: SecretTapState; triggered: boolean } {
  const requiredTaps = Math.max(1, options.requiredTaps ?? 5);
  const windowMs = Math.max(100, options.windowMs ?? 2500);
  const withinWindow = state.count > 0 && nowMs - state.lastTapAt <= windowMs;
  const nextCount = withinWindow ? state.count + 1 : 1;

  if (nextCount >= requiredTaps) {
    return {
      nextState: { count: 0, lastTapAt: 0 },
      triggered: true,
    };
  }

  return {
    nextState: { count: nextCount, lastTapAt: nowMs },
    triggered: false,
  };
}


