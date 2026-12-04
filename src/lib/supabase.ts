import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const env = (import.meta as { env?: Record<string, string | undefined> }).env ?? {};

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

function normalizeSupabaseUrl(raw: string): string {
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

const supabaseUrl = normalizeSupabaseUrl(stripWrappingQuotes(env.VITE_SUPABASE_URL));
const rawAnonKey = stripWrappingQuotes(env.VITE_SUPABASE_ANON_KEY);
const supabaseAnonKey =
  rawAnonKey && !rawAnonKey.includes('your-supabase-anon-key') ? rawAnonKey : '';

function buildSupabaseClient(): SupabaseClient | null {
  if (!supabaseUrl || !supabaseAnonKey) return null;
  try {
    return createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
  } catch {
    return null;
  }
}

/**
 * Supabase client configured strictly for Postgres, Edge Functions, and Storage.
 * Auth session persistence is disabled because admin authentication uses a custom
 * `admins` table rather than Supabase Auth.
 */
export const supabase: SupabaseClient | null = buildSupabaseClient();
export const isSupabaseConfigured = Boolean(supabase);

export function requireSupabase(): SupabaseClient {
  if (!supabase) {
    throw new Error('Unable to connect right now. Please try again later.');
  }
  return supabase;
}

export { getImageUrl } from './storage';
