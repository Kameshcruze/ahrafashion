import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSlideNavigationPresets,
  DEFAULT_HERO_SLIDE_INTERVAL_SECONDS,
  encodeHeroMobileMeta,
  isExternalNavigationLink,
  normalizeHeroSlideIntervalSeconds,
  parseHeroMobileMeta,
  resolveHeroMediaPaths,
  resolveHeroSlideTitle,
  sanitizeSlideNavigationLink,
} from './heroCarousel';
import {
  HIGH_QUALITY_WEBP_QUALITY,
  isWebpFile,
  MAX_HIGH_QUALITY_WEBP_BYTES,
  resolveImageEncodingProfile,
  UPLOAD_STAGE_LABELS,
} from '../lib/imageUploadPipeline';

test('normalizeHeroSlideIntervalSeconds defaults to 3 seconds for missing or invalid values', () => {
  assert.equal(DEFAULT_HERO_SLIDE_INTERVAL_SECONDS, 3);
  assert.equal(normalizeHeroSlideIntervalSeconds(undefined), 3);
  assert.equal(normalizeHeroSlideIntervalSeconds(null), 3);
  assert.equal(normalizeHeroSlideIntervalSeconds(''), 3);
  assert.equal(normalizeHeroSlideIntervalSeconds('abc'), 3);
  assert.equal(normalizeHeroSlideIntervalSeconds(0), 3);
  assert.equal(normalizeHeroSlideIntervalSeconds(-5), 3);
});

test('normalizeHeroSlideIntervalSeconds parses and clamps valid seconds between 1 and 30', () => {
  assert.equal(normalizeHeroSlideIntervalSeconds(3), 3);
  assert.equal(normalizeHeroSlideIntervalSeconds('5'), 5);
  assert.equal(normalizeHeroSlideIntervalSeconds(' 4.6 '), 5);
  assert.equal(normalizeHeroSlideIntervalSeconds(0.4), 1);
  assert.equal(normalizeHeroSlideIntervalSeconds(1), 1);
  assert.equal(normalizeHeroSlideIntervalSeconds(30), 30);
  assert.equal(normalizeHeroSlideIntervalSeconds(99), 30);
});

test('sanitizeSlideNavigationLink accepts safe internal paths and https URLs and blocks unsafe schemes', () => {
  assert.equal(sanitizeSlideNavigationLink(''), '/collections');
  assert.equal(sanitizeSlideNavigationLink(null), '/collections');
  assert.equal(sanitizeSlideNavigationLink('/category/necklace'), '/category/necklace');
  assert.equal(sanitizeSlideNavigationLink('new-arrivals'), '/new-arrivals');
  assert.equal(sanitizeSlideNavigationLink('https://ahrafashion.in/collections'), 'https://ahrafashion.in/collections');
  assert.equal(sanitizeSlideNavigationLink('javascript:alert(1)'), '/collections');
  assert.equal(sanitizeSlideNavigationLink('data:text/html,<h1>x</h1>'), '/collections');
  assert.equal(sanitizeSlideNavigationLink('//evil.example.com'), '/collections');
});

test('isExternalNavigationLink distinguishes external http(s) URLs from internal routes', () => {
  assert.equal(isExternalNavigationLink('/collections'), false);
  assert.equal(isExternalNavigationLink('/category/necklace'), false);
  assert.equal(isExternalNavigationLink('https://example.com'), true);
  assert.equal(isExternalNavigationLink('http://example.com/sale'), true);
});

test('resolveHeroSlideTitle provides a clean fallback when headline is blank', () => {
  assert.equal(resolveHeroSlideTitle('Festive Collection', 1), 'Festive Collection');
  assert.equal(resolveHeroSlideTitle('   ', 2), 'Hero Slide 2');
  assert.equal(resolveHeroSlideTitle(undefined, 0), 'Hero Slide 1');
});

test('buildSlideNavigationPresets includes core pages and unique active categories', () => {
  const presets = buildSlideNavigationPresets([
    { name: 'Jewellery', slug: 'jewellery', is_active: true },
    { name: 'Necklace', slug: 'necklace', is_active: true },
    { name: 'Hidden', slug: 'hidden', is_active: false },
    { name: 'Earrings', slug: 'earrings', is_active: true },
  ]);

  const values = presets.map((p) => p.value);
  assert.ok(values.includes('/collections'));
  assert.ok(values.includes('/jewellery'));
  assert.ok(values.includes('/new-arrivals'));
  assert.ok(values.includes('/best-sellers'));
  assert.ok(values.includes('/category/necklace'));
  assert.ok(values.includes('/category/earrings'));
  assert.ok(!values.includes('/category/hidden'));
  // Ensure /jewellery is not duplicated
  assert.equal(values.filter((v) => v === '/jewellery').length, 1);
});

