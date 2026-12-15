import { getCategoryRoutePath } from './catalogFilter';

export const DEFAULT_HERO_SLIDE_INTERVAL_SECONDS = 3;
export const MIN_HERO_SLIDE_INTERVAL_SECONDS = 1;
export const MAX_HERO_SLIDE_INTERVAL_SECONDS = 30;
export const HERO_CAROUSEL_BANNER_KEY = 'hero_carousel_config';
export const HERO_MOBILE_META_PREFIX = '__ahra_hero_mobile__:';

export interface HeroMobileMediaMeta {
  mediaId: string | null;
  storagePath: string | null;
}

export interface SlideNavigationPreset {
  label: string;
  value: string;
}

/**
 * Encodes optional mobile hero image metadata into hero_slides.subtitle so separate
 * mobile and desktop/tablet hero images persist on existing Supabase schemas without migrations.
 */
export function encodeHeroMobileMeta(meta: HeroMobileMediaMeta | null | undefined): string {
  const mediaId = meta?.mediaId?.trim() || null;
  const storagePath = meta?.storagePath?.trim() || null;
  if (!mediaId && !storagePath) {
    return '';
  }
  return `${HERO_MOBILE_META_PREFIX}${JSON.stringify({ mediaId, storagePath })}`;
}

/**
 * Parses mobile hero image metadata from hero_slides.subtitle.
 * Legacy plain-text subtitles safely return nulls.
 */
export function parseHeroMobileMeta(subtitle: string | null | undefined): HeroMobileMediaMeta {
  const raw = (subtitle ?? '').trim();
  if (!raw.startsWith(HERO_MOBILE_META_PREFIX)) {
    return { mediaId: null, storagePath: null };
  }
  try {
    const parsed = JSON.parse(raw.slice(HERO_MOBILE_META_PREFIX.length)) as {
      mediaId?: unknown;
      storagePath?: unknown;
    };
    return {
      mediaId: typeof parsed.mediaId === 'string' && parsed.mediaId.trim() ? parsed.mediaId.trim() : null,
      storagePath:
        typeof parsed.storagePath === 'string' && parsed.storagePath.trim()
          ? parsed.storagePath.trim()
          : null,
    };
  } catch {
    return { mediaId: null, storagePath: null };
  }
}

/**
 * Resolves the desktop/tablet image path and mobile image path for a hero slide,
 * falling back cleanly when only one orientation was uploaded.
 */
export function resolveHeroMediaPaths(slide: {
  mediaPath: string | null | undefined;
  mobileMediaPath?: string | null | undefined;
}): {
  desktopPath: string | null;
  mobilePath: string | null;
  hasDistinctMobile: boolean;
} {
  const rawDesktop = slide.mediaPath?.trim() || null;
  const rawMobile = slide.mobileMediaPath?.trim() || null;
  const desktopPath = rawDesktop || rawMobile;
  const mobilePath = rawMobile || rawDesktop;
  return {
    desktopPath,
    mobilePath,
    hasDistinctMobile: Boolean(rawDesktop && rawMobile && rawDesktop !== rawMobile),
  };
}

/**
 * Normalizes the admin-configured hero carousel auto-advance interval in seconds.
 * Defaults to 3 seconds and clamps valid numbers between 1 and 30 seconds.
 */
export function normalizeHeroSlideIntervalSeconds(value: unknown): number {
  if (value === null || value === undefined || value === '') {
    return DEFAULT_HERO_SLIDE_INTERVAL_SECONDS;
  }

  const parsed =
    typeof value === 'number'
      ? value
      : typeof value === 'string'
        ? Number(value.trim())
        : Number.NaN;

  if (!Number.isFinite(parsed) || parsed <= 0) {
    return DEFAULT_HERO_SLIDE_INTERVAL_SECONDS;
  }

  const rounded = Math.round(parsed);
  return Math.min(
    MAX_HERO_SLIDE_INTERVAL_SECONDS,
    Math.max(MIN_HERO_SLIDE_INTERVAL_SECONDS, rounded),
  );
}

/**
 * Sanitizes a hero slide navigation destination so clicking the hero image always
 * navigates safely to an internal storefront route or an explicit http(s) URL.
 */
export function sanitizeSlideNavigationLink(rawLink: string | null | undefined): string {
  const trimmed = (rawLink ?? '').trim();
  if (!trimmed) {
    return '/collections';
  }

  // Block protocol-relative URLs and dangerous schemes (javascript:, data:, vbscript:, etc.)
  if (trimmed.startsWith('//')) {
    return '/collections';
  }

  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
    if (/^https?:\/\//i.test(trimmed)) {
      return trimmed;
    }
    return '/collections';
  }

  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
}

export function isExternalNavigationLink(link: string): boolean {
  return /^https?:\/\//i.test(link.trim());
}

/**
 * Provides a clean default label/alt text when an admin creates an image-only slide
 * without typing a headline.
 */
export function resolveHeroSlideTitle(
  rawTitle: string | null | undefined,
  sortOrder: number,
): string {
  const trimmed = (rawTitle ?? '').trim();
  if (trimmed) return trimmed;
  const order = Number.isFinite(sortOrder) && sortOrder > 0 ? Math.floor(sortOrder) : 1;
  return `Hero Slide ${order}`;
}

/**
 * Builds preset storefront navigation targets for the Admin Hero Slide editor,
 * combining core storefront pages with active categories.
 */
export function buildSlideNavigationPresets(
  categories: Array<{ name: string; slug: string; is_active?: boolean }>,
): SlideNavigationPreset[] {
  const basePresets: SlideNavigationPreset[] = [
    { label: 'All Collections (/collections)', value: '/collections' },
    { label: 'Jewellery (/jewellery)', value: '/jewellery' },
    { label: 'New Arrivals (/new-arrivals)', value: '/new-arrivals' },
    { label: 'Best Sellers (/best-sellers)', value: '/best-sellers' },
    { label: 'Contact Page (/contact)', value: '/contact' },
  ];

  const seen = new Set(basePresets.map((p) => p.value));
  const categoryPresets: SlideNavigationPreset[] = [];

  for (const cat of categories) {
    if (cat.is_active === false) continue;
    const slug = (cat.slug ?? '').trim();
    const name = (cat.name ?? '').trim();
    if (!slug || !name) continue;

    const path = getCategoryRoutePath(slug);
    if (seen.has(path)) continue;
    seen.add(path);
    categoryPresets.push({
      label: `Category: ${name} (${path})`,
      value: path,
    });
  }

  return [...basePresets, ...categoryPresets];
}
