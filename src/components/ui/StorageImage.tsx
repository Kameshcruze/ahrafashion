import { useState } from 'react';
import { getImageUrl } from '../../lib/storage';

interface StorageImageProps {
  storagePath: string | null | undefined;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  loading?: 'lazy' | 'eager';
}

/**
 * Renders any storefront/admin image strictly through getImageUrl(storage_path).
 * Never hardcodes external image URLs and always displays a curated cream/gold
 * atelier fallback if storage_path is empty or unavailable.
 */
export function StorageImage({
  storagePath,
  alt,
  className = 'w-full h-full object-cover',
  fallbackLabel,
  loading = 'lazy',
}: StorageImageProps) {
  const [hasError, setHasError] = useState(false);
  const resolvedUrl = getImageUrl(storagePath);

  if (!resolvedUrl || hasError) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`relative flex flex-col items-center justify-center bg-gradient-to-br from-beige via-cream to-beige/80 text-muted border border-border/60 select-none overflow-hidden ${className}`}
      >
        <svg
          viewBox="0 0 36 22"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-8 h-5 text-gold/75 mb-2"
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
        </svg>
        <span className="font-serif italic text-base text-espresso/80 px-3 text-center">
          {fallbackLabel || alt}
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