test('encodeHeroMobileMeta and parseHeroMobileMeta round-trip cleanly and safely ignore plain subtitles', () => {
  const encoded = encodeHeroMobileMeta({
    mediaId: 'med-mobile-123',
    storagePath: 'hero/1700000000-mobile.webp',
  });
  const parsed = parseHeroMobileMeta(encoded);
  assert.deepEqual(parsed, {
    mediaId: 'med-mobile-123',
    storagePath: 'hero/1700000000-mobile.webp',
  });

  // Clearing mobile image returns empty string
  assert.equal(encodeHeroMobileMeta(null), '');
  assert.equal(encodeHeroMobileMeta({ mediaId: '', storagePath: '' }), '');

  // Legacy plain-text subtitles and malformed payloads return null fields safely
  assert.deepEqual(parseHeroMobileMeta('Curated festive jewellery'), { mediaId: null, storagePath: null });
  assert.deepEqual(parseHeroMobileMeta(''), { mediaId: null, storagePath: null });
  assert.deepEqual(parseHeroMobileMeta(null), { mediaId: null, storagePath: null });
  assert.deepEqual(parseHeroMobileMeta('__ahra_hero_mobile__:{invalid-json'), {
    mediaId: null,
    storagePath: null,
  });
});

test('resolveHeroMediaPaths handles distinct desktop/mobile banners and single-image fallbacks', () => {
  const dual = resolveHeroMediaPaths({
    mediaPath: 'hero/desktop-banner.webp',
    mobileMediaPath: 'hero/mobile-banner.webp',
  });
  assert.equal(dual.desktopPath, 'hero/desktop-banner.webp');
  assert.equal(dual.mobilePath, 'hero/mobile-banner.webp');
  assert.equal(dual.hasDistinctMobile, true);

  const shared = resolveHeroMediaPaths({
    mediaPath: 'hero/desktop-only.webp',
    mobileMediaPath: null,
  });
  assert.equal(shared.desktopPath, 'hero/desktop-only.webp');
  assert.equal(shared.mobilePath, 'hero/desktop-only.webp');
  assert.equal(shared.hasDistinctMobile, false);

  const samePath = resolveHeroMediaPaths({
    mediaPath: 'hero/same.webp',
    mobileMediaPath: 'hero/same.webp',
  });
  assert.equal(samePath.hasDistinctMobile, false);

  const mobileOnly = resolveHeroMediaPaths({
    mediaPath: null,
    mobileMediaPath: 'hero/mobile-only.webp',
  });
  assert.equal(mobileOnly.desktopPath, 'hero/mobile-only.webp');
  assert.equal(mobileOnly.mobilePath, 'hero/mobile-only.webp');
  assert.equal(mobileOnly.hasDistinctMobile, false);
});

test('resolveImageEncodingProfile preserves original resolution and uncompressed quality for hero banners', () => {
  const heroProfile = resolveImageEncodingProfile({ preserveQuality: true });
  assert.equal(heroProfile.preserveOriginalDimensions, true);
  assert.equal(heroProfile.quality, HIGH_QUALITY_WEBP_QUALITY);
  assert.equal(heroProfile.quality, 1.0);
  assert.equal(heroProfile.allowFallbackCompression, false);
  assert.equal(heroProfile.maxOutputBytes, MAX_HIGH_QUALITY_WEBP_BYTES);

  const standardProfile = resolveImageEncodingProfile({ preserveQuality: false });
  assert.equal(standardProfile.preserveOriginalDimensions, false);
  assert.equal(standardProfile.allowFallbackCompression, true);
  assert.ok(standardProfile.quality < 1.0);
});

test('isWebpFile detects WebP files by MIME type or extension', () => {
  assert.equal(isWebpFile({ name: 'banner.webp', type: '' }), true);
  assert.equal(isWebpFile({ name: 'banner.png', type: 'image/webp' }), true);
  assert.equal(isWebpFile({ name: 'banner.jpg', type: 'image/jpeg' }), false);
});

test('upload stage labels never mention WebP conversion to users', () => {
  for (const label of Object.values(UPLOAD_STAGE_LABELS)) {
    assert.equal(/webp/i.test(label), false, `Stage label should not mention WebP: ${label}`);
  }
});
