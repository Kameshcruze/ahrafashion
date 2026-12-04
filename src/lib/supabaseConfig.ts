function stripWrappingQuotes(value: string | undefined): string {
  const trimmed = (value ?? '').trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function normalizeHttpUrl(raw: string): string {
  if (!raw || raw.includes('your-project-ref')) return '';
  let candidate = raw;
  if (!/^https?:\/\//i.test(candidate) && /^[a-z0-9.-]+\.supabase\.co(\/.*)?$/i.test(candidate)) {
    candidate = `https://${candidate}`;
  }
  try {
    const parsed = new URL(candidate);
    if ((parsed.protocol === 'https:' || parsed.protocol === 'http:') && parsed.hostname.includes('.')) {
      return parsed.origin;
    }
    return '';
  } catch {
    return '';
  }
}

function normalizeAnonKey(raw: string): string {
  if (!raw || raw.includes('your-supabase-anon-key')) return '';
  if (/^https?:\/\//i.test(raw)) return '';
  return raw;
}

/**
 * Resolves and validates Supabase URL and public/anon key from environment variables.
 * Also handles accidentally swapped VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY values
 * so the site connects reliably instead of silently falling back or crashing.
 */
export function resolveSupabaseConfig(
  rawUrl: string | undefined,
  rawAnonKey: string | undefined,
): { url: string; anonKey: string } {
  const cleanUrl = stripWrappingQuotes(rawUrl);
  const cleanKey = stripWrappingQuotes(rawAnonKey);

  const directUrl = normalizeHttpUrl(cleanUrl);
  const directKey = normalizeAnonKey(cleanKey);
  if (directUrl && directKey) {
    return { url: directUrl, anonKey: directKey };
  }

  // Recover gracefully if URL and anon/publishable key were accidentally swapped
  const swappedUrl = normalizeHttpUrl(cleanKey);
  const swappedKey = normalizeAnonKey(cleanUrl);
  if (swappedUrl && swappedKey) {
    return { url: swappedUrl, anonKey: swappedKey };
  }

  return { url: '', anonKey: '' };
}
