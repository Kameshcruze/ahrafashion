import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, X, ArrowRight, Loader2 } from 'lucide-react';
import { fetchProducts } from '../../lib/storefrontApi';
import { formatINR } from '../../utils/cart';
import {
  filterAndSortProducts,
  getDisplayPrice,
  type StorefrontProduct,
} from '../../utils/catalogFilter';
import { StorageImage } from '../ui/StorageImage';
import { SkeletonBox } from '../ui/Skeleton';

interface SearchOverlayProps {
  isOpen: boolean;
  onClose: () => void;
}

export function SearchOverlay({ isOpen, onClose }: SearchOverlayProps) {
  const [query, setQuery] = useState('');
  const [catalog, setCatalog] = useState<StorefrontProduct[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!isOpen) return;

    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 60);

    let active = true;
    if (catalog.length === 0) {
      setIsSearching(true);
    }
    fetchProducts()
      .then((items) => {
        if (!active) return;
        setCatalog(items);
        setIsSearching(false);
      })
      .catch(() => {
        if (active) setIsSearching(false);
      });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };

    document.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';

    return () => {
      active = false;
      clearTimeout(timer);
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const trimmedQuery = query.trim();
  const defaultProducts = catalog.filter((p) => p.isActive).slice(0, 6);
  const results = trimmedQuery
    ? filterAndSortProducts(catalog, { searchQuery: trimmedQuery }).slice(0, 6)
    : [];

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!trimmedQuery) return;
    onClose();
    navigate(`/collections?q=${encodeURIComponent(trimmedQuery)}`);
  };

  const handleNavigate = (to: string) => {
    onClose();
    navigate(to);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search AHRA Fashion and Jewels"
      className="fixed inset-0 z-50 flex flex-col"
    >
      <div
        onClick={onClose}
        className="fixed inset-0 bg-black/45 backdrop-blur-[2px]"
        aria-hidden="true"
      />

      <div className="relative z-10 bg-card border-b border-border shadow-[var(--shadow-dropdown)]">
        <div className="max-w-[960px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <form onSubmit={handleSubmit} className="relative flex items-center gap-3">
            <label htmlFor="ahra-live-search" className="sr-only">
              Search jewellery, collections, or SKU
            </label>
            <div className="relative flex-1">
              <Search
                className="w-5 h-5 text-gold absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                ref={inputRef}
                id="ahra-live-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search Necklaces, Temple Jhumkas, Bangles, Bridal Sets…"
                className="w-full h-12 pl-12 pr-10 bg-cream/70 border border-border rounded-[4px] text-sm text-espresso placeholder:text-muted focus:border-gold focus:bg-card transition-colors"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search query"
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-muted hover:text-espresso transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <button
              type="submit"
              className="h-12 px-5 bg-primary text-cream text-sm font-bold rounded-[4px] hover:bg-chocolate transition-colors whitespace-nowrap shrink-0"
            >
              Search
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close search overlay"
              className="h-12 w-12 inline-flex items-center justify-center rounded-[4px] border border-border text-espresso hover:border-gold hover:text-gold-dark transition-colors shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-border/80">
            {isSearching ? (
              <div className="space-y-3" aria-label="Searching catalog">
                <div className="flex items-center gap-2 text-xs text-muted">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-gold" />
                  <span>Loading collection…</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {[0, 1, 2].map((i) => (
                    <div
                      key={i}
                      className="flex items-center gap-3 p-2 border border-border/60 rounded-[6px]"
                    >
                      <SkeletonBox className="w-12 h-14 shrink-0" />
                      <div className="flex-1 space-y-1.5">
                        <SkeletonBox className="h-3.5 w-3/4" />
                        <SkeletonBox className="h-3 w-1/3" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : trimmedQuery && results.length > 0 ? (
              <div>
                <div className="flex items-center justify-between mb-3">
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-muted">
                    Matching Pieces ({results.length})
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      handleNavigate(`/collections?q=${encodeURIComponent(trimmedQuery)}`)
                    }
                    className="inline-flex items-center gap-1 text-xs font-bold text-gold-dark hover:text-primary transition-colors"
                  >
                    <span>View all results</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {results.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavigate(`/product/${item.slug}`)}
                      className="flex items-center gap-3 p-2.5 text-left bg-cream/60 hover:bg-beige/70 border border-border/80 rounded-[6px] transition-colors"
                    >
                      <div className="w-12 h-14 rounded-[4px] overflow-hidden shrink-0">
                        <StorageImage
                          storagePath={item.images[0]?.storagePath}
                          alt={item.name}
                          fallbackLabel={item.subcategoryName}
                          loading="lazy"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-espresso truncate">{item.name}</p>
                        <p className="text-xs text-muted mt-0.5">{item.subcategoryName}</p>
                        <p className="text-xs font-bold text-price mt-1 tabular-nums">
                          {formatINR(getDisplayPrice(item))}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ) : trimmedQuery ? (
              <div className="py-3 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-muted">
                  No direct matches for <span className="font-bold text-espresso">“{trimmedQuery}”</span>.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    handleNavigate(`/collections?q=${encodeURIComponent(trimmedQuery)}`)
                  }
                  className="inline-flex items-center gap-1 text-xs font-bold text-gold-dark hover:text-primary"
                >
                  <span>Search full catalogue</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-muted mb-3">
                  Products
                </p>
                {defaultProducts.length > 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {defaultProducts.map((product) => (
                      <button
                        key={product.id}
                        type="button"
                        onClick={() => handleNavigate(`/product/${product.slug}`)}
                        className="group flex items-center justify-between px-3.5 py-2.5 text-left bg-cream/60 hover:bg-beige border border-border rounded-[4px] transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-espresso group-hover:text-primary truncate">
                            {product.name}
                          </p>
                          <p className="text-[11px] text-muted truncate">{product.categoryName}</p>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-gold shrink-0 transition-transform group-hover:translate-x-0.5" />
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted">No products available yet.</p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
