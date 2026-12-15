import type { UploadFolder } from '../types/database';
import {
  computeResizedDimensions,
  formatFileSize,
  MAX_MAIN_IMAGE_DIMENSION,
  MAX_THUMB_DIMENSION,
  validateRawImageFile,
  WEBP_QUALITY,
} from '../utils/adminHelpers';

export const MAX_CONVERTED_WEBP_BYTES = 2 * 1024 * 1024; // 2 MB limit for standard product/category images
export const MAX_HIGH_QUALITY_WEBP_BYTES = 10 * 1024 * 1024; // 10 MB limit for uncompressed hero banners
const FALLBACK_WEBP_QUALITY = 0.72;
export const HIGH_QUALITY_WEBP_QUALITY = 1.0;

export type UploadStageId =
  | 'validation'
  | 'webp-main'
  | 'webp-thumb'
  | 'edge-function'
  | 'upload-main'
  | 'upload-thumb'
  | 'register-media';

export const UPLOAD_STAGE_LABELS: Record<UploadStageId, string> = {
  validation: 'File validation',
  'webp-main': 'Prepare main image',
  'webp-thumb': 'Prepare thumbnail',
  'edge-function': 'Edge Function (admin-upload)',
  'upload-main': 'Main image upload',
  'upload-thumb': 'Thumbnail upload',
  'register-media': 'Register media',
};

export interface UploadErrorDetails {
  stage: UploadStageId;
  stageLabel: string;
  message: string;
  status?: number | null;
  code?: string | null;
  details?: string | null;
  hint?: string | null;
  raw?: unknown;
}

export interface UploadStageResult {
  stage: UploadStageId;
  label: string;
  status: 'pass' | 'fail' | 'skipped';
  durationMs: number;
  detail: string;
}

export class UploadStageError extends Error {
  readonly stage: UploadStageId;
  readonly stageLabel: string;
  readonly status?: number | null;
  readonly code?: string | null;
  readonly details?: string | null;
  readonly hint?: string | null;
  readonly raw?: unknown;

  constructor(info: UploadErrorDetails) {
    super(formatStageErrorMessage(info));
    this.name = 'UploadStageError';
    this.stage = info.stage;
    this.stageLabel = info.stageLabel;
    this.status = info.status;
    this.code = info.code;
    this.details = info.details;
    this.hint = info.hint;
    this.raw = info.raw;
  }
}

/**
 * Formats a clear stage-attributed error message so admins can see exactly which
 * step failed and why (e.g. "Failed at step: Edge Function (admin-upload) (401: invalid session)").
 */
export function formatStageErrorMessage(info: {
  stageLabel: string;
  message: string;
  status?: number | null;
  code?: string | null;
  hint?: string | null;
}): string {
  const statusPart = info.status ? `${info.status}` : '';
  const codePart = info.code && info.code !== statusPart ? info.code : '';
  const prefixTag = [statusPart, codePart].filter(Boolean).join('/');
  const cleanMsg = (info.message || 'Unknown error').trim();
  const detailParts = [prefixTag ? `${prefixTag}: ${cleanMsg}` : cleanMsg];
  if (info.hint?.trim()) {
    detailParts.push(`Hint: ${info.hint.trim()}`);
  }
  return `Failed at step: ${info.stageLabel} (${detailParts.join(' — ')})`;
}

/**
 * Logs full structured stage error details to the browser console for debugging.
 */
export function logUploadStageError(info: UploadErrorDetails): void {
  console.error(`[ImageUpload:${info.stage}] ${info.stageLabel} failed:`, {
    stage: info.stage,
    stageLabel: info.stageLabel,
    message: info.message,
    status: info.status ?? null,
    code: info.code ?? null,
    details: info.details ?? null,
    hint: info.hint ?? null,
    raw: info.raw ?? null,
  });
}

/**
 * Sanitizes a storage path returned by the Edge Function so it never starts
 * with a leading slash or contains whitespace or traversal segments.
 */
export function sanitizeSignedStoragePath(path: string | null | undefined): string {
  const trimmed = (path ?? '').trim().replace(/^\/+/, '');
  if (!trimmed || trimmed.includes('..') || trimmed.includes('\\') || /\s/.test(trimmed)) {
    throw new Error(`Invalid storage path "${path ?? ''}" (must have no leading slash or spaces).`);
  }
  return trimmed;
}

/**
 * Detects HEIC / HEIF files by MIME type or file extension.
 */
export function isHeicFile(file: { name?: string; type?: string }): boolean {
  const mime = (file.type ?? '').toLowerCase();
  const name = (file.name ?? '').toLowerCase();
  return (
    mime === 'image/heic' ||
    mime === 'image/heif' ||
    mime === 'image/heic-sequence' ||
    mime === 'image/heif-sequence' ||
    /\.(heic|heif)$/i.test(name)
  );
}

