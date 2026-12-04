import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  AdminSessionExpiredError,
  adminFetchDashboardStats,
  adminGetAllSettings,
  adminListCoupons,
  adminListOrders,
  adminListProducts,
  adminLogin,
  adminLogout,
  adminUpdateOrderStatus,
} from './adminApi';
import { placeCustomerOrder, trackCustomerOrder } from './storefrontApi';
import { SEED_PRODUCTS } from '../data/seedCatalog';

const ROOT_DIR = process.cwd();
const SCHEMA_SQL = fs.readFileSync(path.join(ROOT_DIR, 'supabase/schema.sql'), 'utf8');
const EDGE_FN_TS = fs.readFileSync(
  path.join(ROOT_DIR, 'supabase/functions/admin-upload/index.ts'),
  'utf8',
);

test('SQL schema enables RLS on all 16 tables and revokes default anon privileges', () => {
  const requiredTables = [
    'admins',
    'admin_sessions',
    'login_attempts',
    'media',
    'categories',
    'products',
    'product_images',
    'hero_slides',
    'banners',
    'orders',
    'order_items',
    'coupons',
    'shipping_zones',
    'settings',
    'policies',
    'messages',
  ];

  for (const tbl of requiredTables) {
    assert.match(
      SCHEMA_SQL,
      new RegExp(`ALTER TABLE public\\.${tbl} ENABLE ROW LEVEL SECURITY;`),
      `RLS must be enabled on public.${tbl}`,
    );
  }

  assert.match(
    SCHEMA_SQL,
    /REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;/,
  );
});

test('SQL schema grants ZERO anon policies on admins, admin_sessions, orders, coupons, or storage uploads', () => {
  for (const privateTable of ['admins', 'admin_sessions', 'login_attempts', 'orders', 'order_items', 'coupons']) {
    const policyRegex = new RegExp(`CREATE POLICY[^;]+ON public\\.${privateTable}\\b`, 'i');
    assert.equal(
      policyRegex.test(SCHEMA_SQL),
      false,
      `Private table public.${privateTable} must NOT have any anon/public RLS policy`,
    );
  }

  // Storage: public SELECT only on ahra-media; zero INSERT/UPDATE/DELETE policies
  assert.match(SCHEMA_SQL, /CREATE POLICY "Public read ahra-media"\s+ON storage\.objects\s+FOR SELECT/i);
  assert.equal(
    /CREATE POLICY[^;]+ON storage\.objects[^;]+FOR\s+(INSERT|UPDATE|DELETE|ALL)/i.test(SCHEMA_SQL),
    false,
    'storage.objects must NOT expose public write policies',
  );
});

