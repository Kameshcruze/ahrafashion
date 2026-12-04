import test from 'node:test';
import assert from 'node:assert/strict';
import { toFriendlyErrorMessage } from './friendlyErrors';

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