export function isWebpFile(file: { name?: string; type?: string }): boolean {
  const mime = (file.type ?? '').toLowerCase();
  const name = (file.name ?? '').toLowerCase();
  return mime === 'image/webp' || /\.webp$/i.test(name);
}

/**
 * Pure encoding profile selector used by both tests and the browser pipeline.
 * Hero banners preserve original dimensions and encode at maximum quality (1.0) without compression.
 */
export function resolveImageEncodingProfile(options?: { preserveQuality?: boolean }): {
  preserveOriginalDimensions: boolean;
  maxDimension: number | null;
  quality: number;
  allowFallbackCompression: boolean;
  maxOutputBytes: number;
} {
  if (options?.preserveQuality) {
    return {
      preserveOriginalDimensions: true,
      maxDimension: null,
      quality: HIGH_QUALITY_WEBP_QUALITY,
      allowFallbackCompression: false,
      maxOutputBytes: MAX_HIGH_QUALITY_WEBP_BYTES,
    };
  }
  return {
    preserveOriginalDimensions: false,
    maxDimension: MAX_MAIN_IMAGE_DIMENSION,
    quality: WEBP_QUALITY,
    allowFallbackCompression: true,
    maxOutputBytes: MAX_CONVERTED_WEBP_BYTES,
  };
}

/**
 * Extracts exact HTTP status, code, message, details, and hint from a
 * supabase.functions.invoke() error (FunctionsHttpError / FunctionsFetchError / FunctionsRelayError).
 */
export async function extractEdgeFunctionError(fnError: unknown): Promise<{
  status: number | null;
  code: string | null;
  message: string;
  details: string | null;
  hint: string | null;
}> {
  if (!fnError || typeof fnError !== 'object') {
    return {
      status: null,
      code: null,
      message: String(fnError || 'No response returned by admin-upload Edge Function.'),
      details: null,
      hint: null,
    };
  }

  const errObj = fnError as {
    name?: string;
    message?: string;
    context?: unknown;
  };

  let status: number | null = null;
  let code: string | null = errObj.name ?? null;
  let message = errObj.message ?? 'Edge Function request failed.';
  let details: string | null = null;
  let hint: string | null = null;

  // FunctionsHttpError attaches the fetch Response in error.context
  const ctx = errObj.context as
    | {
        status?: number;
        statusText?: string;
        clone?: () => { text: () => Promise<string> };
        text?: () => Promise<string>;
      }
    | undefined;

  if (ctx && typeof ctx === 'object' && typeof ctx.status === 'number') {
    status = ctx.status;
    let bodyText = '';
    try {
      const readable = typeof ctx.clone === 'function' ? ctx.clone() : ctx;
      if (typeof readable.text === 'function') {
        bodyText = await readable.text();
      }
    } catch {
      bodyText = '';
    }

    if (bodyText) {
      try {
        const parsed = JSON.parse(bodyText) as Record<string, unknown>;
        const bodyMsg =
          (typeof parsed.error === 'string' && parsed.error) ||
          (typeof parsed.message === 'string' && parsed.message) ||
          (typeof parsed.msg === 'string' && parsed.msg);
        if (bodyMsg) message = bodyMsg;
        if (typeof parsed.code === 'string' && parsed.code) code = parsed.code;
        if (parsed.details != null) {
          details = typeof parsed.details === 'string' ? parsed.details : JSON.stringify(parsed.details);
        }
        if (typeof parsed.hint === 'string' && parsed.hint) hint = parsed.hint;
      } catch {
        message = bodyText.slice(0, 300);
      }
    } else if (ctx.statusText) {
      message = `${ctx.statusText}`;
    }
  } else if (errObj.name === 'FunctionsFetchError' || /failed to send a request/i.test(message)) {
    code = 'FunctionsFetchError';
    message =
      'Failed to reach admin-upload Edge Function (check that it is deployed with --no-verify-jwt and allows CORS for this origin)';
  }

  return { status, code, message, details, hint };
}

/**
 * Converts HEIC/HEIF images to JPEG in the browser using heic2any before canvas decoding.
 */
async function prepareDecodableBlob(file: File, preserveQuality = false): Promise<Blob> {
  if (!isHeicFile(file)) {
    return file;
  }
  const mod = await import('heic2any');
  const heic2anyFn = (mod.default ?? mod) as (options: {
    blob: Blob;
    toType: string;
    quality?: number;
  }) => Promise<Blob | Blob[]>;
  const converted = await heic2anyFn({
    blob: file,
    toType: preserveQuality ? 'image/png' : 'image/jpeg',
    quality: preserveQuality ? 1 : 0.92,
  });
  return Array.isArray(converted) ? converted[0] : converted;
}

