import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { resolveSupabaseConfig } from './supabaseConfig';

const env = (import.meta as { env?: Record<string, string | undefined> }).env ?? {};
const { url: supabaseUrl, anonKey: supabaseAnonKey } = resolveSupabaseConfig(
  env.VITE_SUPABASE_URL,
  env.VITE_SUPABASE_ANON_KEY,
);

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
