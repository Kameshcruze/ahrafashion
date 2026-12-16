import type { MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import { Heart, ShoppingCart } from 'lucide-react';
import { StorageImage } from '../ui/StorageImage';
import { useStore } from '../../context/StoreContext';
import { useToast } from '../../context/ToastContext';
import { formatINR } from '../../utils/cart';
import { getDisplayPrice, type StorefrontProduct } from '../../utils/catalogFilter';

interface ProductCardProps {
  product: StorefrontProduct;
  showAddToCart?: boolean;
}

export function ProductCard({ product, showAddToCart = true }: ProductCardProps) {
  const { addToCart, toggleWishlist, isInWishlist } = useStore();
  const { showToast } = useToast();

  const wishlisted = isInWishlist(product.id);
  const mainImage = product.images[0]?.storagePath ?? '';
  const displayPrice = getDisplayPrice(product);
  const hasDiscount = product.salePrice !== null && product.salePrice < product.price;
  const isOutOfStock = product.stock <= 0;
  const isLowStock = !isOutOfStock && product.stock <= product.lowStockAlert;
  const defaultSize = product.sizes.includes('M')
    ? 'M'
    : (product.sizes[0] ?? null);

  const handleToggleWishlist = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    const added = toggleWishlist({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      category: product.categorySlug,
      price: product.price,
      salePrice: product.salePrice,
      imagePath: mainImage,
    });
    showToast({
      type: added ? 'success' : 'info',
      title: added ? 'Saved to Wishlist' : 'Removed from Wishlist',
      description: product.name,
    });
  };

  const handleQuickAdd = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (isOutOfStock) return;

    addToCart({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      category: product.categorySlug,
      categoryId: product.categoryId,
      subcategoryId: product.subcategoryId,
      price: product.price,
      salePrice: product.salePrice,
      size: defaultSize,
      quantity: 1,
      imagePath: mainImage,
      sku: product.sku,
    });
    showToast({
      type: 'success',
      title: 'Added to Cart',
      description: defaultSize ? `${product.name} (Size: ${defaultSize})` : product.name,
    });
  };

  return (
    <article className="group bg-card border border-border rounded-[6px] overflow-hidden shadow-[var(--shadow-card)] hover:shadow-[var(--shadow-soft)] hover:-translate-y-0.5 transition-all duration-200 flex flex-col">
      {/* Image Frame */}
      <div className="relative aspect-[4/5] bg-beige/50 overflow-hidden">
        <Link
          to={`/product/${product.slug}`}
          className="block w-full h-full"
          aria-label={`View ${product.name}`}
        >
          <StorageImage
            storagePath={mainImage}
            alt={product.name}
            fallbackLabel={product.name}
            loading="lazy"
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </Link>

        {/* Wishlist Heart */}
        <button
          type="button"
          onClick={handleToggleWishlist}
          aria-label={
            wishlisted ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`
          }
          aria-pressed={wishlisted}
          className={`absolute top-2.5 right-2.5 w-9 h-9 rounded-full flex items-center justify-center transition-colors shadow-xs ${
            wishlisted
              ? 'bg-gold text-white'
              : 'bg-white text-primary hover:bg-beige'
          }`}
        >
          <Heart
            className={`w-4 h-4 ${wishlisted ? 'fill-current' : ''}`}
            strokeWidth={1.8}
            aria-hidden="true"
          />
        </button>

        {/* Subtle Stock Indicator */}
        {isOutOfStock && (
          <div className="absolute inset-x-0 bottom-0 bg-primary/90 text-white text-[11px] font-bold tracking-[0.12em] uppercase text-center py-1.5">
            Out of Stock
          </div>
        )}
      </div>

      {/* Product Info */}
      <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between text-center">
        <div>
          <p className="text-[11px] text-muted tracking-wide">
            {product.subcategoryName}
            {isLowStock && (
              <>
                <span aria-hidden="true"> · </span>
                <span className="text-error font-bold">Only {product.stock} left</span>
              </>
            )}
          </p>
          <Link
            to={`/product/${product.slug}`}
            className="mt-1 block font-sans text-sm font-bold text-espresso hover:text-gold-dark transition-colors line-clamp-2 leading-snug"
          >
            {product.name}
          </Link>

          <div className="mt-1.5 flex items-baseline justify-center gap-2 tabular-nums">
            <span className="text-sm font-bold text-price">{formatINR(displayPrice)}</span>
            {hasDiscount && (
              <span className="text-xs text-muted line-through">{formatINR(product.price)}</span>
            )}
          </div>
        </div>

        {showAddToCart && (
          <button
            type="button"
            disabled={isOutOfStock}
            onClick={handleQuickAdd}
            className={`mt-3 w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-[4px] text-xs font-bold transition-colors whitespace-nowrap ${
              isOutOfStock
                ? 'bg-beige text-muted cursor-not-allowed'
                : 'bg-primary text-white hover:bg-gold'
            }`}
          >
            <ShoppingCart className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{isOutOfStock ? 'Out of Stock' : 'Add to Cart'}</span>
          </button>
        )}
      </div>
    </article>
  );
}