/**
 * Decodes an image respecting EXIF orientation via createImageBitmap({ imageOrientation: 'from-image' }),
 * falling back cleanly if the browser does not support createImageBitmap options.
 */
async function decodeImageSourceWithExif(
  blob: Blob,
  fileName: string,
): Promise<{
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close(),
      };
    } catch {
      try {
        const bitmap = await createImageBitmap(blob);
        return {
          source: bitmap,
          width: bitmap.width,
          height: bitmap.height,
          cleanup: () => bitmap.close(),
        };
      } catch {
        // Fall through to HTMLImageElement
      }
    }
  }

  const objectUrl = URL.createObjectURL(blob);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      resolve({
        source: img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        cleanup: () => URL.revokeObjectURL(objectUrl),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error(`Could not decode "${fileName}". Try JPG, PNG, WebP, or HEIC.`));
    };
    img.src = objectUrl;
  });
}

/**
 * Draws an image onto a canvas and exports a verified image/webp Blob.
 * When preserveQuality is true, encodes at maximum quality (1.0) without downscaling or lossy fallback compression.
 */
async function renderCanvasToWebpBlob(
  source: CanvasImageSource,
  width: number,
  height: number,
  quality: number,
  options?: { allowFallbackCompression?: boolean; maxOutputBytes?: number },
): Promise<Blob> {
  const allowFallbackCompression = options?.allowFallbackCompression ?? true;
  const maxOutputBytes = options?.maxOutputBytes ?? MAX_CONVERTED_WEBP_BYTES;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not process image (2D canvas context unavailable).');
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, width, height);

  const encode = (q: number) =>
    new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error('Could not process image'));
            return;
          }
          if (blob.type && blob.type !== 'image/webp') {
            reject(new Error('Could not process image format'));
            return;
          }
          resolve(blob);
        },
        'image/webp',
        q,
      );
    });

  let blob = await encode(quality);
  if (allowFallbackCompression && blob.size > maxOutputBytes && quality > FALLBACK_WEBP_QUALITY) {
    blob = await encode(FALLBACK_WEBP_QUALITY);
  }
  if (blob.size > maxOutputBytes) {
    throw new Error(
      `Image exceeds the ${formatFileSize(maxOutputBytes)} upload limit (${formatFileSize(blob.size)}). Try a smaller photo.`,
    );
  }
  if (blob.size <= 0) {
    throw new Error('Could not process image (output was empty).');
  }
  return blob;
}

/**
 * Runs stages (a) file validation, (b) main image preparation (WebP), and (c) thumbnail preparation
 * with dedicated try/catch and structured error logging for each stage.
 */
