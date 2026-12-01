// Supabase Edge Function: admin-upload
// Deploy with: supabase functions deploy admin-upload --no-verify-jwt
// Required Secrets:
//   SUPABASE_URL
//   SUPABASE_SERVICE_ROLE_KEY
//   ALLOWED_ORIGINS (optional comma-separated list, e.g. "https://www.ahrafashion.in,http://localhost:3000")

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';

const BUCKET_NAME = 'ahra-media';
const MAX_FILE_BYTES = 2 * 1024 * 1024; // 2 MB
const ALLOWED_MIME_TYPE = 'image/webp';
const ALLOWED_FOLDERS = new Set(['products', 'categories', 'hero', 'banners', 'settings']);
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const DEFAULT_ALLOWED_ORIGINS = [
  'https://www.ahrafashion.in',
  'https://ahrafashion.in',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
];

function getCorsHeaders(req: Request): Record<string, string> {
  const configured = (Deno.env.get('ALLOWED_ORIGINS') ?? '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  const allowedList = configured.length > 0 ? configured : DEFAULT_ALLOWED_ORIGINS;
  const origin = req.headers.get('origin') ?? '';
  const allowOrigin = allowedList.includes(origin) ? origin : allowedList[0];

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-admin-token',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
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
  if (!trimmed || trimmed.startsWith('/') || trimmed.includes('..') || trimmed.includes('\\')) {
    return false;
  }
  return /^(products|categories|hero|banners|settings|thumbs)\/[a-zA-Z0-9._-]+$/.test(trimmed);
}

Deno.serve(async (req: Request) => {
  const corsHeaders = getCorsHeaders(req);

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405, corsHeaders);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ error: 'Server storage configuration is incomplete.' }, 500, corsHeaders);
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400, corsHeaders);
  }

  // Accept admin session token via body.token or x-admin-token header
  const rawToken =
    typeof body.token === 'string'
      ? body.token.trim()
      : (req.headers.get('x-admin-token') ?? '').trim();

  if (!UUID_REGEX.test(rawToken)) {
    return jsonResponse({ error: 'Unauthorized: invalid admin token format.' }, 401, corsHeaders);
  }

  // Service-role client (kept strictly inside Edge Function secrets)
  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Validate admin session via Postgres SECURITY DEFINER assert_admin(p_token)
  const { error: authError } = await adminClient.rpc('assert_admin', {
    p_token: rawToken,
  });

  if (authError) {
    return jsonResponse({ error: 'Unauthorized: invalid or expired admin session.' }, 401, corsHeaders);
  }

  const action = typeof body.action === 'string' ? body.action : 'sign-upload';

  // --------------------------------------------------------------------------
  // ACTION 1: sign-upload — issue signed upload URL(s) for server-generated paths
  // --------------------------------------------------------------------------
  if (action === 'sign-upload') {
    const folder = typeof body.folder === 'string' ? body.folder.trim().toLowerCase() : 'products';
    const contentType = typeof body.contentType === 'string' ? body.contentType.trim().toLowerCase() : '';
    const sizeBytes = typeof body.sizeBytes === 'number' ? body.sizeBytes : NaN;
    const includeThumb = Boolean(body.includeThumb);
    const thumbSizeBytes = typeof body.thumbSizeBytes === 'number' ? body.thumbSizeBytes : null;

    if (!ALLOWED_FOLDERS.has(folder)) {
      return jsonResponse(
        { error: `Invalid folder. Allowed folders: ${Array.from(ALLOWED_FOLDERS).join(', ')}.` },
        400,
        corsHeaders,
      );
    }

    if (contentType !== ALLOWED_MIME_TYPE) {
      return jsonResponse({ error: 'Only image/webp uploads are allowed.' }, 400, corsHeaders);
    }

    if (!Number.isFinite(sizeBytes) || sizeBytes <= 0 || sizeBytes > MAX_FILE_BYTES) {
      return jsonResponse({ error: 'Image size must be greater than 0 and at most 2 MB.' }, 400, corsHeaders);
    }

    if (includeThumb && thumbSizeBytes !== null) {
      if (!Number.isFinite(thumbSizeBytes) || thumbSizeBytes <= 0 || thumbSizeBytes > MAX_FILE_BYTES) {
        return jsonResponse({ error: 'Thumbnail size must be at most 2 MB.' }, 400, corsHeaders);
      }
    }

    const fileId = crypto.randomUUID();
    const storagePath = `${folder}/${fileId}.webp`;
    const thumbPath = includeThumb ? `thumbs/${fileId}.webp` : null;

    const { data: mainSigned, error: mainErr } = await adminClient.storage
      .from(BUCKET_NAME)
      .createSignedUploadUrl(storagePath);

    if (mainErr || !mainSigned) {
      return jsonResponse({ error: 'Failed to create signed upload URL.' }, 500, corsHeaders);
    }

    let thumbSigned: { signedUrl: string; token: string; path: string } | null = null;
    if (thumbPath) {
      const { data: tData, error: tErr } = await adminClient.storage
        .from(BUCKET_NAME)
        .createSignedUploadUrl(thumbPath);

      if (tErr || !tData) {
        return jsonResponse({ error: 'Failed to create thumbnail signed upload URL.' }, 500, corsHeaders);
      }
      thumbSigned = {
        signedUrl: tData.signedUrl,
        token: tData.token,
        path: thumbPath,
      };
    }

    return jsonResponse(
      {
        bucket: BUCKET_NAME,
        storage_path: storagePath,
        signed_url: mainSigned.signedUrl,
        upload_token: mainSigned.token,
        thumb: thumbSigned
          ? {
              thumb_path: thumbSigned.path,
              signed_url: thumbSigned.signedUrl,
              upload_token: thumbSigned.token,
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
      return jsonResponse({ error: rpcErr?.message ?? 'Failed to delete media record.' }, 400, corsHeaders);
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
            storage_warning: 'Database record deleted, but one or more storage files could not be removed.',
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
});
