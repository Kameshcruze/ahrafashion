import type { CartItem, WishlistItem } from '../types';

export const CART_STORAGE_KEY = 'ahra_fashion_cart_v1';
export const WISHLIST_STORAGE_KEY = 'ahra_fashion_wishlist_v1';

export const TAMIL_NADU_STATE = 'Tamil Nadu';
export const DEFAULT_OTHER_STATE_SHIPPING = 100;

export function getEffectivePrice(price: number, salePrice: number | null): number {
  if (typeof salePrice === 'number' && salePrice > 0 && salePrice < price) {
    return salePrice;
  }
  return price;
}

export function getCartItemKey(productId: string, size: string | null): string {
  return `${productId}::${size ?? 'default'}`;
}

export function addItemToCart(items: CartItem[], incoming: CartItem): CartItem[] {
  const safeQty = Math.max(1, Math.floor(incoming.quantity || 1));
  const incomingKey = getCartItemKey(incoming.productId, incoming.size);
  const existingIndex = items.findIndex(
    (item) => getCartItemKey(item.productId, item.size) === incomingKey,
  );

  if (existingIndex >= 0) {
    return items.map((item, idx) =>
      idx === existingIndex ? { ...item, quantity: item.quantity + safeQty } : item,
    );
  }

  return [...items, { ...incoming, quantity: safeQty }];
}

export function updateCartQuantity(
  items: CartItem[],
  productId: string,
  size: string | null,
  quantity: number,
): CartItem[] {
  const targetKey = getCartItemKey(productId, size);
  if (quantity <= 0) {
    return items.filter((item) => getCartItemKey(item.productId, item.size) !== targetKey);
  }
  const safeQty = Math.floor(quantity);
  return items.map((item) =>
    getCartItemKey(item.productId, item.size) === targetKey ? { ...item, quantity: safeQty } : item,
  );
}

export function removeCartItem(
  items: CartItem[],
  productId: string,
  size: string | null,
): CartItem[] {
  const targetKey = getCartItemKey(productId, size);
  return items.filter((item) => getCartItemKey(item.productId, item.size) !== targetKey);
}

export function calculateShippingCharge(
  stateName: string | null | undefined,
  subtotal: number,
  otherStateCharge: number = DEFAULT_OTHER_STATE_SHIPPING,
): number | null {
  if (subtotal <= 0) return 0;
  const trimmed = stateName?.trim().toLowerCase();
  if (!trimmed) return null; // Calculated at checkout
  if (trimmed === 'tamil nadu' || trimmed === 'tamilnadu' || trimmed === 'tn') {
    return 0;
  }
  return Math.max(0, otherStateCharge);
}

export function calculateCartSummary(
  items: CartItem[],
  stateName?: string | null,
  discountAmount: number = 0,
  otherStateCharge: number = DEFAULT_OTHER_STATE_SHIPPING,
) {
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = items.reduce(
    (sum, item) => sum + getEffectivePrice(item.price, item.salePrice) * item.quantity,
    0,
  );
  const appliedDiscount = Math.min(subtotal, Math.max(0, discountAmount));
  const shipping = calculateShippingCharge(stateName, subtotal, otherStateCharge);
  const total = Math.max(0, subtotal - appliedDiscount) + (shipping ?? 0);

  return {
    itemCount,
    subtotal,
    discount: appliedDiscount,
    shipping,
    total,
  };
}

export function toggleWishlistItem(
  items: WishlistItem[],
  candidate: WishlistItem,
): { items: WishlistItem[]; added: boolean } {
  const exists = items.some((item) => item.productId === candidate.productId);
  if (exists) {
    return {
      items: items.filter((item) => item.productId !== candidate.productId),
      added: false,
    };
  }
  return {
    items: [candidate, ...items],
    added: true,
  };
}

export function formatINR(amount: number): string {
  const rounded = Math.round(amount);
  return `₹${rounded.toLocaleString('en-IN')}`;
}

export function parseStoredJson<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}
