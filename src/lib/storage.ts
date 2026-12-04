import { resolveSupabaseConfig } from './supabaseConfig';

const DEFAULT_STORAGE_BUCKET = 'ahra-media';

/**
 * Pure URL builder for Supabase Storage public assets.
 * Accepts a relative storage path (e.g. "products/anarkali-01.jpg" or "banners/hero-1.jpg").
 * Returns an empty string when no path or no Supabase URL is configured so UI components
 * can gracefully display their luxury visual fallback without hardcoding external URLs.
 */
export function buildStoragePublicUrl(
  storagePath: string | null | undefined,
  supabaseUrl: string | null | undefined,
  bucket: string = DEFAULT_STORAGE_BUCKET,
): string {
  const trimmedPath = storagePath?.trim();
  if (!trimmedPath) {
    return '';
  }

  // Allow already-resolved Supabase storage URLs to pass through unchanged
  if (/^https?:\/\//i.test(trimmedPath)) {
    return trimmedPath;
  }

  const baseUrl = supabaseUrl?.trim().replace(/\/+$/, '');
  if (!baseUrl) {
    return '';
  }

  const normalizedPath = trimmedPath.replace(/^\/+/, '');
  const normalizedBucket = bucket.trim().replace(/^\/+|\/+$/g, '') || DEFAULT_STORAGE_BUCKET;

  // If caller already prefixed bucket name like "ahra-media/products/x.jpg", avoid duplicating it
  const pathWithoutBucket = normalizedPath.startsWith(`${normalizedBucket}/`)
    ? normalizedPath.slice(normalizedBucket.length + 1)
    : normalizedPath;

  const encodedPath = pathWithoutBucket
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');

  return `${baseUrl}/storage/v1/object/public/${encodeURIComponent(normalizedBucket)}/${encodedPath}`;
}

/**
 * Single image helper used across the entire AHRA storefront and admin UI.
 * Builds the public Supabase Storage URL from a storage_path.
 */
export function getImageUrl(storage_path: string | null | undefined): string {
  const env = (import.meta as { env?: Record<string, string | undefined> }).env ?? {};
  const { url: supabaseUrl } = resolveSupabaseConfig(
    env.VITE_SUPABASE_URL,
    env.VITE_SUPABASE_ANON_KEY,
  );
  const bucket = env.VITE_SUPABASE_STORAGE_BUCKET?.trim() || DEFAULT_STORAGE_BUCKET;

  return buildStoragePublicUrl(storage_path, supabaseUrl, bucket);
}
