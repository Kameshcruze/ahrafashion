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

export interface AdminLoginErrorInput {
  code?: string | null;
  message?: string | null;
  details?: string | null;
  hint?: string | null;
  status?: number | null;
}

/**
 * Maps admin sign-in errors to clear, user-friendly messages without falsely
 * telling the user their password is wrong when the backend function is
 * unreachable or misconfigured. In development (isDev: true), includes the
 * real error code, HTTP status, and hint for faster debugging.
 */
export function classifyAdminLoginError(
  error: AdminLoginErrorInput,
  options?: { isDev?: boolean },
): string {
  const msg = (error.message ?? '').trim();
  const lower = msg.toLowerCase();
  const code = (error.code ?? '').trim().toUpperCase();
  const hint = (error.hint ?? '').trim();
  const isDev = Boolean(options?.isDev);

  if (lower.includes('too many failed login attempts')) {
    return 'Too many failed login attempts. Please try again in 15 minutes.';
  }

  if (
    lower.includes('invalid username or password') ||
    lower.includes('username and password are required') ||
    code === '42501' ||
    code === '22023'
  ) {
    return 'Invalid username or password';
  }

  if (NETWORK_ERROR_PATTERNS.some((re) => re.test(msg))) {
    return isDev && msg
      ? `Network error during sign-in: ${msg}`
      : 'Please check your internet connection and try again.';
  }

  if (isDev) {
    const tags = [code, error.status ? `HTTP ${error.status}` : ''].filter(Boolean).join(' / ');
    const prefix = tags ? `Admin login failed [${tags}]` : 'Admin login failed';
    const parts = [msg || 'Unexpected response from admin_login RPC'];
    if (hint) parts.push(`Hint: ${hint}`);
    return `${prefix}: ${parts.join(' — ')}`;
  }

  return 'Unable to sign in right now. Please try again shortly.';
}

