import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Search, User, Heart, ShoppingBag, Menu, ChevronDown } from 'lucide-react';
import { BrandLogo } from '../ui/BrandLogo';
import { PRIMARY_NAV_ITEMS } from '../../utils/navigation';
import { useStore } from '../../context/StoreContext';
import { useSecretAdminShortcut } from '../../hooks/useSecretAdminShortcut';
import { fetchCategories } from '../../lib/storefrontApi';
import { buildJewelleryDropdownItems } from '../../utils/catalogFilter';
import type { StorefrontCategory } from '../../data/seedCatalog';
import { SearchOverlay } from './SearchOverlay';
import { MobileMenuDrawer } from './MobileMenuDrawer';

export function Header() {
  const { pathname } = useLocation();
  const { cartCount, wishlistCount } = useStore();
  const handleLogoTap = useSecretAdminShortcut();
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [categories, setCategories] = useState<StorefrontCategory[]>([]);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    let active = true;
    fetchCategories()
      .then((loaded) => {
        if (active) setCategories(loaded);
      })
      .catch(() => {
        if (active) setCategories([]);
      });
    return () => {
      active = false;
    };
  }, []);

  const jewelleryDropdownItems = useMemo(
    () => buildJewelleryDropdownItems(categories),
    [categories],
  );

  const navItems = useMemo(
    () =>
      PRIMARY_NAV_ITEMS.map((item) =>
        item.to === '/jewellery'
          ? {
              ...item,
              children: jewelleryDropdownItems,
            }
          : item,
      ),
    [jewelleryDropdownItems],
  );

  // Close dropdowns when route changes
  useEffect(() => {
    setOpenDropdown(null);
  }, [pathname]);

  // Close dropdown on click outside or Escape
  useEffect(() => {
    if (!openDropdown) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(event.target as Node)) {
        setOpenDropdown(null);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenDropdown(null);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openDropdown]);

  const isNavItemActive = (to: string) => {
    if (to === '/') return pathname === '/';
    if (to === '/jewellery') {
      return (
        pathname === '/jewellery' ||
        pathname.startsWith('/jewellery/') ||
        pathname.startsWith('/category/')
      );
    }
    return pathname === to || pathname.startsWith(`${to}/`);
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-border shadow-[0_1px_12px_rgba(0,0,0,0.08)]">
        <div className="relative max-w-[1280px] mx-auto px-3 sm:px-6 lg:px-8 h-16 lg:h-[78px] flex items-center justify-between gap-4">
          {/* Mobile: Hamburger */}
          <div className="flex items-center lg:hidden">
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={isMobileMenuOpen}
              className="w-11 h-11 -ml-1.5 inline-flex items-center justify-center text-espresso hover:text-gold-dark transition-colors rounded-[4px]"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>

          {/* Brand Logo */}
          <Link
            to="/"
            onClick={handleLogoTap}
            aria-label="AHRA FASHION | JEWELS — Home"
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 lg:static lg:translate-x-0 lg:translate-y-0 shrink-0 py-1 focus-visible:outline-gold select-none touch-manipulation"
          >
            <span className="hidden lg:inline-flex">
              <BrandLogo variant="header" />
            </span>
            <span className="inline-flex lg:hidden">
              <BrandLogo variant="mobile" />
            </span>
          </Link>

          {/* Desktop Navigation */}
          <nav
            ref={navRef}
            aria-label="Primary Navigation"
            className="hidden lg:flex items-center gap-7 xl:gap-8"
          >
            {navItems.map((item) => {
              const active = isNavItemActive(item.to);
              const hasChildren = Boolean(item.children?.length);
              const isExpanded = openDropdown === item.label;

              if (!hasChildren) {
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`relative py-2 text-[14px] tracking-[0.02em] transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'text-primary font-bold'
                        : 'text-muted hover:text-primary font-normal'
                    }`}
                  >
                    {item.label}
                    <span
                      aria-hidden="true"
                      className={`absolute left-0 right-0 -bottom-0.5 h-[2px] bg-gold transition-transform duration-200 origin-left ${
                        active ? 'scale-x-100' : 'scale-x-0'
                      }`}
                    />
                  </Link>
                );
              }

              return (
                <div
                  key={item.to}
                  className="relative"
                  onMouseEnter={() => setOpenDropdown(item.label)}
                  onMouseLeave={() => setOpenDropdown(null)}
                >
                  <div className="flex items-center gap-1">
                    <Link
                      to={item.to}
                      className={`relative py-2 text-[14px] tracking-[0.02em] transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'text-primary font-bold'
                          : 'text-muted hover:text-primary font-normal'
                      }`}
                    >
                      {item.label}
                      <span
                        aria-hidden="true"
                        className={`absolute left-0 right-0 -bottom-0.5 h-[2px] bg-gold transition-transform duration-200 origin-left ${
                          active ? 'scale-x-100' : 'scale-x-0'
                        }`}
                      />
                    </Link>
                    <button
                      type="button"
                      onClick={() => setOpenDropdown(isExpanded ? null : item.label)}
                      aria-label={`Toggle ${item.label} menu`}
                      aria-expanded={isExpanded}
                      className="p-1 text-muted hover:text-primary transition-colors rounded-[4px]"
                    >
                      <ChevronDown
                        className={`w-3.5 h-3.5 transition-transform duration-150 ${
                          isExpanded ? 'rotate-180 text-primary' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  </div>

                  {/* Dropdown Panel */}
                  {isExpanded && item.children && (
                    <div className="absolute left-0 top-full pt-2 w-64 z-50">
                      <div className="bg-card border border-border rounded-[6px] shadow-[var(--shadow-dropdown)] py-2">
                        {item.children.map((sub) => {
                          const subActive = pathname === sub.to;
                          return (
                            <Link
                              key={sub.to}
                              to={sub.to}
                              onClick={() => setOpenDropdown(null)}
                              className={`block px-4 py-2.5 transition-colors ${
                                subActive
                                  ? 'bg-beige text-primary'
                                  : 'hover:bg-beige text-espresso'
                              }`}
                            >
                              <span className="block text-sm font-bold leading-snug">
                                {sub.label}
                              </span>
                              {sub.description && (
                                <span className="block text-[11px] text-muted mt-0.5">
                                  {sub.description}
                                </span>
                              )}
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          {/* Action Icons: Search, Account (Track Order), Wishlist, Cart */}
          <div className="flex items-center gap-0.5 sm:gap-1.5 lg:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsSearchOpen(true)}
              aria-label="Open live search"
              className="w-10 h-10 sm:w-11 sm:h-11 inline-flex items-center justify-center text-espresso hover:text-gold-dark transition-colors rounded-[4px]"
            >
              <Search className="w-[19px] h-[19px]" strokeWidth={1.7} />
            </button>

            <Link
              to="/track-order"
              aria-label="Track Order"
              title="Track Order"
              className="hidden sm:inline-flex w-10 h-10 sm:w-11 sm:h-11 items-center justify-center text-espresso hover:text-gold-dark transition-colors rounded-[4px]"
            >
              <User className="w-[19px] h-[19px]" strokeWidth={1.7} />
            </Link>

            {wishlistCount > 0 && (
              <Link
                to="/wishlist"
                aria-label={`Wishlist (${wishlistCount} items)`}
                className="relative w-10 h-10 sm:w-11 sm:h-11 inline-flex items-center justify-center text-primary hover:text-gold transition-colors rounded-[4px]"
              >
                <Heart className="w-[19px] h-[19px]" strokeWidth={1.7} />
                <span
                  data-testid="wishlist-count"
                  className="absolute top-1.5 right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-gold text-white text-[10px] font-bold inline-flex items-center justify-center leading-none tabular-nums"
                >
                  {wishlistCount}
                </span>
              </Link>
            )}

            {cartCount > 0 && (
              <Link
                to="/cart"
                aria-label={`Shopping Cart (${cartCount} items)`}
                className="relative w-10 h-10 sm:w-11 sm:h-11 inline-flex items-center justify-center text-primary hover:text-gold transition-colors rounded-[4px]"
              >
                <ShoppingBag className="w-[19px] h-[19px]" strokeWidth={1.7} />
                <span
                  data-testid="cart-count"
                  className="absolute top-1.5 right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-gold text-white text-[10px] font-bold inline-flex items-center justify-center leading-none tabular-nums"
                >
                  {cartCount}
                </span>
              </Link>
            )}
          </div>
        </div>
      </header>

      <SearchOverlay isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} />
      <MobileMenuDrawer
        isOpen={isMobileMenuOpen}
        onClose={() => setIsMobileMenuOpen(false)}
        jewelleryItems={jewelleryDropdownItems}
      />
    </>
  );
}
