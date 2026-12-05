import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyAdminLoginError, toFriendlyErrorMessage } from './friendlyErrors';

test('toFriendlyErrorMessage masks technical, database, and network errors', () => {
  assert.equal(
    toFriendlyErrorMessage('TypeError: Failed to fetch'),
    'Please check your internet connection and try again.',
  );
  assert.equal(
    toFriendlyErrorMessage('duplicate key value violates unique constraint "products_sku_key"'),
    'This entry already exists. Please use a different name, SKU, or code.',
  );
  assert.equal(
    toFriendlyErrorMessage('PGRST202: Could not find the function public.place_order in the schema cache'),
    'Something went wrong. Please try again.',
  );
  assert.equal(
    toFriendlyErrorMessage('Failed to get signed URL from Supabase Edge Function', 'Unable to upload photo.'),
    'Unable to upload photo.',
  );
});

test('toFriendlyErrorMessage preserves clear business validation messages', () => {
  assert.equal(
    toFriendlyErrorMessage('Insufficient stock for "Lavender Anarkali". Available: 2.'),
    'Insufficient stock for "Lavender Anarkali". Available: 2.',
  );
  assert.equal(
    toFriendlyErrorMessage('Minimum order of ₹999 required for FESTIVE10.'),
    'Minimum order of ₹999 required for FESTIVE10.',
  );
  assert.equal(
    toFriendlyErrorMessage('Invalid username or password'),
    'Invalid username or password',
  );
});

test('classifyAdminLoginError distinguishes invalid credentials, lockouts, network issues, and 404 schema errors', () => {
  assert.equal(
    classifyAdminLoginError({
      code: '42501',
      message: 'Too many failed login attempts. Please try again in 15 minutes.',
    }),
    'Too many failed login attempts. Please try again in 15 minutes.',
  );
  assert.equal(
    classifyAdminLoginError({
      code: '42501',
      message: 'Invalid username or password',
    }),
    'Invalid username or password',
  );
  assert.equal(
    classifyAdminLoginError({
      code: 'PGRST202',
      message: 'Could not find the function public.admin_login(p_password, p_username) in the schema cache',
      status: 404,
    }),
    'Unable to sign in right now. Please try again shortly.',
  );
  assert.equal(
    classifyAdminLoginError({
      message: 'TypeError: Failed to fetch',
    }),
    'Please check your internet connection and try again.',
  );

  const devDiag = classifyAdminLoginError(
    {
      code: 'PGRST202',
      status: 404,
      message: 'Could not find the function public.admin_login(p_password, p_username) in the schema cache',
      hint: 'Perhaps you meant to call the function public.admin_login(p_login_id, p_password)',
    },
    { isDev: true },
  );
  assert.match(devDiag, /PGRST202/);
  assert.match(devDiag, /HTTP 404/);
  assert.match(devDiag, /p_login_id/);
});

