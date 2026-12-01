import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, X, ArrowRight, Loader2 } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import { SEARCH_QUICK_SUGGESTIONS } from '../../utils/navigation';
import { formatINR, getEffectivePrice } from '../../utils/cart';
import { StorageImage } from '../ui/StorageImage';
import { SkeletonBox } from '../ui/Skeleton';

interface SearchOverlayProps {
  isOpen: boolean;
  onClose: () => void;
}

interface LiveProductHit {
  id: string;
  slug: string;
  name: string;
  category: string;
  price: number;
  sale_price: number | null;
  image_paths: string[] | null;
}

export function SearchOverlay({ isOpen, onClose }: SearchOverlayProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<LiveProductHit[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!isOpen) return;

    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 60);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';

    return () => {
      clearTimeout(timer);
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const trimmed = query.trim();

    const client = supabase;
    if (!trimmed || !isSupabaseConfigured || !client) {
      setResults([]);
      setIsSearching(false);
      return;
    }

    let cancelled = false;
    setIsSearching(true);

    const debounce = setTimeout(async () => {
      try {
        const { data, error } = await client
          .from('products')
          .select('id, slug, name, category, price, sale_price, image_paths')
          .eq('status', 'active')
          .or(`name.ilike.%${trimmed}%,subcategory.ilike.%${trimmed}%,sku.ilike.%${trimmed}%`)
          .limit(6);

        if (!cancelled) {
          if (!error && Array.isArray(data)) {
            setResults(data as LiveProductHit[]);
          } else {
            setResults([]);
          }
          setIsSearching(false);
        }
      } catch {
        if (!cancelled) {
          setResults([]);
          setIsSearching(false);
        }
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(debounce);
    };
  }, [query, isOpen]);

  if (!isOpen) return null;

  const trimmedQuery = query.trim();
  const filteredSuggestions = trimmedQuery
    ? SEARCH_QUICK_SUGGESTIONS.filter(
        (item) =>
          item.label.toLowerCase().includes(trimmedQuery.toLowerCase()) ||
          item.category.toLowerCase().includes(trimmedQuery.toLowerCase()),
      )
    : SEARCH_QUICK_SUGGESTIONS;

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
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-espresso/45 backdrop-blur-[2px]"
        aria-hidden="true"
      />

      {/* Search Sheet */}
      <div className="relative z-10 bg-card border-b border-border shadow-[var(--shadow-dropdown)]">
        <div className="max-w-[960px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <form onSubmit={handleSubmit} className="relative flex items-center gap-3">
            <label htmlFor="ahra-live-search" className="sr-only">
              Search dresses, jewellery, or SKU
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
                placeholder="Search Anarkalis, Sarees, Kundan Necklaces, Jhumkas…"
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

          {/* Live Results & Curated Suggestions */}
          <div className="mt-6 pt-5 border-t border-border/80">
            {isSearching ? (
              <div className="space-y-3" aria-label="Searching catalog">
                <div className="flex items-center gap-2 text-xs text-muted">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-gold" />
                  <span>Searching collection…</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="flex items-center gap-3 p-2 border border-border/60 rounded-[6px]">
                      <SkeletonBox className="w-12 h-14 shrink-0" />
                      <div className="flex-1 space-y-1.5">
                        <SkeletonBox className="h-3.5 w-3/4" />
                        <SkeletonBox className="h-3 w-1/3" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : results.length > 0 ? (
              <div>
                <div className="flex items-center justify-between mb-3">
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-muted">
                    Matching Pieces
                  </p>
                  <button
                    type="button"
                    onClick={() => handleNavigate(`/collections?q=${encodeURIComponent(trimmedQuery)}`)}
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
                          storagePath={item.image_paths?.[0]}
                          alt={item.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-espresso truncate">{item.name}</p>
                        <p className="text-xs text-muted capitalize mt-0.5">{item.category}</p>
                        <p className="text-xs font-bold text-primary mt-1 tabular-nums">
                          {formatINR(getEffectivePrice(item.price, item.sale_price))}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div>
                <div className="flex items-center justify-between mb-3">
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-muted">
                    {trimmedQuery ? `Explore "${trimmedQuery}"` : 'Popular Categories'}
                  </p>
                  {trimmedQuery && (
                    <button
                      type="button"
                      onClick={() => handleNavigate(`/collections?q=${encodeURIComponent(trimmedQuery)}`)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-gold-dark hover:text-primary transition-colors"
                    >
                      <span>Search full catalogue</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {filteredSuggestions.length > 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {filteredSuggestions.map((suggestion) => (
                      <button
                        key={suggestion.to}
                        type="button"
                        onClick={() => handleNavigate(suggestion.to)}
                        className="group flex items-center justify-between px-3.5 py-2.5 text-left bg-cream/60 hover:bg-beige border border-border rounded-[4px] transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-espresso group-hover:text-primary truncate">
                            {suggestion.label}
                          </p>
                          <p className="text-[11px] text-muted">{suggestion.category}</p>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-gold shrink-0 transition-transform group-hover:translate-x-0.5" />
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted py-2">
                    Press Enter to search across Dresses and Jewellery for{' '}
                    <span className="font-bold text-espresso">“{trimmedQuery}”</span>.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
