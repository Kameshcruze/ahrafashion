import { useState } from 'react';
import { getImageUrl } from '../../lib/storage';

interface StorageImageProps {
  storagePath: string | null | undefined;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  fallbackTone?: 'cream' | 'plum' | 'emerald' | 'rose' | 'gold' | 'lavender';
  loading?: 'lazy' | 'eager';
}

const TONE_CLASSES: Record<NonNullable<StorageImageProps['fallbackTone']>, string> = {
  cream: 'from-[#F4E9DA] via-[#FBF6EE] to-[#EADBC6] text-espresso',
  plum: 'from-[#5A2D3A] via-[#45212C] to-[#2F161D] text-cream',
  emerald: 'from-[#234C3E] via-[#1B3C31] to-[#132A22] text-cream',
  rose: 'from-[#EBD7D5] via-[#F6ECEA] to-[#DFC5C2] text-espresso',
  gold: 'from-[#3A2321] via-[#4E2F20] to-[#2C1A16] text-cream',
  lavender: 'from-[#DFD3E5] via-[#EFE8F3] to-[#CFC0DA] text-espresso',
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

/**
 * Renders every storefront/admin image strictly through getImageUrl(storage_path).
 * Never hardcodes external image URLs and displays a curated atelier artwork card
 * when Supabase Storage images are not yet uploaded.
 */
export function StorageImage({
  storagePath,
  alt,
  className = 'w-full h-full object-cover',
  fallbackLabel,
  fallbackTone,
  loading = 'lazy',
}: StorageImageProps) {
  const [hasError, setHasError] = useState(false);
  const resolvedUrl = getImageUrl(storagePath);

  if (!resolvedUrl || hasError) {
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
          className={`pointer-events-none absolute inset-3 rounded-[4px] border ${
            isDark ? 'border-gold-light/25' : 'border-gold/30'
          }`}
        />
        <svg
          viewBox="0 0 36 22"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={`w-9 h-5 mb-2.5 ${isDark ? 'text-gold-light' : 'text-gold-dark'}`}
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
            isDark ? 'text-cream/95' : 'text-espresso/90'
          }`}
        >
          {fallbackLabel || alt}
        </span>
        <span
          className={`mt-1.5 font-sans text-[9px] uppercase tracking-[0.26em] ${
            isDark ? 'text-gold-light/80' : 'text-muted'
          }`}
        >
          AHRA ATELIER
        </span>
      </div>
    );
  }

  return (
    <img
      src={resolvedUrl}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
    />
  );
}
