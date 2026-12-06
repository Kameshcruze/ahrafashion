import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  X,
  Home,
  Tag,
  Gem,
  LayoutGrid,
  Star,
  Phone,
  RotateCcw,
  ChevronRight,
  Instagram,
  Mail,
  Globe,
  PackageSearch,
} from 'lucide-react';
import { BrandLogo } from '../ui/BrandLogo';
import { BRAND_CONTACT } from '../../utils/navigation';
import type { JewelleryDropdownNavItem } from '../../utils/catalogFilter';

interface MobileMenuDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  jewelleryItems?: JewelleryDropdownNavItem[];
}

export function MobileMenuDrawer({
  isOpen,
  onClose,
  jewelleryItems = [],
}: MobileMenuDrawerProps) {
  const [expandedGroup, setExpandedGroup] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };

    document.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const toggleGroup = (key: string) => {
    setExpandedGroup((prev) => (prev === key ? null : key));
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Mobile Navigation Menu"
      className="fixed inset-0 z-50 lg:hidden flex"
    >
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-black/45 backdrop-blur-[1px]"
        aria-hidden="true"
      />

      {/* Slide-in Drawer matching mobile design */}
      <aside className="relative z-10 w-[86%] max-w-[330px] h-full bg-card text-espresso shadow-[var(--shadow-dropdown)] flex flex-col overflow-y-auto">
        {/* Subtle floral corner accent at bottom right */}
        <svg
          viewBox="0 0 180 180"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 right-0 w-40 h-40 text-black/[0.06]"
        >
          <path
            d="M180 180C150 140 120 110 78 96C106 118 128 148 142 180H180Z"
            fill="currentColor"
          />
          <path
            d="M172 152C155 110 132 76 92 52C118 82 135 118 146 156"
            stroke="currentColor"
            strokeWidth="1.4"
          />
          <path
            d="M126 118C104 114 82 122 68 138C92 136 112 130 126 118Z"
            stroke="currentColor"
            strokeWidth="1.2"
          />
          <path
            d="M142 86C146 62 138 40 122 24C122 48 128 70 142 86Z"
            stroke="currentColor"
            strokeWidth="1.2"
          />
        </svg>

        {/* Drawer Header */}
        <div className="relative flex items-center justify-center px-5 pt-6 pb-5 border-b border-border">
          <Link to="/" onClick={onClose} aria-label="AHRA Fashion & Jewels Home">
            <BrandLogo variant="mobile" />
          </Link>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="absolute right-3 top-1/2 -translate-y-1/2 w-11 h-11 inline-flex items-center justify-center text-espresso hover:text-gold-dark transition-colors rounded-[4px]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav aria-label="Mobile menu" className="relative z-10 px-5 py-1.5 flex-1">
          <ul className="divide-y divide-border/80">
            <li>
              <Link
                to="/"
                onClick={onClose}
                className="flex items-center gap-3.5 py-3 text-[15px] text-espresso hover:text-gold-dark transition-colors"
              >
                <Home className="w-4 h-4 text-gold-dark shrink-0" aria-hidden="true" />
                <span>Home</span>
              </Link>
            </li>

            {/* Jewellery */}
            <li>
              {jewelleryItems.length > 0 ? (
                <>
                  <div className="flex items-center justify-between">
                    <Link
                      to="/jewellery"
                      onClick={onClose}
                      className="flex-1 flex items-center gap-3.5 py-3 text-[15px] text-espresso hover:text-gold-dark transition-colors"
                    >
                      <Gem className="w-4 h-4 text-gold-dark shrink-0" aria-hidden="true" />
                      <span>Jewellery</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => toggleGroup('jewellery')}
                      aria-label="Toggle Jewellery categories"
                      aria-expanded={expandedGroup === 'jewellery'}
                      className="p-2 text-muted hover:text-gold-dark transition-colors"
                    >
                      <ChevronRight
                        className={`w-4 h-4 transition-transform duration-200 ${
                          expandedGroup === 'jewellery' ? 'rotate-90 text-gold-dark' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                  {expandedGroup === 'jewellery' && (
                    <ul className="pl-8 pb-2.5 space-y-1">
                      {jewelleryItems.map((sub) => (
                        <li key={sub.to}>
                          <Link
                            to={sub.to}
                            onClick={onClose}
                            className="block py-1.5 text-sm text-muted hover:text-primary transition-colors"
                          >
                            {sub.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              ) : (
                <Link
                  to="/jewellery"
                  onClick={onClose}
                  className="flex items-center gap-3.5 py-3 text-[15px] text-espresso hover:text-gold-dark transition-colors"
                >
                  <Gem className="w-4 h-4 text-gold-dark shrink-0" aria-hidden="true" />
                  <span>Jewellery</span>
                </Link>
              )}
            </li>

            <li>
              <Link
                to="/collections"
                onClick={onClose}
                className="flex items-center gap-3.5 py-3 text-[15px] text-espresso hover:text-gold-dark transition-colors"
              >
                <LayoutGrid className="w-4 h-4 text-gold-dark shrink-0" aria-hidden="true" />
                <span>Collections</span>
              </Link>
            </li>

            <li>
              <Link
                to="/new-arrivals"
                onClick={onClose}
                className="flex items-center gap-3.5 py-3 text-[15px] text-espresso hover:text-gold-dark transition-colors"
              >
                <Tag className="w-4 h-4 text-gold-dark shrink-0" aria-hidden="true" />
                <span>New Arrivals</span>
              </Link>
            </li>

            <li>
              <Link
                to="/best-sellers"
                onClick={onClose}
                className="flex items-center gap-3.5 py-3 text-[15px] text-espresso hover:text-gold-dark transition-colors"
              >
                <Star className="w-4 h-4 text-gold-dark shrink-0" aria-hidden="true" />
                <span>Best Sellers</span>
              </Link>
            </li>

            <li>
              <Link
                to="/track-order"
                onClick={onClose}
                className="flex items-center gap-3.5 py-3 text-[15px] text-espresso hover:text-gold-dark transition-colors"
              >
                <PackageSearch className="w-4 h-4 text-gold-dark shrink-0" aria-hidden="true" />
                <span>Track Order</span>
              </Link>
            </li>

            <li>
              <Link
                to="/contact"
                onClick={onClose}
                className="flex items-center gap-3.5 py-3 text-[15px] text-espresso hover:text-gold-dark transition-colors"
              >
                <Phone className="w-4 h-4 text-gold-dark shrink-0" aria-hidden="true" />
                <span>Contact Us</span>
              </Link>
            </li>

            <li>
              <Link
                to="/policies/returns"
                onClick={onClose}
                className="flex items-center gap-3.5 py-3 text-[15px] text-espresso hover:text-gold-dark transition-colors"
              >
                <RotateCcw className="w-4 h-4 text-gold-dark shrink-0" aria-hidden="true" />
                <span>Delivery &amp; Return Policy</span>
              </Link>
            </li>
          </ul>
        </nav>

        {/* Bottom Contact Details */}
        <div className="relative z-10 px-6 py-5 border-t border-border/80 space-y-3 text-sm text-espresso/90">
          <a
            href={BRAND_CONTACT.instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 hover:text-gold-dark transition-colors"
          >
            <Instagram className="w-4 h-4 text-gold-dark shrink-0" aria-hidden="true" />
            <span>{BRAND_CONTACT.instagramHandle}</span>
          </a>
          <a
            href={`mailto:${BRAND_CONTACT.email}`}
            className="flex items-center gap-3 hover:text-gold-dark transition-colors"
          >
            <Mail className="w-4 h-4 text-gold-dark shrink-0" aria-hidden="true" />
            <span>{BRAND_CONTACT.email}</span>
          </a>
          <a
            href={BRAND_CONTACT.websiteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 hover:text-gold-dark transition-colors"
          >
            <Globe className="w-4 h-4 text-gold-dark shrink-0" aria-hidden="true" />
            <span>{BRAND_CONTACT.websiteDisplay}</span>
          </a>
        </div>
      </aside>
    </div>
  );
}
