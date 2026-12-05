import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractEdgeFunctionError,
  formatStageErrorMessage,
  isHeicFile,
  sanitizeSignedStoragePath,
  UPLOAD_STAGE_LABELS,
} from './imageUploadPipeline';

test('sanitizeSignedStoragePath strips leading slashes and rejects spaces or traversal', () => {
  assert.equal(sanitizeSignedStoragePath('/products/abc-123.webp'), 'products/abc-123.webp');
  assert.equal(sanitizeSignedStoragePath('thumbs/abc-123.webp'), 'thumbs/abc-123.webp');
  assert.throws(() => sanitizeSignedStoragePath('products/Artboard 1.jpg.jpeg'));
  assert.throws(() => sanitizeSignedStoragePath('../secret.webp'));
  assert.throws(() => sanitizeSignedStoragePath(''));
});

test('isHeicFile detects HEIC/HEIF by MIME type or extension', () => {
  assert.equal(isHeicFile({ name: 'IMG_001.HEIC', type: '' }), true);
  assert.equal(isHeicFile({ name: 'photo.heif', type: 'image/heif' }), true);
  assert.equal(isHeicFile({ name: 'Artboard 1.jpg.jpeg', type: 'image/jpeg' }), false);
  assert.equal(isHeicFile({ name: 'banner.png', type: 'image/png' }), false);
});

test('formatStageErrorMessage includes stage label, HTTP status, code, and hint', () => {
  const msg = formatStageErrorMessage({
    stageLabel: UPLOAD_STAGE_LABELS['edge-function'],
    status: 401,
    message: 'Unauthorized: invalid or expired admin session.',
  });
  assert.equal(
    msg,
    'Failed at step: Edge Function (admin-upload) (401: Unauthorized: invalid or expired admin session.)',
  );

  const rpcMsg = formatStageErrorMessage({
    stageLabel: UPLOAD_STAGE_LABELS['register-media'],
    status: 404,
    code: 'PGRST202',
    message: 'Could not find function public.admin_register_media',
    hint: 'Run schema.sql',
  });
  assert.match(rpcMsg, /Failed at step: Register media/);
  assert.match(rpcMsg, /404\/PGRST202/);
  assert.match(rpcMsg, /Hint: Run schema\.sql/);
});

test('extractEdgeFunctionError extracts JSON error body and HTTP status from FunctionsHttpError context', async () => {
  const fakeResponse = new Response(
    JSON.stringify({
      error: 'Unauthorized: invalid or expired admin session.',
      code: '42501',
    }),
    { status: 401, headers: { 'Content-Type': 'application/json' } },
  );

  const extracted = await extractEdgeFunctionError({
    name: 'FunctionsHttpError',
    message: 'Edge Function returned a non-2xx status code',
    context: fakeResponse,
  });

  assert.equal(extracted.status, 401);
  assert.equal(extracted.code, '42501');
  assert.equal(extracted.message, 'Unauthorized: invalid or expired admin session.');
});

test('extractEdgeFunctionError explains FunctionsFetchError (CORS / undeployed function)', async () => {
  const extracted = await extractEdgeFunctionError({
    name: 'FunctionsFetchError',
    message: 'Failed to send a request to the Edge Function',
  });

  assert.equal(extracted.status, null);
  assert.equal(extracted.code, 'FunctionsFetchError');
  assert.match(extracted.message, /--no-verify-jwt/i);
  assert.match(extracted.message, /CORS/i);
});
