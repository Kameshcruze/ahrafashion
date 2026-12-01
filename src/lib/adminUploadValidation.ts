import type { UploadFolder } from '../types/database';

export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB
export const ALLOWED_UPLOAD_MIME = 'image/webp';
export const ALLOWED_UPLOAD_FOLDERS: readonly UploadFolder[] = [
  'products',
  'categories',
  'hero',
  'banners',
  'settings',
];

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const INDIAN_PHONE_REGEX = /^[0-9]{10}$/;
const INDIAN_PINCODE_REGEX = /^[0-9]{6}$/;

export function isValidUuid(value: string | null | undefined): boolean {
  return typeof value === 'string' && UUID_REGEX.test(value.trim());
}

export function normalizeIndianPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  return digits;
}

export function isValidIndianPhone(raw: string): boolean {
  return INDIAN_PHONE_REGEX.test(normalizeIndianPhone(raw));
}

export function isValidIndianPincode(raw: string): boolean {
  return INDIAN_PINCODE_REGEX.test(raw.trim());
}

export function validateWebpUploadInput(input: {
  folder: string;
  contentType: string;
  sizeBytes: number;
}): { valid: true } | { valid: false; error: string } {
  if (!ALLOWED_UPLOAD_FOLDERS.includes(input.folder as UploadFolder)) {
    return { valid: false, error: 'Unsupported upload folder.' };
  }
  if (input.contentType.trim().toLowerCase() !== ALLOWED_UPLOAD_MIME) {
    return { valid: false, error: 'Only WebP images (image/webp) are accepted.' };
  }
  if (!Number.isFinite(input.sizeBytes) || input.sizeBytes <= 0 || input.sizeBytes > MAX_UPLOAD_BYTES) {
    return { valid: false, error: 'File size must be between 1 byte and 2 MB.' };
  }
  return { valid: true };
}
