import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveSupabaseConfig } from './supabaseConfig';

test('resolveSupabaseConfig handles normal URL and key', () => {
  const res = resolveSupabaseConfig(
    'https://exampleproj.supabase.co/',
    'sb_publishable_abc123',
  );
  assert.deepEqual(res, {
    url: 'https://exampleproj.supabase.co',
    anonKey: 'sb_publishable_abc123',
  });
});

test('resolveSupabaseConfig recovers when URL and anon key are accidentally swapped', () => {
  const res = resolveSupabaseConfig(
    'sb_publishable_abc123',
    'https://exampleproj.supabase.co',
  );
  assert.deepEqual(res, {
    url: 'https://exampleproj.supabase.co',
    anonKey: 'sb_publishable_abc123',
  });
});

test('resolveSupabaseConfig rejects placeholder or malformed values', () => {
  assert.deepEqual(
    resolveSupabaseConfig('https://your-project-ref.supabase.co', 'your-supabase-anon-key'),
    { url: '', anonKey: '' },
  );
  assert.deepEqual(resolveSupabaseConfig('not-a-url', 'also-not-a-url'), {
    url: '',
    anonKey: '',
  });
});
