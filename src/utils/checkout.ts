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