test('SQL schema enforces bcrypt password hashing and WebP-only ahra-media storage bucket', () => {
  assert.match(SCHEMA_SQL, /gen_salt\('bf',\s*10\)/);
  assert.match(SCHEMA_SQL, /crypt\(p_password,\s*v_admin\.password_hash\)/);
  assert.match(SCHEMA_SQL, /allowed_mime_types\s*=\s*ARRAY\['image\/webp'\]/);
  assert.match(EDGE_FN_TS, /ALLOWED_MIME_TYPE\s*=\s*'image\/webp'/);
  assert.match(EDGE_FN_TS, /adminClient\.rpc\('assert_admin'/);
  assert.equal(
    EDGE_FN_TS.includes("'Access-Control-Allow-Origin': '*'"),
    false,
    'Edge Function must not use wildcard CORS on authenticated endpoints',
  );
});

test('Frontend source never queries private tables (admins, admin_sessions, orders, coupons) directly', () => {
  const srcDir = path.join(ROOT_DIR, 'src');
  const walk = (dir: string): string[] => {
    const out: string[] = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) out.push(...walk(full));
      else if (/\.(ts|tsx)$/.test(entry.name) && !entry.name.endsWith('.test.ts')) out.push(full);
    }
    return out;
  };

  const forbidden = /\.from\(\s*['"](admins|admin_sessions|login_attempts|orders|order_items|coupons)['"]\s*\)/;
  for (const file of walk(srcDir)) {
    const content = fs.readFileSync(file, 'utf8');
    assert.equal(
      forbidden.test(content),
      false,
      `Client file ${path.relative(ROOT_DIR, file)} must never query private tables directly`,
    );
  }
});

test('Admin RPC wrappers reject empty, malformed, and forged UUID session tokens', async () => {
  const badTokens = ['', 'not-a-uuid', '00000000-0000-4000-8000-000000000000'];

  for (const token of badTokens) {
    await assert.rejects(() => adminFetchDashboardStats(token), AdminSessionExpiredError);
    await assert.rejects(() => adminListOrders(token), AdminSessionExpiredError);
    await assert.rejects(() => adminListProducts(token), AdminSessionExpiredError);
    await assert.rejects(() => adminListCoupons(token), AdminSessionExpiredError);
    await assert.rejects(() => adminGetAllSettings(token), AdminSessionExpiredError);
  }
});

test('End-to-end order lifecycle: place_order -> admin login -> confirm Paid -> stock deducts ONCE -> Track Order updates', async () => {
  const product = SEED_PRODUCTS[0];
  const session = await adminLogin('admin', 'ChangeMe@Ahra2026');
  const beforeProducts = await adminListProducts(session.token);
  const initialStock = beforeProducts.find((p) => p.id === product.id)!.stock;

  // Customer places order with Tamil Nadu (Free) and FESTIVE10 coupon
  const placed = await placeCustomerOrder({
    customer_name: 'Deepa Sundaram',
    phone: '9840998877',
    email: 'deepa@example.com',
    address: '22, Mount Road, Teynampet',
    city: 'Chennai',
    state: 'Tamil Nadu',
    pincode: '600018',
    coupon_code: 'FESTIVE10',
    items: [{ product_id: product.id, size: 'M', qty: 1 }],
  });

  assert.equal(placed.shipping, 0);
  assert.ok(placed.discount > 0);

  // Admin sees the newly placed order
  const listRes = await adminListOrders(session.token, { search: placed.order_code });
  assert.equal(listRes.orders.length, 1);
  assert.equal(listRes.orders[0].status, 'Pending Payment');

  // Admin marks Confirmed + Paid -> stock deducts ONCE
  const updated1 = await adminUpdateOrderStatus(session.token, {
    orderId: placed.order_id,
    status: 'Confirmed',
    paymentStatus: 'Paid',
    upiReference: 'UTR9988776655',
  });
  assert.equal(updated1.status, 'Confirmed');
  assert.equal(updated1.payment_status, 'Paid');
  assert.equal(updated1.stock_deducted, true);

  const afterConfirm = await adminListProducts(session.token);
  assert.equal(afterConfirm.find((p) => p.id === product.id)!.stock, initialStock - 1);

  // Updating status again to Shipped must NOT deduct stock a second time
  await adminUpdateOrderStatus(session.token, {
    orderId: placed.order_id,
    status: 'Shipped',
    paymentStatus: 'Paid',
    trackingNumber: 'DTDC123456IN',
  });
  const afterShip = await adminListProducts(session.token);
  assert.equal(afterShip.find((p) => p.id === product.id)!.stock, initialStock - 1);

  // Track Order reflects the new status and tracking number
  const tracked = await trackCustomerOrder(placed.order_code, '9840998877');
  assert.ok(tracked);
  assert.equal(tracked.status, 'Shipped');
  assert.equal(tracked.payment_status, 'Paid');
  assert.equal(tracked.tracking_number, 'DTDC123456IN');

  // Logout revokes token so subsequent admin calls fail
  await adminLogout(session.token);
  await assert.rejects(() => adminFetchDashboardStats(session.token), AdminSessionExpiredError);
});
