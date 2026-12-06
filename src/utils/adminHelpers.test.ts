import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCustomerStatusWhatsAppUrl,
  buildSafeCsv,
  buildSendUpiDetailsWhatsAppUrl,
  calculateAutoSalePrice,
  computePercentDelta,
  computeResizedDimensions,
  formatFileSize,
  isJewelryCategoryName,
  recordSecretTap,
  reorderArray,
  resolveProductHasSizes,
  slugifyText,
  validateRawImageFile,
} from './adminHelpers';

test('calculateAutoSalePrice handles percent, flat, and invalid discounts', () => {
  assert.equal(calculateAutoSalePrice(3000, 'percent', 15), 2550);
  assert.equal(calculateAutoSalePrice(3000, 'flat', 500), 2500);
  assert.equal(calculateAutoSalePrice(3000, 'percent', 0), null);
  assert.equal(calculateAutoSalePrice(3000, null, 200), null);
  assert.equal(calculateAutoSalePrice(500, 'flat', 900), 1);
});

test('computeResizedDimensions caps longest side without upscaling', () => {
  assert.deepEqual(computeResizedDimensions(3200, 1600, 1600), { width: 1600, height: 800 });
  assert.deepEqual(computeResizedDimensions(1200, 2400, 480), { width: 240, height: 480 });
  assert.deepEqual(computeResizedDimensions(800, 600, 1600), { width: 800, height: 600 });
});

test('validateRawImageFile allows jpg/png/webp/heic <= 10MB and rejects oversized or invalid files', () => {
  assert.equal(
    validateRawImageFile({ name: 'dress.jpg', type: 'image/jpeg', size: 2_000_000 }).valid,
    true,
  );
  assert.equal(
    validateRawImageFile({ name: 'photo.HEIC', type: '', size: 4_000_000 }).valid,
    true,
  );
  assert.equal(
    validateRawImageFile({ name: 'huge.png', type: 'image/png', size: 12 * 1024 * 1024 }).valid,
    false,
  );
  assert.equal(
    validateRawImageFile({ name: 'script.svg', type: 'image/svg+xml', size: 1024 }).valid,
    false,
  );
});

test('WhatsApp customer status & UPI detail templates format phone and message cleanly', () => {
  const statusUrl = buildCustomerStatusWhatsAppUrl({
    customerPhone: '+91 98765 43210',
    customerName: 'Ananya',
    orderCode: 'AHRA258740',
    status: 'Shipped',
    trackingNumber: 'DTDC981234',
  });
  assert.ok(statusUrl.startsWith('https://wa.me/919876543210?text='));
  const decodedStatus = decodeURIComponent(statusUrl.split('?text=')[1]);
  assert.ok(decodedStatus.includes('AHRA258740'));
  assert.ok(decodedStatus.includes('Current Status: Shipped'));
  assert.ok(decodedStatus.includes('Tracking Number: DTDC981234'));

  const upiUrl = buildSendUpiDetailsWhatsAppUrl({
    customerPhone: '9876543210',
    customerName: 'Ananya',
    orderCode: 'AHRA258740',
    total: 2999,
    upiId: 'ahrafashion@okhdfcbank',
  });
  assert.ok(upiUrl.startsWith('https://wa.me/919876543210?text='));
  const decodedUpi = decodeURIComponent(upiUrl.split('?text=')[1]);
  assert.ok(decodedUpi.includes('₹2,999'));
  assert.ok(decodedUpi.includes('UPI ID: ahrafashion@okhdfcbank'));
});

test('buildSafeCsv neutralizes spreadsheet formulas and escapes commas/quotes', () => {
  const csv = buildSafeCsv(
    ['Order ID', 'Customer', 'Total'],
    [
      ['AHRA100001', '=CMD("calc")', 2499],
      ['AHRA100002', 'Priya, "Chennai"', 1499],
    ],
  );
  assert.ok(csv.includes(`"'=CMD(""calc"")"`));
  assert.ok(csv.includes(`"Priya, ""Chennai"""`));
});

test('slugifyText, formatFileSize, computePercentDelta, and reorderArray work accurately', () => {
  assert.equal(slugifyText('Royal Kundan Necklace Set!'), 'royal-kundan-necklace-set');
  assert.equal(formatFileSize(1536), '1.5 KB');
  assert.equal(computePercentDelta(120, 100), 20);
  assert.deepEqual(reorderArray(['a', 'b', 'c'], 2, 0), ['c', 'a', 'b']);
});

test('isJewelryCategoryName detects jewellery categories and leaves apparel categories unaffected', () => {
  assert.equal(isJewelryCategoryName('Jewellery'), true);
  assert.equal(isJewelryCategoryName('Necklaces & Chokers'), true);
  assert.equal(isJewelryCategoryName('jhumka-earrings'), true);
  assert.equal(isJewelryCategoryName('Bangles'), true);
  assert.equal(isJewelryCategoryName('Rings'), true);
  assert.equal(isJewelryCategoryName('Dresses'), false);
  assert.equal(isJewelryCategoryName('Anarkali Sets'), false);
  assert.equal(isJewelryCategoryName(''), false);
});

test('resolveProductHasSizes respects explicit flag and infers from sizes array for legacy rows', () => {
  assert.equal(resolveProductHasSizes({ hasSizes: false, sizes: ['M'] }), false);
  assert.equal(resolveProductHasSizes({ hasSizes: true, sizes: [] }), true);
  assert.equal(resolveProductHasSizes({ sizes: ['S', 'M', 'L'] }), true);
  assert.equal(resolveProductHasSizes({ sizes: [] }), false);
});

test('recordSecretTap triggers on exact 5th rapid tap and resets after trigger or timeout', () => {
  let state = { count: 0, lastTapAt: 0 };
  for (let i = 1; i <= 4; i++) {
    const res = recordSecretTap(state, i * 300);
    assert.equal(res.triggered, false);
    assert.equal(res.nextState.count, i);
    state = res.nextState;
  }

  // 5th tap within window triggers and resets
  const fifth = recordSecretTap(state, 1500);
  assert.equal(fifth.triggered, true);
  assert.deepEqual(fifth.nextState, { count: 0, lastTapAt: 0 });

  // Next tap after trigger starts cleanly at count 1
  const afterReset = recordSecretTap(fifth.nextState, 1800);
  assert.equal(afterReset.triggered, false);
  assert.equal(afterReset.nextState.count, 1);

  // Gap larger than window resets counter to 1
  const timedOut = recordSecretTap({ count: 4, lastTapAt: 1000 }, 4000, { windowMs: 2500 });
  assert.equal(timedOut.triggered, false);
  assert.equal(timedOut.nextState.count, 1);
});


