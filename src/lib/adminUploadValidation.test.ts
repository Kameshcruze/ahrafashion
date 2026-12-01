import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_UPLOAD_BYTES,
  isValidIndianPhone,
  isValidIndianPincode,
  isValidUuid,
  normalizeIndianPhone,
  validateWebpUploadInput,
} from './adminUploadValidation';

test('validateWebpUploadInput accepts valid WebP files within 2 MB', () => {
  assert.deepEqual(
    validateWebpUploadInput({
      folder: 'products',
      contentType: 'image/webp',
      sizeBytes: 512_000,
    }),
    { valid: true },
  );
  assert.deepEqual(
    validateWebpUploadInput({
      folder: 'hero',
      contentType: 'image/webp',
      sizeBytes: MAX_UPLOAD_BYTES,
    }),
    { valid: true },
  );
});

test('validateWebpUploadInput rejects non-WebP, oversized, or disallowed folders', () => {
  const nonWebp = validateWebpUploadInput({
    folder: 'products',
    contentType: 'image/jpeg',
    sizeBytes: 100_000,
  });
  assert.equal(nonWebp.valid, false);

  const oversized = validateWebpUploadInput({
    folder: 'products',
    contentType: 'image/webp',
    sizeBytes: MAX_UPLOAD_BYTES + 1,
  });
  assert.equal(oversized.valid, false);

  const badFolder = validateWebpUploadInput({
    folder: '../secrets',
    contentType: 'image/webp',
    sizeBytes: 50_000,
  });
  assert.equal(badFolder.valid, false);
});

test('phone and pincode validators match Postgres checkout constraints', () => {
  assert.equal(normalizeIndianPhone('+91 98765 43210'), '9876543210');
  assert.equal(isValidIndianPhone('+91 98765 43210'), true);
  assert.equal(isValidIndianPhone('987654321'), false);

  assert.equal(isValidIndianPincode('600001'), true);
  assert.equal(isValidIndianPincode('56004'), false);
  assert.equal(isValidIndianPincode('60000A'), false);
});

test('isValidUuid verifies session token format', () => {
  assert.equal(isValidUuid('550e8400-e29b-41d4-a716-446655440000'), true);
  assert.equal(isValidUuid('not-a-uuid'), false);
});
