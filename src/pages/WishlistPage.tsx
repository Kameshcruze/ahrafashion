import { Link } from 'react-router-dom';
import { ChevronRight, Heart, ShoppingCart, Trash2, ArrowRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';
import { formatINR, getEffectivePrice } from '../utils/cart';
import { StorageImage } from '../components/ui/StorageImage';

export function WishlistPage() {
  const { wishlistItems, addToCart, toggleWishlist } = useStore();
  const { showToast } = useToast();

  return (
    <div className="bg-cream min-h-[70vh]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-10">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-muted mb-5">
          <Link to="/" className="hover:text-gold-dark transition-colors">
            Home
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-gold/70" aria-hidden="true" />
          <span className="text-espresso font-bold">Wishlist</span>
        </nav>

        <h1 className="font-serif text-[32px] sm:text-[38px] font-medium text-espresso leading-tight">
          Your Wishlist{' '}
          <span className="font-sans text-base font-normal text-muted tabular-nums">
            ({wishlistItems.length} {wishlistItems.length === 1 ? 'item' : 'items'})
          </span>
        </h1>

        {wishlistItems.length === 0 ? (
          <div className="mt-8 bg-card border border-border rounded-[6px] p-12 text-center shadow-[var(--shadow-card)]">
            <Heart className="w-11 h-11 text-gold mx-auto mb-3" strokeWidth={1.4} aria-hidden="true" />
            <h2 className="font-serif text-2xl font-medium text-espresso">Your Wishlist is Empty</h2>
            <p className="mt-2 text-sm text-muted max-w-md mx-auto">
              Tap the heart icon on any dress or jewellery piece to save your favourites here.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                to="/dresses"
                className="inline-flex items-center gap-2 px-6 py-2.5 bg-primary text-cream text-sm font-bold rounded-[4px] hover:bg-chocolate transition-colors"
              >
                <span>Explore Dresses</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                to="/jewellery"
                className="inline-flex items-center gap-2 px-6 py-2.5 border border-gold text-espresso text-sm font-bold rounded-[4px] hover:bg-beige transition-colors"
              >
                <span>Explore Jewellery</span>
              </Link>
            </div>
          </div>
        ) : (
          <div className="mt-7 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
            {wishlistItems.map((item) => {
              const displayPrice = getEffectivePrice(item.price, item.salePrice);
              return (
                <article
                  key={item.productId}
                  className="bg-card border border-border rounded-[6px] overflow-hidden shadow-[var(--shadow-card)] flex flex-col"
                >
                  <Link
                    to={`/product/${item.slug}`}
                    className="aspect-[4/5] block overflow-hidden bg-beige/50"
                  >
                    <StorageImage
                      storagePath={item.imagePath}
                      alt={item.name}
                      fallbackLabel={item.name}
                      loading="lazy"
                    />
                  </Link>
                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <p className="text-[11px] uppercase tracking-wide text-muted capitalize">
                        {item.category}
                      </p>
                      <Link
                        to={`/product/${item.slug}`}
                        className="mt-0.5 block font-sans text-sm font-bold text-espresso hover:text-gold-dark line-clamp-2"
                      >
                        {item.name}
                      </Link>
                      <div className="mt-1.5 flex items-baseline gap-2 tabular-nums">
                        <span className="text-sm font-bold text-primary">
                          {formatINR(displayPrice)}
                        </span>
                        {item.salePrice !== null && item.salePrice < item.price && (
                          <span className="text-xs text-muted line-through">
                            {formatINR(item.price)}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          addToCart({
                            productId: item.productId,
                            slug: item.slug,
                            name: item.name,
                            category: item.category,
                            price: item.price,
                            salePrice: item.salePrice,
                            size: item.category === 'dresses' ? 'M' : 'Free Size',
                            quantity: 1,
                            imagePath: item.imagePath,
                          });
                          showToast({
                            type: 'success',
                            title: 'Moved to Cart',
                            description: item.name,
                          });
                        }}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 bg-primary text-cream text-xs font-bold rounded-[4px] hover:bg-chocolate transition-colors"
                      >
                        <ShoppingCart className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Add to Cart</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          toggleWishlist(item);
                          showToast({
                            type: 'info',
                            title: 'Removed from Wishlist',
                            description: item.name,
                          });
                        }}
                        aria-label={`Remove ${item.name} from wishlist`}
                        className="w-9 h-9 inline-flex items-center justify-center border border-border rounded-[4px] text-muted hover:text-error hover:border-error/40 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
