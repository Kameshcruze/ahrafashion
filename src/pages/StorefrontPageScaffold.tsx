import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ChevronRight, ShoppingBag, Heart, Trash2, ArrowRight, PackageSearch } from 'lucide-react';
import { TrustStrip } from '../components/layout/TrustStrip';
import { StorageImage } from '../components/ui/StorageImage';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';
import { formatINR, getEffectivePrice } from '../utils/cart';

interface StorefrontPageScaffoldProps {
  title: string;
  breadcrumbLabel: string;
  description: string;
  showTrustStrip?: boolean;
  mode?: 'catalog' | 'cart' | 'wishlist' | 'track-order' | 'checkout' | 'policy' | 'contact' | 'product';
}

export function StorefrontPageScaffold({
  title,
  breadcrumbLabel,
  description,
  showTrustStrip = false,
  mode = 'catalog',
}: StorefrontPageScaffoldProps) {
  const { subcategory, slug, orderId } = useParams();
  const [searchParams] = useSearchParams();
  const searchQuery = searchParams.get('q');
  const { cartItems, wishlistItems, cartSubtotal, updateQuantity, removeFromCart, toggleWishlist } =
    useStore();
  const { showToast } = useToast();

  const resolvedTitle = subcategory
    ? `${title} — ${subcategory.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}`
    : slug
      ? slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
      : orderId
        ? `${title} (#${orderId})`
        : searchQuery
          ? `Search Results for “${searchQuery}”`
          : title;

  return (
    <div className="bg-cream min-h-[65vh]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-muted mb-5">
          <Link to="/" className="hover:text-gold-dark transition-colors">
            Home
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-gold/70" aria-hidden="true" />
          <span className="text-espresso font-bold">{breadcrumbLabel}</span>
          {subcategory && (
            <>
              <ChevronRight className="w-3.5 h-3.5 text-gold/70" aria-hidden="true" />
              <span className="text-espresso capitalize">{subcategory.replace(/-/g, ' ')}</span>
            </>
          )}
        </nav>

        {/* Page Heading */}
        <div className="pb-6 border-b border-border flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-serif text-[32px] sm:text-[40px] font-medium text-espresso leading-tight">
              {resolvedTitle}
            </h1>
            <p className="mt-2 text-sm text-muted max-w-2xl leading-relaxed">{description}</p>
          </div>
          <Link
            to="/"
            className="text-xs font-bold text-gold-dark hover:text-primary transition-colors whitespace-nowrap"
          >
            &larr; Back to Home
          </Link>
        </div>

        {/* Cart View (Live localStorage Persistence) */}
        {mode === 'cart' && (
          <div className="mt-8">
            {cartItems.length === 0 ? (
              <div className="bg-card border border-border rounded-[6px] p-12 text-center shadow-[var(--shadow-card)]">
                <ShoppingBag className="w-10 h-10 text-gold mx-auto mb-3" strokeWidth={1.4} aria-hidden="true" />
                <h2 className="font-serif text-2xl font-medium text-espresso">Your Cart is Empty</h2>
                <p className="mt-2 text-sm text-muted max-w-md mx-auto">
                  Explore our curated women&apos;s dresses and timeless jewellery collections to add pieces to your bag.
                </p>
                <div className="mt-6 flex flex-wrap justify-center gap-3">
                  <Link
                    to="/dresses"
                    className="px-6 py-2.5 bg-primary text-cream text-sm font-bold rounded-[4px] hover:bg-chocolate transition-colors"
                  >
                    Shop Dresses
                  </Link>
                  <Link
                    to="/jewellery"
                    className="px-6 py-2.5 border border-gold text-espresso text-sm font-bold rounded-[4px] hover:bg-beige transition-colors"
                  >
                    Shop Jewellery
                  </Link>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                <div className="lg:col-span-8 space-y-4">
                  {cartItems.map((item) => (
                    <div
                      key={`${item.productId}-${item.size ?? 'default'}`}
                      className="bg-card border border-border rounded-[6px] p-4 flex items-center gap-4 shadow-[var(--shadow-card)]"
                    >
                      <div className="w-20 h-24 rounded-[4px] overflow-hidden shrink-0">
                        <StorageImage storagePath={item.imagePath} alt={item.name} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <Link
                          to={`/product/${item.slug}`}
                          className="font-serif text-lg font-medium text-espresso hover:text-gold-dark transition-colors block truncate"
                        >
                          {item.name}
                        </Link>
                        {item.size && <p className="text-xs text-muted mt-0.5">Size: {item.size}</p>}
                        <p className="text-sm font-bold text-primary mt-1.5 tabular-nums">
                          {formatINR(getEffectivePrice(item.price, item.salePrice))}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="inline-flex items-center border border-border rounded-[4px] bg-cream">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.productId, item.size, item.quantity - 1)}
                            aria-label={`Decrease quantity of ${item.name}`}
                            className="w-8 h-8 text-sm font-bold text-espresso hover:text-gold-dark"
                          >
                            −
                          </button>
                          <span className="w-8 text-center text-sm font-bold tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.productId, item.size, item.quantity + 1)}
                            aria-label={`Increase quantity of ${item.name}`}
                            className="w-8 h-8 text-sm font-bold text-espresso hover:text-gold-dark"
                          >
                            +
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            removeFromCart(item.productId, item.size);
                            showToast({ type: 'info', title: 'Removed from cart', description: item.name });
                          }}
                          aria-label={`Remove ${item.name} from cart`}
                          className="p-2 text-muted hover:text-error transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="lg:col-span-4">
                  <div className="bg-card border border-border rounded-[6px] p-6 shadow-[var(--shadow-card)] space-y-4">
                    <h2 className="font-serif text-2xl font-medium text-espresso">Order Summary</h2>
                    <div className="space-y-2.5 text-sm border-b border-border pb-4">
                      <div className="flex justify-between">
                        <span className="text-muted">Subtotal</span>
                        <span className="font-bold tabular-nums">{formatINR(cartSubtotal)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted">Shipping</span>
                        <span className="text-xs text-muted">Calculated at checkout</span>
                      </div>
                    </div>
                    <div className="flex justify-between text-base font-bold">
                      <span>Total</span>
                      <span className="tabular-nums">{formatINR(cartSubtotal)}</span>
                    </div>
                    <Link
                      to="/checkout"
                      className="w-full inline-flex items-center justify-center gap-2 py-3 bg-primary text-cream text-sm font-bold rounded-[4px] hover:bg-chocolate transition-colors"
                    >
                      <span>Proceed to Checkout (UPI Only)</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Wishlist View (Live localStorage Persistence) */}
        {mode === 'wishlist' && (
          <div className="mt-8">
            {wishlistItems.length === 0 ? (
              <div className="bg-card border border-border rounded-[6px] p-12 text-center shadow-[var(--shadow-card)]">
                <Heart className="w-10 h-10 text-gold mx-auto mb-3" strokeWidth={1.4} aria-hidden="true" />
                <h2 className="font-serif text-2xl font-medium text-espresso">
                  Your Wishlist is Empty
                </h2>
                <p className="mt-2 text-sm text-muted max-w-md mx-auto">
                  Tap the heart icon on any dress or jewellery piece to save it here for later.
                </p>
                <div className="mt-6">
                  <Link
                    to="/collections"
                    className="inline-flex items-center gap-2 px-6 py-2.5 bg-primary text-cream text-sm font-bold rounded-[4px] hover:bg-chocolate transition-colors"
                  >
                    <span>Explore Collections</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
                {wishlistItems.map((item) => (
                  <div
                    key={item.productId}
                    className="bg-card border border-border rounded-[6px] overflow-hidden shadow-[var(--shadow-card)] flex flex-col"
                  >
                    <Link to={`/product/${item.slug}`} className="aspect-[4/5] block overflow-hidden">
                      <StorageImage storagePath={item.imagePath} alt={item.name} />
                    </Link>
                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                      <div>
                        <Link
                          to={`/product/${item.slug}`}
                          className="font-serif text-lg font-medium text-espresso hover:text-gold-dark line-clamp-1"
                        >
                          {item.name}
                        </Link>
                        <p className="text-sm font-bold text-primary mt-1 tabular-nums">
                          {formatINR(getEffectivePrice(item.price, item.salePrice))}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          toggleWishlist(item);
                          showToast({ type: 'info', title: 'Removed from wishlist', description: item.name });
                        }}
                        className="w-full py-2 border border-border text-xs font-bold text-muted hover:text-error hover:border-error/40 rounded-[4px] transition-colors"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Default Route Shell */}
        {mode !== 'cart' && mode !== 'wishlist' && (
          <div className="mt-8 bg-card border border-border rounded-[6px] p-8 sm:p-12 text-center shadow-[var(--shadow-card)]">
            {mode === 'track-order' && (
              <PackageSearch className="w-9 h-9 text-gold mx-auto mb-3" strokeWidth={1.5} aria-hidden="true" />
            )}
            <h2 className="font-serif text-2xl sm:text-[28px] font-medium text-espresso">
              {resolvedTitle}
            </h2>
            <p className="mt-2.5 text-sm text-muted max-w-xl mx-auto leading-relaxed">
              This route is configured inside the AHRA storefront architecture and styled with the
              official design system, ready for Supabase data wiring in the next step.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                to="/"
                className="px-6 py-2.5 bg-primary text-cream text-sm font-bold rounded-[4px] hover:bg-chocolate transition-colors"
              >
                Return to Home
              </Link>
              <Link
                to="/contact"
                className="px-6 py-2.5 border border-gold text-espresso text-sm font-bold rounded-[4px] hover:bg-beige transition-colors"
              >
                Contact Support
              </Link>
            </div>
          </div>
        )}
      </div>

      {showTrustStrip && <TrustStrip className="mt-8" />}
    </div>
  );
}
