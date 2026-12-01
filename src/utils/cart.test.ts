import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addItemToCart,
  calculateCartSummary,
  calculateShippingCharge,
  formatINR,
  removeCartItem,
  toggleWishlistItem,
  updateCartQuantity,
} from './cart';
import type { CartItem, WishlistItem } from '../types';

const sampleDress: CartItem = {
  productId: 'prod-1',
  slug: 'lavender-anarkali-set',
  name: 'Lavender Embroidered Anarkali Set',
  category: 'dresses',
  price: 3499,
  salePrice: 2999,
  size: 'M',
  quantity: 1,
  imagePath: 'products/lavender-anarkali.jpg',
};

const sampleJewel: CartItem = {
  productId: 'prod-2',
  slug: 'temple-jhumka-earrings',
  name: 'Temple Jhumka Earrings',
  category: 'jewellery',
  price: 699,
  salePrice: null,
  size: null,
  quantity: 1,
  imagePath: 'products/temple-jhumka.jpg',
};

test('addItemToCart adds new items and merges quantities for same product+size', () => {
  let cart = addItemToCart([], sampleDress);
  assert.equal(cart.length, 1);
  assert.equal(cart[0].quantity, 1);

  cart = addItemToCart(cart, { ...sampleDress, quantity: 2 });
  assert.equal(cart.length, 1);
  assert.equal(cart[0].quantity, 3);

  // Different size creates a distinct line item
  cart = addItemToCart(cart, { ...sampleDress, size: 'L', quantity: 1 });
  assert.equal(cart.length, 2);
});

test('updateCartQuantity updates quantity and removes item when quantity <= 0', () => {
  const initial = [sampleDress, sampleJewel];
  const updated = updateCartQuantity(initial, 'prod-1', 'M', 4);
  assert.equal(updated[0].quantity, 4);

  const removed = updateCartQuantity(updated, 'prod-1', 'M', 0);
  assert.equal(removed.length, 1);
  assert.equal(removed[0].productId, 'prod-2');
});

test('removeCartItem removes only the matching product+size entry', () => {
  const initial = [sampleDress, { ...sampleDress, size: 'L' }];
  const after = removeCartItem(initial, 'prod-1', 'M');
  assert.equal(after.length, 1);
  assert.equal(after[0].size, 'L');
});

test('calculateShippingCharge applies free delivery in Tamil Nadu and charges other states', () => {
  assert.equal(calculateShippingCharge('Tamil Nadu', 2999), 0);
  assert.equal(calculateShippingCharge('tamilnadu', 2999), 0);
  assert.equal(calculateShippingCharge('Karnataka', 2999), 100);
  assert.equal(calculateShippingCharge('Maharashtra', 2999, 120), 120);
  assert.equal(calculateShippingCharge('', 2999), null);
});

test('calculateCartSummary computes subtotal using salePrice, shipping, and discount', () => {
  const summaryTN = calculateCartSummary([sampleDress, sampleJewel], 'Tamil Nadu', 200);
  assert.equal(summaryTN.itemCount, 2);
  assert.equal(summaryTN.subtotal, 3698);
  assert.equal(summaryTN.shipping, 0);
  assert.equal(summaryTN.total, 3498);

  const summaryKA = calculateCartSummary([sampleDress, sampleJewel], 'Karnataka', 0, 100);
  assert.equal(summaryKA.shipping, 100);
  assert.equal(summaryKA.total, 3798);
});

test('toggleWishlistItem adds and removes items idempotently', () => {
  const wish: WishlistItem = {
    productId: 'prod-1',
    slug: 'lavender-anarkali-set',
    name: 'Lavender Embroidered Anarkali Set',
    category: 'dresses',
    price: 3499,
    salePrice: 2999,
    imagePath: 'products/lavender-anarkali.jpg',
  };

  const first = toggleWishlistItem([], wish);
  assert.equal(first.added, true);
  assert.equal(first.items.length, 1);

  const second = toggleWishlistItem(first.items, wish);
  assert.equal(second.added, false);
  assert.equal(second.items.length, 0);
});

test('formatINR formats Indian rupee currency with en-IN grouping', () => {
  assert.equal(formatINR(2999), '₹2,999');
  assert.equal(formatINR(1246580), '₹12,46,580');
});
