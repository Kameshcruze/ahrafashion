import { Link } from 'react-router-dom';
import { Instagram, Mail, Globe } from 'lucide-react';
import { BrandLogo } from '../ui/BrandLogo';
import {
  BRAND_CONTACT,
  FOOTER_QUICK_LINKS,
  FOOTER_SUPPORT_LINKS,
} from '../../utils/navigation';

export function Footer() {
  return (
    <footer className="bg-chocolate text-cream border-t border-gold/25">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10 pb-10">
          {/* Column 1: Brand & Blurb */}
          <div className="lg:col-span-4 space-y-4">
            <Link to="/" aria-label="AHRA FASHION | JEWELS — Home" className="inline-block">
              <BrandLogo variant="footer" />
            </Link>
            <p className="text-sm text-cream/80 leading-relaxed max-w-xs">
              A curated destination for elegant women&apos;s dresses and timeless jewellery.
              Where tradition meets modern elegance.
            </p>
          </div>

          {/* Column 2: Quick Links */}
          <div className="lg:col-span-2">
            <h3 className="font-serif text-lg font-medium text-cream tracking-wide mb-4">
              Quick Links
            </h3>
            <ul className="space-y-2.5 text-sm text-cream/80">
              {FOOTER_QUICK_LINKS.map((link) => (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    className="hover:text-gold-light transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Customer Support */}
          <div className="lg:col-span-3">
            <h3 className="font-serif text-lg font-medium text-cream tracking-wide mb-4">
              Customer Support
            </h3>
            <ul className="space-y-2.5 text-sm text-cream/80">
              {FOOTER_SUPPORT_LINKS.map((link) => (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    className="hover:text-gold-light transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 4: Get in Touch */}
          <div className="lg:col-span-3">
            <h3 className="font-serif text-lg font-medium text-cream tracking-wide mb-4">
              Get in Touch
            </h3>
            <ul className="space-y-3 text-sm text-cream/85">
              <li>
                <a
                  href={BRAND_CONTACT.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2.5 hover:text-gold-light transition-colors"
                >
                  <Instagram className="w-4 h-4 text-gold-light shrink-0" aria-hidden="true" />
                  <span>{BRAND_CONTACT.instagramHandle}</span>
                </a>
              </li>
              <li>
                <a
                  href={`mailto:${BRAND_CONTACT.email}`}
                  className="inline-flex items-center gap-2.5 hover:text-gold-light transition-colors"
                >
                  <Mail className="w-4 h-4 text-gold-light shrink-0" aria-hidden="true" />
                  <span>{BRAND_CONTACT.email}</span>
                </a>
              </li>
              <li>
                <a
                  href={BRAND_CONTACT.websiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2.5 hover:text-gold-light transition-colors"
                >
                  <Globe className="w-4 h-4 text-gold-light shrink-0" aria-hidden="true" />
                  <span>{BRAND_CONTACT.websiteDisplay}</span>
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Hairline Divider & Copyright */}
        <div className="pt-6 border-t border-cream/15 flex flex-col sm:flex-row items-center justify-center gap-2 text-xs text-cream/70 text-center">
          <span>{BRAND_CONTACT.copyright}</span>
          <span className="hidden sm:inline text-cream/35" aria-hidden="true">
            |
          </span>
          <a
            href={BRAND_CONTACT.websiteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-gold-light transition-colors"
          >
            {BRAND_CONTACT.websiteDisplay}
          </a>
        </div>
      </div>
    </footer>
  );
}
