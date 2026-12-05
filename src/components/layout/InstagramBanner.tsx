import { Instagram, ArrowRight } from 'lucide-react';
import { BRAND_CONTACT } from '../../utils/navigation';

export function InstagramBanner() {
  return (
    <section
      aria-label="Follow Ahra Fashion on Instagram"
      className="relative overflow-hidden bg-beige border-t border-border"
    >
      {/* Subtle botanical floral accents left & right */}
      <svg
        viewBox="0 0 140 120"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="pointer-events-none hidden sm:block absolute left-0 bottom-0 w-36 h-28 text-black/[0.06]"
      >
        <path
          d="M0 120C28 96 54 78 96 72C66 88 44 102 24 120H0Z"
          fill="currentColor"
        />
        <path
          d="M12 108C26 76 48 48 82 28C58 54 40 80 28 112"
          stroke="currentColor"
          strokeWidth="1.4"
        />
      </svg>
      <svg
        viewBox="0 0 140 120"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="pointer-events-none hidden sm:block absolute right-0 bottom-0 w-36 h-28 text-black/[0.06] -scale-x-100"
      >
        <path
          d="M0 120C28 96 54 78 96 72C66 88 44 102 24 120H0Z"
          fill="currentColor"
        />
        <path
          d="M12 108C26 76 48 48 82 28C58 54 40 80 28 112"
          stroke="currentColor"
          strokeWidth="1.4"
        />
      </svg>

      <div className="relative z-10 max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col md:flex-row items-center justify-between gap-5">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-[6px] bg-card border border-border flex items-center justify-center text-espresso shrink-0">
            <Instagram className="w-5 h-5 text-espresso" strokeWidth={1.7} aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.08em] text-muted">
              Follow Us on Instagram
            </p>
            <p className="font-serif text-xl font-semibold text-espresso leading-tight">
              {BRAND_CONTACT.instagramHandle}
            </p>
          </div>
        </div>

        <span className="hidden md:block h-10 w-px bg-border" aria-hidden="true" />

        <p className="text-sm text-espresso/85 text-center md:text-left max-w-md leading-relaxed">
          Get the latest collections, restocks &amp; exclusive offers on our Instagram.
        </p>

        <a
          href={BRAND_CONTACT.instagramUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-6 py-2.5 bg-white border border-gold text-primary text-sm font-bold rounded-[4px] hover:bg-primary hover:text-white hover:border-primary transition-colors whitespace-nowrap shrink-0"
        >
          <span>Follow Now</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}
