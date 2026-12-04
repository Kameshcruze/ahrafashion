const TECHNICAL_ERROR_PATTERNS: RegExp[] = [
  /supabase/i,
  /postgrest/i,
  /pgrst\d*/i,
  /postgres/i,
  /\bsql\b/i,
  /\brpc\b/i,
  /edge function/i,
  /signed url/i,
  /storage bucket/i,
  /ahra-media/i,
  /relation\s+"?[\w.]+"?\s+does not exist/i,
  /function\s+[\w.()]+\s+does not exist/i,
  /column\s+"?[\w.]+"?\s+does not exist/i,
  /violates\s+(row-level security|foreign key|check|not-null)/i,
  /permission denied/i,
  /jwt|jws|apikey|api key/i,
  /syntax error/i,
  /invalid input syntax/i,
  /unexpected token|unexpected end of json|json\.parse/i,
  /schema cache/i,
  /internal server error/i,
  /status code 5\d\d|status 5\d\d/i,
  /\bstack\b|\bat\s+\w+\s+\(/i,
];

const NETWORK_ERROR_PATTERNS: RegExp[] = [
  /failed to fetch/i,
  /networkerror/i,
  /network request failed/i,
  /load failed/i,
  /fetch failed/i,
  /econnrefused|enotfound|etimedout/i,
  /timed?\s*out/i,
];

const DUPLICATE_ERROR_PATTERNS: RegExp[] = [
  /duplicate key/i,
  /unique constraint/i,
  /already exists/i,
];

/**
 * Converts raw technical, network, or database error strings into plain,
 * customer-friendly messages while preserving clear business validation errors
 * (e.g. insufficient stock, invalid coupon, minimum order, or lockout messages).
 */
export function toFriendlyErrorMessage(
  rawMessage: string | null | undefined,
  fallback = 'Something went wrong. Please try again.',
): string {
  const cleaned = (rawMessage ?? '').trim();
  if (!cleaned) return fallback;

  if (NETWORK_ERROR_PATTERNS.some((re) => re.test(cleaned))) {
    return 'Please check your internet connection and try again.';
  }

  if (DUPLICATE_ERROR_PATTERNS.some((re) => re.test(cleaned))) {
    return 'This entry already exists. Please use a different name, SKU, or code.';
  }

  if (TECHNICAL_ERROR_PATTERNS.some((re) => re.test(cleaned))) {
    return fallback;
  }

  return cleaned;
}
