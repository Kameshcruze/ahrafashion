// Supabase Edge Function: admin-upload
// Deploy with: supabase functions deploy admin-upload --no-verify-jwt
// Required Secrets:
//   SUPABASE_URL
//   SUPABASE_SERVICE_ROLE_KEY
// Optional Secret:
//   ALLOWED_ORIGINS (comma-separated list; if omitted, all browser origins are allowed since auth uses custom admin token, not cookies)

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';

const BUCKET_NAME = 'ahra-media';
const MAX_FILE_BYTES = 2 * 1024 * 1024; // 2 MB max for standard WebP images
const MAX_HERO_FILE_BYTES = 10 * 1024 * 1024; // 10 MB max for high-quality uncompressed hero banners
const ALLOWED_MIME_TYPE = 'image/webp';
const ALLOWED_FOLDERS = new Set(['products', 'categories', 'hero', 'banners', 'settings']);
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function getCorsHeaders(req: Request): Record<string, string> {
  const configured = (Deno.env.get('ALLOWED_ORIGINS') ?? '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  const origin = (req.headers.get('origin') ?? '').trim();
  let allowOrigin = '*';

  if (configured.length > 0) {
    allowOrigin = configured.includes(origin) ? origin : configured[0];
  } else if (origin) {
    allowOrigin = origin;
  }

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-admin-token',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  };
}

function jsonResponse(body: unknown, status: number, corsHeaders: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
    },
  });
}

function isSafeStoragePath(path: unknown): path is string {
  if (typeof path !== 'string') return false;
  const trimmed = path.trim();
  if (!trimmed || trimmed.startsWith('/') || trimmed.includes('..') || trimmed.includes('\\') || /\s/.test(trimmed)) {
    return false;
  }
  return /^(products|categories|hero|banners|settings|thumbs)\/[a-zA-Z0-9._-]+$/.test(trimmed);
}

