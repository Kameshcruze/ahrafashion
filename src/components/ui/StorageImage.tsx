import { useEffect, useState } from 'react';
import { getImageUrl } from '../../lib/storage';

interface StorageImageProps {
  storagePath: string | null | undefined;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  fallbackTone?: 'cream' | 'plum' | 'emerald' | 'rose' | 'gold' | 'lavender';
  fallbackShape?: 'rect' | 'circle';
  loading?: 'lazy' | 'eager';
}

const TONE_CLASSES: Record<NonNullable<StorageImageProps['fallbackTone']>, string> = {
  cream: 'from-[#FFFFFF] to-[#EFEFEF] text-[#111111]',
  plum: 'from-[#555555] to-[#1A1A1A] text-white',
  emerald: 'from-[#0D0D0D] to-[#3A3A3A] text-white',
  rose: 'from-[#F4F4F4] to-[#E3E3E3] text-[#111111]',
  gold: 'from-[#2B2B2B] to-[#000000] text-white',
  lavender: 'from-[#F7F7F7] to-[#E4E4E4] text-[#111111]',
};

function inferToneFromPath(path: string | null | undefined): NonNullable<StorageImageProps['fallbackTone']> {
  const lower = (path ?? '').toLowerCase();
  if (lower.includes('lavender')) return 'lavender';
  if (lower.includes('plum') || lower.includes('wine') || lower.includes('maroon') || lower.includes('hero/festive')) return 'plum';
  if (lower.includes('emerald') || lower.includes('sage')) return 'emerald';
  if (lower.includes('blush') || lower.includes('rose')) return 'rose';
  if (lower.includes('kundan') || lower.includes('jhumka') || lower.includes('bangles') || lower.includes('choker') || lower.includes('jewel')) return 'gold';
  return 'cream';
}

function appendRetryParam(url: string, attempt: number): string {
  if (attempt <= 0 || !/^https?:\/\//i.test(url)) return url;
  const separator = url.includes('?') ? '&' : '?';
  return `${url}${separator}retry=${attempt}`;
}

/**
 * Renders every storefront/admin image strictly through getImageUrl(storage_path).
 * Resets error state automatically whenever storagePath changes and performs one
 * quiet retry on transient network/CDN hiccups before showing the atelier fallback.
 */
export function StorageImage({
  storagePath,
  alt,
  className = 'w-full h-full object-cover',
  fallbackLabel,
  fallbackTone,
  fallbackShape = 'rect',
  loading = 'lazy',
}: StorageImageProps) {
  const resolvedUrl = getImageUrl(storagePath);
  const [retryState, setRetryState] = useState<{ url: string; attempt: number; failed: boolean }>({
    url: resolvedUrl,
    attempt: 0,
    failed: false,
  });

  // Synchronously ignore stale error/retry state from a previous storagePath
  const isSameUrl = retryState.url === resolvedUrl;
  const attempt = isSameUrl ? retryState.attempt : 0;
  const hasFailed = isSameUrl && retryState.failed;

  useEffect(() => {
    if (!resolvedUrl || !isSameUrl || retryState.attempt !== 1 || retryState.failed) return;
    // Wait briefly before firing the single cache-busted retry so transient blips clear
    const timer = window.setTimeout(() => {
      setRetryState((prev) =>
        prev.url === resolvedUrl && prev.attempt === 1 ? { ...prev, attempt: 2 } : prev,
      );
    }, 500);
    return () => window.clearTimeout(timer);
  }, [resolvedUrl, isSameUrl, retryState.attempt, retryState.failed]);

  if (!resolvedUrl || hasFailed) {
    const tone = fallbackTone ?? inferToneFromPath(storagePath || alt);
    const isDark = tone === 'plum' || tone === 'emerald' || tone === 'gold';

    return (
      <div
        role="img"
        aria-label={alt}
        className={`relative flex flex-col items-center justify-center bg-gradient-to-br ${TONE_CLASSES[tone]} select-none overflow-hidden ${className}`}
      >
        {/* Delicate ornamental inner frame */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute ${
            fallbackShape === 'circle' ? 'inset-2.5 rounded-full' : 'inset-3 rounded-[4px]'
          } border ${
            isDark ? 'border-white/25' : 'border-black/15'
          }`}
        />
        <svg
          viewBox="0 0 36 22"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={`w-9 h-5 mb-2.5 ${isDark ? 'text-white' : 'text-[#1A1A1A]'}`}
          aria-hidden="true"
        >
          <path
            d="M18 2C16.2 6.8 15.2 11.4 18 16.5C20.8 11.4 19.8 6.8 18 2Z"
            stroke="currentColor"
            strokeWidth="1.2"
          />
          <path
            d="M18 16.5C13.5 14.8 10.6 10.6 10 6C13.6 7.4 16 11.2 18 16.5Z"
            stroke="currentColor"
            strokeWidth="1.2"
          />
          <path
            d="M18 16.5C22.5 14.8 25.4 10.6 26 6C22.4 7.4 20 11.2 18 16.5Z"
            stroke="currentColor"
            strokeWidth="1.2"
          />
          <circle cx="18" cy="19.5" r="1.2" fill="currentColor" />
        </svg>
        <span
          className={`font-serif italic text-base sm:text-lg px-5 text-center leading-snug ${
            isDark ? 'text-white' : 'text-[#111111]'
          }`}
        >
          {fallbackLabel || alt}
        </span>
        <span
          className={`mt-1.5 font-sans text-[9px] uppercase tracking-[0.26em] ${
            isDark ? 'text-[#BDBDBD]' : 'text-[#5F5F5F]'
          }`}
        >
          AHRA ATELIER
        </span>
      </div>
    );
  }

  // While waiting for the 500ms retry delay (attempt === 1), render subtle loading surface
  if (attempt === 1) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`bg-surface-soft animate-pulse ${className}`}
      />
    );
  }

  const effectiveSrc = attempt >= 2 ? appendRetryParam(resolvedUrl, 1) : resolvedUrl;

  return (
    <img
      key={effectiveSrc}
      src={effectiveSrc}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => {
        if (attempt === 0 && /^https?:\/\//i.test(resolvedUrl)) {
          setRetryState({ url: resolvedUrl, attempt: 1, failed: false });
        } else {
          setRetryState({ url: resolvedUrl, attempt: 2, failed: true });
        }
      }}
      className={className}
    />
  );
}
