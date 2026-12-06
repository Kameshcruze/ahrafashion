import { useEffect, useState, type TouchEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ChevronRight,
  ChevronLeft,
  Heart,
  ShoppingBag,
  ZoomIn,
  X,
  Ruler,
  AlertCircle,
} from 'lucide-react';
import { fetchProductBySlug } from '../lib/storefrontApi';
import {
  getDiscountPercentage,
  getDisplayPrice,
  type StorefrontProduct,
} from '../utils/catalogFilter';
import { formatINR } from '../utils/cart';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';
import { StorageImage } from '../components/ui/StorageImage';
import { TrustStrip } from '../components/layout/TrustStrip';
import { SectionHeading } from '../components/ui/SectionHeading';
import { ProductCard } from '../components/storefront/ProductCard';
import { SizeGuideModal } from '../components/storefront/SizeGuideModal';
import { PageSectionSkeleton } from '../components/ui/Skeleton';
import { applyProductSeo, clearProductSeoJsonLd } from '../components/seo/RouteSeo';
import { getImageUrl } from '../lib/storage';

const STANDARD_DRESS_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

export function ProductDetailPage() {
  const { slug = '' } = useParams();
  const navigate = useNavigate();
  const { addToCart, toggleWishlist, isInWishlist } = useStore();
  const { showToast } = useToast();

  const [product, setProduct] = useState<StorefrontProduct | null>(null);
  const [related, setRelated] = useState<StorefrontProduct[]>([]);
  const [loading, setLoading] = useState(true);

  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [quantity, setQuantity] = useState(1);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setActiveImageIdx(0);
    setQuantity(1);

    fetchProductBySlug(slug)
      .then(({ product: found, related: rel }) => {
        if (!active) return;
        setProduct(found);
        setRelated(rel);
        if (found) {
          const productHasSizes = found.hasSizes !== false && found.sizes.length > 0;
          const initialSize = productHasSizes
            ? (found.sizes.includes('M') ? 'M' : (found.sizes[0] ?? ''))
            : '';
          setSelectedSize(initialSize);
          applyProductSeo({
            name: found.name,
            slug: found.slug,
            description: found.description,
            sku: found.sku,
            price: getDisplayPrice(found),
            stock: found.stock,
            imageUrl: found.images[0]?.storagePath ? getImageUrl(found.images[0].storagePath) : null,
          });
        }
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      clearProductSeoJsonLd();
    };
  }, [slug]);

  useEffect(() => {
    if (!zoomOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoomOpen(false);
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [zoomOpen]);

  if (loading) {
    return (
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <PageSectionSkeleton />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center">
        <div className="bg-card border border-border rounded-[6px] p-10 shadow-[var(--shadow-card)]">
          <AlertCircle className="w-10 h-10 text-gold mx-auto mb-3" aria-hidden="true" />
          <h1 className="font-serif text-3xl font-medium text-espresso">Product Not Found</h1>
          <p className="mt-2 text-sm text-muted">
            This piece may have sold out or moved to another collection.
          </p>
          <Link
            to="/collections"
            className="mt-6 inline-block px-6 py-2.5 bg-primary text-cream text-xs font-bold rounded-[4px] hover:bg-chocolate transition-colors"
          >
            Browse All Collections
          </Link>
        </div>
      </div>
    );
  }

  const galleryImages =
    product.images.length > 0
      ? product.images
      : [{ id: 'fallback', mediaId: '', storagePath: '', thumbPath: null, position: 0, isMain: true }];

  const currentImage = galleryImages[activeImageIdx] ?? galleryImages[0];
  const displayPrice = getDisplayPrice(product);
  const discountPct = getDiscountPercentage(product.price, product.salePrice);
  const hasDiscount = discountPct !== null;
  const isOutOfStock = product.stock <= 0;
  const isLowStock = !isOutOfStock && product.stock <= product.lowStockAlert;
  const wishlisted = isInWishlist(product.id);

  // Show full XS-XXL scale for sized dresses (disabling unavailable sizes), or product's own sizes for Sarees/Jewellery
  const productHasSizes = product.hasSizes !== false && product.sizes.length > 0;
  const isStandardSizedDress =
    productHasSizes && product.categorySlug === 'dresses' && !product.sizes.includes('Free Size');
  const displayedSizes = !productHasSizes
    ? []
    : isStandardSizedDress
      ? STANDARD_DRESS_SIZES
      : product.sizes;

  const prevImage = () =>
    setActiveImageIdx((i) => (i <= 0 ? galleryImages.length - 1 : i - 1));
  const nextImage = () =>
    setActiveImageIdx((i) => (i >= galleryImages.length - 1 ? 0 : i + 1));

  const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    setTouchStartX(e.touches[0]?.clientX ?? null);
  };

  const handleTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    if (touchStartX === null || galleryImages.length <= 1) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX;
    const diff = touchStartX - endX;
    if (Math.abs(diff) > 40) {
      if (diff > 0) nextImage();
      else prevImage();
    }
    setTouchStartX(null);
  };

  const commitToCart = () => {
    if (isOutOfStock) return false;
    addToCart({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      category: product.categorySlug,
      price: product.price,
      salePrice: product.salePrice,
      size: selectedSize || null,
      quantity,
      imagePath: galleryImages[0]?.storagePath ?? '',
      sku: product.sku,
    });
    return true;
  };

  const handleAddToCart = () => {
    if (!commitToCart()) return;
    showToast({
      type: 'success',
      title: 'Added to Cart',
      description: `${product.name}${selectedSize ? ` (${selectedSize})` : ''} × ${quantity}`,
    });
  };

  const handleBuyNow = () => {
    if (!commitToCart()) return;
    navigate('/checkout');
  };

  const handleWishlist = () => {
    const added = toggleWishlist({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      category: product.categorySlug,
      price: product.price,
      salePrice: product.salePrice,
      imagePath: galleryImages[0]?.storagePath ?? '',
    });
    showToast({
      type: added ? 'success' : 'info',
      title: added ? 'Saved to Wishlist' : 'Removed from Wishlist',
      description: product.name,
    });
  };

  return (
    <div className="bg-cream">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-9">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-muted mb-6">
          <Link to="/" className="hover:text-gold-dark transition-colors">
            Home
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-gold/70" aria-hidden="true" />
          <Link
            to={
              product.categorySlug === 'jewellery'
                ? '/jewellery'
                : product.categorySlug === 'dresses'
                  ? '/dresses'
                  : `/category/${encodeURIComponent(product.categorySlug)}`
            }
            className="hover:text-gold-dark transition-colors"
          >
            {product.categorySlug === 'jewellery'
              ? 'Jewellery'
              : product.categorySlug === 'dresses'
                ? "Women's Dresses"
                : product.categoryName}
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-gold/70" aria-hidden="true" />
          <span className="text-espresso font-bold truncate">{product.name}</span>
        </nav>

        {/* Main 2-Column Product Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Left: Gallery (Thumbnails + Main Image with Swipe & Zoom) */}
          <div className="lg:col-span-6 flex flex-col-reverse sm:flex-row gap-3.5">
            {/* Thumbnails */}
            {galleryImages.length > 1 && (
              <div className="flex sm:flex-col gap-2.5 overflow-x-auto sm:overflow-visible sm:w-20 shrink-0">
                {galleryImages.map((img, idx) => {
                  const selected = idx === activeImageIdx;
                  return (
                    <button
                      key={img.id || idx}
                      type="button"
                      onClick={() => setActiveImageIdx(idx)}
                      aria-label={`View image ${idx + 1} of ${product.name}`}
                      aria-current={selected ? 'true' : undefined}
                      className={`w-16 h-20 sm:w-20 sm:h-24 rounded-[4px] overflow-hidden border transition-all shrink-0 ${
                        selected
                          ? 'border-gold-dark ring-1 ring-gold-dark'
                          : 'border-border opacity-75 hover:opacity-100'
                      }`}
                    >
                      <StorageImage
                        storagePath={img.thumbPath || img.storagePath}
                        alt={`${product.name} thumbnail ${idx + 1}`}
                        fallbackLabel={`${idx + 1}`}
                        loading="lazy"
                      />
                    </button>
                  );
                })}
              </div>
            )}

            {/* Main Interactive Image Stage */}
            <div
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              className="relative flex-1 aspect-[4/5] rounded-[6px] overflow-hidden border border-border bg-card shadow-[var(--shadow-card)]"
            >
              <StorageImage
                storagePath={currentImage.storagePath}
                alt={product.name}
                fallbackLabel={product.name}
                loading="eager"
                className="w-full h-full object-cover"
              />

              {/* Wishlist Heart Button */}
              <button
                type="button"
                onClick={handleWishlist}
                aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                aria-pressed={wishlisted}
                className={`absolute top-3.5 right-3.5 w-10 h-10 rounded-full flex items-center justify-center shadow-sm transition-colors ${
                  wishlisted
                    ? 'bg-gold text-white'
                    : 'bg-white text-primary hover:bg-beige'
                }`}
              >
                <Heart className={`w-4 h-4 ${wishlisted ? 'fill-current' : ''}`} />
              </button>

              {/* Zoom Button */}
              <button
                type="button"
                onClick={() => setZoomOpen(true)}
                aria-label="Zoom product image"
                className="absolute bottom-3.5 right-3.5 w-10 h-10 rounded-full bg-card/90 border border-border text-espresso hover:border-gold hover:text-gold-dark inline-flex items-center justify-center shadow-sm transition-colors"
              >
                <ZoomIn className="w-4 h-4" />
              </button>

              {/* Prev / Next Arrows */}
              {galleryImages.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={prevImage}
                    aria-label="Previous product image"
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-card/85 border border-border text-espresso hover:border-gold inline-flex items-center justify-center"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={nextImage}
                    aria-label="Next product image"
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-card/85 border border-border text-espresso hover:border-gold inline-flex items-center justify-center"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </>
              )}

              {/* Dots */}
              {galleryImages.length > 1 && (
                <div className="absolute bottom-3.5 left-1/2 -translate-x-1/2 flex items-center gap-1.5 bg-card/80 px-2.5 py-1 rounded-full">
                  {galleryImages.map((img, idx) => (
                    <button
                      key={img.id || idx}
                      type="button"
                      onClick={() => setActiveImageIdx(idx)}
                      aria-label={`Select photo ${idx + 1}`}
                      className={`h-2 rounded-full transition-all ${
                        idx === activeImageIdx ? 'w-5 bg-gold' : 'w-2 bg-border-strong'
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right: Contiguous Purchase Module */}
          <div className="lg:col-span-6 space-y-6">
            <div>
              <p className="text-xs text-muted tracking-wide">
                {product.subcategoryName}
                <span aria-hidden="true"> · </span>
                <span className="tabular-nums">SKU: {product.sku}</span>
              </p>
              <h1 className="mt-1.5 font-serif text-[32px] sm:text-[38px] font-medium text-espresso leading-tight">
                {product.name}
              </h1>

              {/* Pricing */}
              <div className="mt-3 flex flex-wrap items-baseline gap-3 tabular-nums">
                <span className="text-2xl sm:text-[26px] font-bold text-price">
                  {formatINR(displayPrice)}
                </span>
                {hasDiscount && (
                  <>
                    <span className="text-base text-muted line-through">
                      {formatINR(product.price)}
                    </span>
                    <span className="text-xs font-bold text-success">
                      Save {discountPct}%
                    </span>
                  </>
                )}
              </div>
              <p className="mt-1 text-xs text-muted">Inclusive of all taxes</p>

              {/* Stock State */}
              <div className="mt-3 text-xs font-bold">
                {isOutOfStock ? (
                  <span className="text-error">Out of stock</span>
                ) : isLowStock ? (
                  <span className="text-error">Only {product.stock} left in stock</span>
                ) : (
                  <span className="text-success">In stock — Ready to ship</span>
                )}
              </div>
            </div>

            <p className="text-sm sm:text-[15px] text-espresso/85 leading-relaxed border-t border-border pt-5">
              {product.description}
            </p>

            {/* Size Selector + Size Guide */}
            {displayedSizes.length > 0 && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-[0.1em] text-espresso">
                    Size: <span className="text-primary">{selectedSize}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setSizeGuideOpen(true)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-gold-dark hover:text-primary underline underline-offset-4"
                  >
                    <Ruler className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Size Guide</span>
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  {displayedSizes.map((size) => {
                    const available = product.sizes.includes(size);
                    const selected = selectedSize === size;
                    return (
                      <button
                        key={size}
                        type="button"
                        disabled={!available || isOutOfStock}
                        onClick={() => setSelectedSize(size)}
                        aria-pressed={selected}
                        className={`min-w-[48px] h-10 px-3 text-xs font-bold rounded-[4px] border transition-colors ${
                          selected
                            ? 'bg-primary text-cream border-primary'
                            : available && !isOutOfStock
                              ? 'bg-card text-espresso border-border hover:border-gold'
                              : 'bg-beige/60 text-muted/60 border-border/60 line-through cursor-not-allowed'
                        }`}
                      >
                        {size}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Quantity Stepper (Limited to Stock) */}
            <div className="space-y-2">
              <span className="block text-xs font-bold uppercase tracking-[0.1em] text-espresso">
                Quantity
              </span>
              <div className="inline-flex items-center border border-border rounded-[4px] bg-card">
                <button
                  type="button"
                  disabled={isOutOfStock || quantity <= 1}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="w-10 h-10 text-base font-bold text-espresso hover:text-gold-dark disabled:opacity-40"
                >
                  −
                </button>
                <span
                  data-testid="pdp-quantity"
                  className="w-12 text-center text-sm font-bold tabular-nums"
                >
                  {isOutOfStock ? 0 : quantity}
                </span>
                <button
                  type="button"
                  disabled={isOutOfStock || quantity >= product.stock}
                  onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
                  aria-label="Increase quantity"
                  className="w-10 h-10 text-base font-bold text-espresso hover:text-gold-dark disabled:opacity-40"
                >
                  +
                </button>
              </div>
              {!isOutOfStock && quantity >= product.stock && (
                <p className="text-[11px] text-muted">Maximum available stock selected ({product.stock}).</p>
              )}
            </div>

            {/* Primary CTAs */}
            <div className="space-y-3 pt-2">
              <button
                type="button"
                disabled={isOutOfStock}
                onClick={handleAddToCart}
                className="w-full h-12 inline-flex items-center justify-center gap-2 bg-primary text-cream text-sm font-bold rounded-[4px] hover:bg-chocolate disabled:bg-beige disabled:text-muted disabled:cursor-not-allowed transition-colors"
              >
                <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                <span>{isOutOfStock ? 'Out of Stock' : 'Add to Cart'}</span>
              </button>

              <button
                type="button"
                disabled={isOutOfStock}
                onClick={handleBuyNow}
                className="w-full h-12 inline-flex items-center justify-center gap-2 bg-card border border-gold text-espresso text-sm font-bold rounded-[4px] hover:bg-beige disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <span>Buy Now (UPI Only)</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Trust Strip */}
      <TrustStrip className="mt-6" />

      {/* You May Also Like */}
      {related.length > 0 && (
        <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <SectionHeading title="You May Also Like" italic />
          <div className="mt-8 grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} showAddToCart />
            ))}
          </div>
        </section>
      )}

      {/* Size Guide Modal */}
      <SizeGuideModal
        isOpen={sizeGuideOpen}
        onClose={() => setSizeGuideOpen(false)}
        category={product.categorySlug}
      />

      {/* Image Zoom Modal */}
      {zoomOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Zoomed view of ${product.name}`}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85"
        >
          <button
            type="button"
            onClick={() => setZoomOpen(false)}
            aria-label="Close zoom view"
            className="absolute top-5 right-5 w-11 h-11 rounded-full bg-card text-espresso hover:text-gold-dark inline-flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="max-w-2xl w-full aspect-[4/5] max-h-[88vh] rounded-[6px] overflow-hidden border border-gold/40 bg-card">
            <StorageImage
              storagePath={currentImage.storagePath}
              alt={product.name}
              fallbackLabel={product.name}
              loading="eager"
              className="w-full h-full object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
