import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWhatsAppOrderMessage,
  buildWhatsAppOrderUrl,
  computeZoneShipping,
  DEFAULT_WHATSAPP_NUMBER,
  formatWhatsAppPhone,
  INDIAN_STATES,
  validateDeliveryDetails,
} from './checkout';
import type { DbShippingZone } from '../types/database';

const SAMPLE_ZONES: DbShippingZone[] = [
  {
    id: 'zone-tn',
    name: 'Tamil Nadu',
    states: ['Tamil Nadu'],
    charge: 0,
    est_days_min: 2,
    est_days_max: 4,
    is_active: true,
  },
  {
    id: 'zone-other',
    name: 'Other Indian States',
    states: [],
    charge: 100,
    est_days_min: 4,
    est_days_max: 7,
    is_active: true,
  },
];

test('INDIAN_STATES includes Tamil Nadu and all major Indian states/UTs', () => {
  assert.ok(INDIAN_STATES.includes('Tamil Nadu'));
  assert.ok(INDIAN_STATES.includes('Karnataka'));
  assert.ok(INDIAN_STATES.includes('Maharashtra'));
  assert.ok(INDIAN_STATES.includes('Delhi'));
  assert.ok(INDIAN_STATES.length >= 36);
});

test('validateDeliveryDetails catches invalid phone, email, pincode, and empty fields', () => {
  const invalid = validateDeliveryDetails({
    fullName: '',
    phone: '12345',
    email: 'not-an-email',
    address: 'Hi',
    city: '',
    state: '',
    pincode: '5600',
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.fullName);
  assert.ok(invalid.errors.phone);
  assert.ok(invalid.errors.email);
  assert.ok(invalid.errors.address);
  assert.ok(invalid.errors.city);
  assert.ok(invalid.errors.state);
  assert.ok(invalid.errors.pincode);

  const valid = validateDeliveryDetails({
    fullName: 'Kaamesh K',
    phone: '+91 9585262522',
    email: 'kaamesh@example.com',
    address: 'No. 24, 4th Cross, Jayanagar',
    city: 'Bengaluru',
    state: 'Karnataka',
    pincode: '560041',
  });
  assert.equal(valid.valid, true);
  assert.equal(valid.normalizedPhone, '9585262522');
});

test('computeZoneShipping returns Free for Tamil Nadu, configured charge for other states, and honors threshold', () => {
  const tn = computeZoneShipping({
    state: 'Tamil Nadu',
    shippingZones: SAMPLE_ZONES,
    netSubtotal: 1200,
    freeDeliveryEnabled: false,
    freeDeliveryThreshold: 1999,
  });
  assert.equal(tn?.charge, 0);
  assert.equal(tn?.isFree, true);

  const kaPaid = computeZoneShipping({
    state: 'Karnataka',
    shippingZones: SAMPLE_ZONES,
    netSubtotal: 1200,
    freeDeliveryEnabled: false,
    freeDeliveryThreshold: 1999,
  });
  assert.equal(kaPaid?.charge, 100);
  assert.equal(kaPaid?.isFree, false);

  const kaThresholdFree = computeZoneShipping({
    state: 'Karnataka',
    shippingZones: SAMPLE_ZONES,
    netSubtotal: 2499,
    freeDeliveryEnabled: true,
    freeDeliveryThreshold: 1999,
  });
  assert.equal(kaThresholdFree?.charge, 0);
  assert.equal(kaThresholdFree?.isFree, true);
  assert.equal(kaThresholdFree?.freeThresholdApplied, true);
});

test('formatWhatsAppPhone normalizes 9585262522 and falls back on placeholders', () => {
  assert.equal(formatWhatsAppPhone('9585262522'), '919585262522');
  assert.equal(formatWhatsAppPhone('+91 95852 62522'), '919585262522');
  assert.equal(formatWhatsAppPhone('91XXXXXXXXXX'), DEFAULT_WHATSAPP_NUMBER);
  assert.equal(formatWhatsAppPhone(''), DEFAULT_WHATSAPP_NUMBER);
});

test('buildWhatsAppOrderMessage and buildWhatsAppOrderUrl include required order lines and server totals', () => {
  const msg = buildWhatsAppOrderMessage({
    orderCode: 'AHRA123456',
    customerName: 'Kaamesh K',
    phone: '+91 9585262522',
    address: 'No. 24, 4th Cross, Jayanagar',
    city: 'Bengaluru',
    state: 'Karnataka',
    pincode: '560041',
    items: [
      {
        name: 'Lavender Embroidered Anarkali Set',
        size: 'M',
        qty: 1,
        unitPrice: 2999,
      },
      {
        name: 'Temple Jhumka Earrings',
        size: null,
        qty: 2,
        unitPrice: 699,
      },
    ],
    subtotal: 4397,
    discount: 0,
    shipping: 100,
    total: 4497,
  });

  assert.ok(msg.includes('Hello Ahra Fashion 👋'));
  assert.ok(msg.includes("I'd like to place an order."));
  assert.ok(msg.includes('Order ID: AHRA123456'));
  assert.ok(msg.includes('Name: Kaamesh K'));
  assert.ok(msg.includes('Phone: 9585262522'));
  assert.ok(msg.includes('Address: No. 24, 4th Cross, Jayanagar, Bengaluru, Karnataka - 560041'));
  assert.ok(msg.includes('1. Lavender Embroidered Anarkali Set | Size M | Qty 1 | ₹2,999'));
  assert.ok(msg.includes('2. Temple Jhumka Earrings | Size Free Size | Qty 2 | ₹699'));
  assert.ok(msg.includes('Subtotal: ₹4,397'));
  assert.ok(msg.includes('Shipping: ₹100'));
  assert.ok(msg.includes('Total: ₹4,497'));
  assert.ok(msg.includes('Payment: UPI only. Please share the UPI details/QR.'));
  assert.ok(msg.includes('Website: www.ahrafashion.in'));

  const url = buildWhatsAppOrderUrl('9585262522', {
    orderCode: 'AHRA123456',
    customerName: 'Kaamesh K',
    phone: '9585262522',
    address: 'Anna Nagar',
    city: 'Chennai',
    state: 'Tamil Nadu',
    pincode: '600040',
    items: [{ name: 'Designer Saree', size: 'Free Size', qty: 1, unitPrice: 2499 }],
    subtotal: 2499,
    discount: 0,
    shipping: 0,
    total: 2499,
  });

  assert.ok(url.startsWith('https://wa.me/919585262522?text='));
  assert.ok(decodeURIComponent(url.split('?text=')[1]).includes('Shipping: Free'));
});
