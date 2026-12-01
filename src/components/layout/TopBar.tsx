import { Instagram, Mail, Truck, MapPin } from 'lucide-react';
import { BRAND_CONTACT } from '../../utils/navigation';

export function TopBar() {
  return (
    <div className="bg-chocolate text-cream/95 border-b border-gold/20 text-[12px] leading-none">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        {/* Left: Social & Email */}
        <div className="flex items-center gap-5 min-w-0">
          <a
            href={BRAND_CONTACT.instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-cream/90 hover:text-gold-light transition-colors whitespace-nowrap"
          >
            <Instagram className="w-3.5 h-3.5 text-gold-light shrink-0" aria-hidden="true" />
            <span>{BRAND_CONTACT.instagramHandle}</span>
          </a>
          <a
            href={`mailto:${BRAND_CONTACT.email}`}
            className="hidden sm:inline-flex items-center gap-1.5 text-cream/90 hover:text-gold-light transition-colors whitespace-nowrap"
          >
            <Mail className="w-3.5 h-3.5 text-gold-light shrink-0" aria-hidden="true" />
            <span>{BRAND_CONTACT.email}</span>
          </a>
        </div>

        {/* Right: Delivery Highlights */}
        <div className="hidden lg:flex items-center gap-5 min-w-0">
          <span className="inline-flex items-center gap-2 text-cream/90 whitespace-nowrap">
            <Truck className="w-3.5 h-3.5 text-gold-light shrink-0" aria-hidden="true" />
            <span>{BRAND_CONTACT.deliveryIndia}</span>
          </span>
          <span className="h-3.5 w-px bg-cream/20" aria-hidden="true" />
          <span className="inline-flex items-center gap-1.5 text-cream/90 whitespace-nowrap">
            <MapPin className="w-3.5 h-3.5 text-gold-light shrink-0" aria-hidden="true" />
            <span>{BRAND_CONTACT.deliveryTamilNadu}</span>
          </span>
        </div>

        {/* Compact mobile/tablet right highlight */}
        <div className="flex lg:hidden items-center gap-1.5 text-cream/90 text-[11px] truncate">
          <Truck className="w-3.5 h-3.5 text-gold-light shrink-0" aria-hidden="true" />
          <span className="truncate">{BRAND_CONTACT.deliveryIndia}</span>
        </div>
      </div>
    </div>
  );
}
