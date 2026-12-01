import test from 'node:test';
import assert from 'node:assert/strict';
import { buildStoragePublicUrl } from './storage';

test('buildStoragePublicUrl builds a valid Supabase public storage URL', () => {
  const url = buildStoragePublicUrl(
    'products/lavender-anarkali.jpg',
    'https://demo.supabase.co',
    'ahra-media',
  );
  assert.equal(
    url,
    'https://demo.supabase.co/storage/v1/object/public/ahra-media/products/lavender-anarkali.jpg',
  );
});

test('buildStoragePublicUrl normalizes leading/trailing slashes and spaces', () => {
  const url = buildStoragePublicUrl(
    '/banners/festive hero 01.jpg',
    'https://demo.supabase.co///',
    '/ahra-media/',
  );
  assert.equal(
    url,
    'https://demo.supabase.co/storage/v1/object/public/ahra-media/banners/festive%20hero%2001.jpg',
  );
});

test('buildStoragePublicUrl strips duplicate bucket prefix', () => {
  const url = buildStoragePublicUrl(
    'ahra-media/products/jhumka.png',
    'https://demo.supabase.co',
    'ahra-media',
  );
  assert.equal(
    url,
    'https://demo.supabase.co/storage/v1/object/public/ahra-media/products/jhumka.png',
  );
});

test('buildStoragePublicUrl returns empty string when path or supabaseUrl is missing', () => {
  assert.equal(buildStoragePublicUrl('', 'https://demo.supabase.co'), '');
  assert.equal(buildStoragePublicUrl(null, 'https://demo.supabase.co'), '');
  assert.equal(buildStoragePublicUrl('products/x.jpg', ''), '');
});

test('buildStoragePublicUrl passes through already-resolved http(s) URLs', () => {
  const existing = 'https://demo.supabase.co/storage/v1/object/public/ahra-media/a.jpg';
  assert.equal(buildStoragePublicUrl(existing, 'https://demo.supabase.co'), existing);
});