Deno.serve(async (req: Request) => {
  const corsHeaders = getCorsHeaders(req);

  // Always respond 200 to CORS preflight before any auth or body parsing
  if (req.method === 'OPTIONS') {
    return new Response('ok', { status: 200, headers: corsHeaders });
  }

  try {
    if (req.method !== 'POST') {
      return jsonResponse({ error: 'Method not allowed. Use POST.' }, 405, corsHeaders);
    }

    const supabaseUrl = (Deno.env.get('SUPABASE_URL') ?? '').trim();
    const serviceRoleKey = (Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '').trim();

    if (!supabaseUrl) {
      return jsonResponse(
        { error: 'Missing required Edge Function secret: SUPABASE_URL.' },
        500,
        corsHeaders,
      );
    }

    if (!serviceRoleKey) {
      return jsonResponse(
        { error: 'Missing required Edge Function secret: SUPABASE_SERVICE_ROLE_KEY.' },
        500,
        corsHeaders,
      );
    }

    let body: Record<string, unknown>;
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      return jsonResponse({ error: 'Invalid JSON request body.' }, 400, corsHeaders);
    }

    // Accept admin session token via body.token or x-admin-token header
    const rawToken =
      typeof body.token === 'string' && body.token.trim()
        ? body.token.trim()
        : (req.headers.get('x-admin-token') ?? '').trim();

    if (!rawToken) {
      return jsonResponse(
        { error: 'Unauthorized: missing admin session token.' },
        401,
        corsHeaders,
      );
    }

    if (!UUID_REGEX.test(rawToken)) {
      return jsonResponse(
        { error: 'Unauthorized: invalid admin session token format.' },
        401,
        corsHeaders,
      );
    }

    // Service-role client (kept strictly inside Edge Function environment)
    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // Validate admin session via Postgres SECURITY DEFINER assert_admin(p_token)
    const { error: authError } = await adminClient.rpc('assert_admin', {
      p_token: rawToken,
    });

    if (authError) {
      const code = String(authError.code ?? '');
      if (code === 'PGRST202') {
        return jsonResponse(
          {
            error: 'Database function public.assert_admin(p_token) was not found. Run supabase/schema.sql first.',
            code,
            details: authError.details ?? null,
            hint: authError.hint ?? null,
          },
          500,
          corsHeaders,
        );
      }
      return jsonResponse(
        {
          error: 'Unauthorized: invalid or expired admin session.',
          code: code || '42501',
          details: authError.message ?? null,
        },
        401,
        corsHeaders,
      );
    }

    const action = typeof body.action === 'string' ? body.action.trim() : 'sign-upload';

    // --------------------------------------------------------------------------
    // ACTION 1: sign-upload — issue signed upload URL(s) for server-generated paths
    // Original file names are ignored completely to prevent spaces/special chars breaking uploads.
    // --------------------------------------------------------------------------
    if (action === 'sign-upload') {
      const folder = typeof body.folder === 'string' ? body.folder.trim().toLowerCase() : 'products';
      const contentType = typeof body.contentType === 'string' ? body.contentType.trim().toLowerCase() : '';
      const sizeBytes = typeof body.sizeBytes === 'number' ? body.sizeBytes : NaN;
      const includeThumb = Boolean(body.includeThumb);
      const thumbSizeBytes = typeof body.thumbSizeBytes === 'number' ? body.thumbSizeBytes : null;

      if (!ALLOWED_FOLDERS.has(folder)) {
        return jsonResponse(
          { error: `Invalid folder "${folder}". Allowed folders: ${Array.from(ALLOWED_FOLDERS).join(', ')}.` },
          400,
          corsHeaders,
        );
      }

      if (contentType !== ALLOWED_MIME_TYPE) {
        return jsonResponse(
          { error: `Only ${ALLOWED_MIME_TYPE} uploads are allowed (received "${contentType || 'empty'}").` },
          400,
          corsHeaders,
        );
      }

      const maxAllowedBytes =
        folder === 'hero' || folder === 'banners' ? MAX_HERO_FILE_BYTES : MAX_FILE_BYTES;
      const maxAllowedLabel = folder === 'hero' || folder === 'banners' ? '10 MB' : '2 MB';

      if (!Number.isFinite(sizeBytes) || sizeBytes <= 0 || sizeBytes > maxAllowedBytes) {
        return jsonResponse(
          { error: `Image must be between 1 byte and ${maxAllowedLabel} (received ${sizeBytes} bytes).` },
          400,
          corsHeaders,
        );
      }

      if (includeThumb && thumbSizeBytes !== null) {
        if (!Number.isFinite(thumbSizeBytes) || thumbSizeBytes <= 0 || thumbSizeBytes > MAX_FILE_BYTES) {
          return jsonResponse(
            { error: `Thumbnail must be between 1 byte and 2 MB (received ${thumbSizeBytes} bytes).` },
            400,
            corsHeaders,
          );
        }
      }

      // Server-generated UUID paths only: never include user filename
      const fileId = crypto.randomUUID();
      const storagePath = `${folder}/${fileId}.webp`;
      const thumbPath = includeThumb ? `thumbs/${fileId}.webp` : null;

      const { data: mainSigned, error: mainErr } = await adminClient.storage
        .from(BUCKET_NAME)
        .createSignedUploadUrl(storagePath);

      if (mainErr || !mainSigned?.token) {
        return jsonResponse(
          {
            error: `Failed to create signed upload URL for bucket "${BUCKET_NAME}": ${mainErr?.message ?? 'missing upload token'}`,
            details: mainErr ?? null,
          },
          500,
          corsHeaders,
        );
      }

      let thumbSigned: { signedUrl: string; token: string; path: string } | null = null;
      if (thumbPath) {
        const { data: tData, error: tErr } = await adminClient.storage
          .from(BUCKET_NAME)
          .createSignedUploadUrl(thumbPath);

        if (tErr || !tData?.token) {
          return jsonResponse(
            {
              error: `Failed to create thumbnail signed upload URL for bucket "${BUCKET_NAME}": ${tErr?.message ?? 'missing upload token'}`,
              details: tErr ?? null,
            },
            500,
            corsHeaders,
          );
        }
        thumbSigned = {
          signedUrl: tData.signedUrl,
          token: tData.token,
          path: tData.path || thumbPath,
        };
      }

      const cleanMainPath = (mainSigned.path || storagePath).replace(/^\/+/, '');
      const cleanThumbPath = thumbSigned ? thumbSigned.path.replace(/^\/+/, '') : null;

      return jsonResponse(
        {
          bucket: BUCKET_NAME,
          storage_path: cleanMainPath,
          path: cleanMainPath,
          signed_url: mainSigned.signedUrl,
          upload_token: mainSigned.token,
          token: mainSigned.token,
          thumb: thumbSigned && cleanThumbPath
            ? {
                thumb_path: cleanThumbPath,
                path: cleanThumbPath,
                signed_url: thumbSigned.signedUrl,
                upload_token: thumbSigned.token,
                token: thumbSigned.token,
              }
            : null,
        },
        200,
        corsHeaders,
      );
    }

    // --------------------------------------------------------------------------
    // ACTION 2: delete-media — remove DB media row (via RPC) and Storage files
    // --------------------------------------------------------------------------
    if (action === 'delete-media') {
      const mediaId = typeof body.mediaId === 'string' ? body.mediaId.trim() : '';

      if (!UUID_REGEX.test(mediaId)) {
        return jsonResponse({ error: 'Valid mediaId UUID is required.' }, 400, corsHeaders);
      }

      const { data: deletedMedia, error: rpcErr } = await adminClient.rpc('admin_delete_media', {
        p_token: rawToken,
        p_media_id: mediaId,
      });

      if (rpcErr || !deletedMedia) {
        return jsonResponse(
          { error: rpcErr?.message ?? 'Failed to delete media record.', code: rpcErr?.code ?? null },
          400,
          corsHeaders,
        );
      }

      const pathsToRemove: string[] = [];
      if (isSafeStoragePath(deletedMedia.storage_path)) {
        pathsToRemove.push(deletedMedia.storage_path);
      }
      if (isSafeStoragePath(deletedMedia.thumb_path)) {
        pathsToRemove.push(deletedMedia.thumb_path);
      }

      if (pathsToRemove.length > 0) {
        const { error: removeErr } = await adminClient.storage
          .from(BUCKET_NAME)
          .remove(pathsToRemove);

        if (removeErr) {
          return jsonResponse(
            {
              deleted: true,
              media_id: mediaId,
              storage_warning: `Database record deleted, but storage file removal returned: ${removeErr.message}`,
            },
            200,
            corsHeaders,
          );
        }
      }

      return jsonResponse(
        {
          deleted: true,
          media_id: mediaId,
          removed_paths: pathsToRemove,
        },
        200,
        corsHeaders,
      );
    }

    return jsonResponse({ error: `Unsupported action: ${action}` }, 400, corsHeaders);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return jsonResponse(
      { error: `Unexpected Edge Function error: ${message}` },
      500,
      corsHeaders,
    );
  }
});