export async function prepareAndConvertImageStages(params: {
  file: File;
  preserveQuality?: boolean;
  onProgress?: (percent: number, stageText: string) => void;
  onStageResult?: (result: UploadStageResult) => void;
}): Promise<{
  mainBlob: Blob;
  thumbBlob: Blob;
  width: number;
  height: number;
}> {
  const { file, preserveQuality = false, onProgress, onStageResult } = params;
  const profile = resolveImageEncodingProfile({ preserveQuality });

  // Stage (a): File validation
  const tValStart = performance.now();
  try {
    onProgress?.(10, 'Uploading…');
    const validation = validateRawImageFile(file);
    if (!validation.valid) {
      throw new Error(validation.error);
    }
    onStageResult?.({
      stage: 'validation',
      label: UPLOAD_STAGE_LABELS.validation,
      status: 'pass',
      durationMs: Math.round(performance.now() - tValStart),
      detail: `${file.name} (${formatFileSize(file.size)}, ${file.type || 'unknown MIME'})`,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const info: UploadErrorDetails = {
      stage: 'validation',
      stageLabel: UPLOAD_STAGE_LABELS.validation,
      message,
      raw: err,
    };
    logUploadStageError(info);
    onStageResult?.({
      stage: 'validation',
      label: UPLOAD_STAGE_LABELS.validation,
      status: 'fail',
      durationMs: Math.round(performance.now() - tValStart),
      detail: message,
    });
    throw new UploadStageError(info);
  }

  // Decode source image (with HEIC decoding if needed + EXIF orientation)
  let decoded: { source: CanvasImageSource; width: number; height: number; cleanup: () => void };
  const tMainStart = performance.now();
  let mainBlob: Blob;
  let mainDims: { width: number; height: number };

  // Stage (b): Prepare main image in WebP format
  // For hero banners (preserveQuality=true): preserve original resolution & quality=1.0 without compression.
  try {
    onProgress?.(20, 'Uploading…');
    const decodableBlob = await prepareDecodableBlob(file, preserveQuality);
    decoded = await decodeImageSourceWithExif(decodableBlob, file.name);
    mainDims = profile.preserveOriginalDimensions
      ? { width: Math.max(1, Math.round(decoded.width)), height: Math.max(1, Math.round(decoded.height)) }
      : computeResizedDimensions(decoded.width, decoded.height, profile.maxDimension ?? MAX_MAIN_IMAGE_DIMENSION);

    if (preserveQuality && isWebpFile(file) && file.size <= profile.maxOutputBytes) {
      // Preserve already-WebP hero banner bytes verbatim with zero re-encoding
      mainBlob = file.type === 'image/webp' ? file : new Blob([file], { type: 'image/webp' });
    } else {
      mainBlob = await renderCanvasToWebpBlob(
        decoded.source,
        mainDims.width,
        mainDims.height,
        profile.quality,
        {
          allowFallbackCompression: profile.allowFallbackCompression,
          maxOutputBytes: profile.maxOutputBytes,
        },
      );
    }

    onStageResult?.({
      stage: 'webp-main',
      label: UPLOAD_STAGE_LABELS['webp-main'],
      status: 'pass',
      durationMs: Math.round(performance.now() - tMainStart),
      detail: `${mainDims.width}×${mainDims.height} · ${formatFileSize(mainBlob.size)}`,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Could not process image';
    const info: UploadErrorDetails = {
      stage: 'webp-main',
      stageLabel: UPLOAD_STAGE_LABELS['webp-main'],
      message,
      raw: err,
    };
    logUploadStageError(info);
    onStageResult?.({
      stage: 'webp-main',
      label: UPLOAD_STAGE_LABELS['webp-main'],
      status: 'fail',
      durationMs: Math.round(performance.now() - tMainStart),
      detail: message,
    });
    throw new UploadStageError(info);
  }

  // Stage (c): Prepare 480px thumbnail for fast admin lists
  const tThumbStart = performance.now();
  let thumbBlob: Blob;
  try {
    onProgress?.(30, 'Uploading…');
    const thumbDims = computeResizedDimensions(decoded.width, decoded.height, MAX_THUMB_DIMENSION);
    thumbBlob = await renderCanvasToWebpBlob(decoded.source, thumbDims.width, thumbDims.height, WEBP_QUALITY);
    onStageResult?.({
      stage: 'webp-thumb',
      label: UPLOAD_STAGE_LABELS['webp-thumb'],
      status: 'pass',
      durationMs: Math.round(performance.now() - tThumbStart),
      detail: `${thumbDims.width}×${thumbDims.height} · ${formatFileSize(thumbBlob.size)}`,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Could not process image';
    const info: UploadErrorDetails = {
      stage: 'webp-thumb',
      stageLabel: UPLOAD_STAGE_LABELS['webp-thumb'],
      message,
      raw: err,
    };
    logUploadStageError(info);
    onStageResult?.({
      stage: 'webp-thumb',
      label: UPLOAD_STAGE_LABELS['webp-thumb'],
      status: 'fail',
      durationMs: Math.round(performance.now() - tThumbStart),
      detail: message,
    });
    throw new UploadStageError(info);
  } finally {
    decoded.cleanup();
  }

  return {
    mainBlob,
    thumbBlob,
    width: mainDims.width,
    height: mainDims.height,
  };
}

/**
 * Generates a 100×100 JPEG File named "Artboard 1.jpg.jpeg" for the admin
 * Settings -> Test upload diagnostics runner (verifies spaces & double extensions too).
 */
export async function generateDiagnosticTestImageFile(): Promise<File> {
  const canvas = document.createElement('canvas');
  canvas.width = 100;
  canvas.height = 100;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize canvas for test image.');
  }

  // Brand-styled 100x100 swatch (white + black frame)
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, 100, 100);
  ctx.strokeStyle = '#1A1A1A';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 84, 84);
  ctx.fillStyle = '#0D0D0D';
  ctx.font = 'bold 16px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('AHRA', 50, 44);
  ctx.font = '10px sans-serif';
  ctx.fillText('TEST', 50, 62);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (!b) {
          reject(new Error('Could not generate 100x100 diagnostic JPEG image.'));
          return;
        }
        resolve(b);
      },
      'image/jpeg',
      0.9,
    );
  });

  return new File([blob], 'Artboard 1.jpg.jpeg', { type: 'image/jpeg' });
}

export type UploadDiagnosticFolder = UploadFolder;
