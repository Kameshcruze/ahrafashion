import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronRight,
  ShoppingBag,
  Trash2,
  ArrowRight,
  Tag,
  X,
  Info,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';
import { fetchCategories, fetchProducts, validateCouponCode } from '../lib/storefrontApi';
import { SEED_CATEGORIES, SEED_PRODUCTS, type StorefrontCategory } from '../data/seedCatalog';
import type { StorefrontProduct } from '../utils/catalogFilter';
import { formatINR, getEffectivePrice } from '../utils/cart';
import { computeCategoryDeliveryShipping } from '../utils/checkout';
import { StorageImage } from '../components/ui/StorageImage';

export const APPLIED_COUPON_STORAGE_KEY = 'ahra_applied_coupon_v1';

interface AppliedCouponState {
  code: string;
  discount: number;
  message: string;
}

export function CartPage() {
  const { cartItems, cartCount, cartSubtotal, updateQuantity, removeFromCart } = useStore();
  const { showToast } = useToast();

  const [categories, setCategories] = useState<StorefrontCategory[]>(SEED_CATEGORIES);
  const [products, setProducts] = useState<StorefrontProduct[]>(SEED_PRODUCTS);

  const [couponInput, setCouponInput] = useState('');
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponError, setCouponError] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCouponState | null>(() => {
    try {
      const saved = window.sessionStorage.getItem(APPLIED_COUPON_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as AppliedCouponState) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    let active = true;
    Promise.all([fetchCategories(), fetchProducts()])
      .then(([cats, prods]) => {
        if (!active) return;
        setCategories(cats);
        setProducts(prods);
      })
      .catch(() => {
        // Keep defaults if fetch fails
      });
    return () => {
      active = false;
    };
  }, []);

  const handleApplyCoupon = async (event: FormEvent) => {
    event.preventDefault();
    setCouponError('');
    const code = couponInput.trim().toUpperCase();
    if (!code) {
      setCouponError('Please enter a coupon code.');
      return;
    }

    setCouponLoading(true);
    try {
      const result = await validateCouponCode(code, cartSubtotal);
      if (!result.valid) {
        setCouponError(result.message);
        setAppliedCoupon(null);
        window.sessionStorage.removeItem(APPLIED_COUPON_STORAGE_KEY);
      } else {
        const next: AppliedCouponState = {
          code: result.coupon_code ?? code,
          discount: result.discount,
          message: result.message,
        };
        setAppliedCoupon(next);
        window.sessionStorage.setItem(APPLIED_COUPON_STORAGE_KEY, JSON.stringify(next));
        setCouponInput('');
        showToast({
          type: 'success',
          title: `Coupon ${next.code} Applied`,
          description: `You saved ${formatINR(next.discount)} on this order.`,
        });
      }
    } finally {
      setCouponLoading(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponError('');
    window.sessionStorage.removeItem(APPLIED_COUPON_STORAGE_KEY);
  };

  const discountAmount = appliedCoupon ? Math.min(cartSubtotal, appliedCoupon.discount) : 0;
  const deliveryQuote = useMemo(
    () =>
      computeCategoryDeliveryShipping({
        items: cartItems,
        categories,
        products,
      }),
    [cartItems, categories, products],
  );
  const total = Math.max(0, cartSubtotal - discountAmount) + deliveryQuote.totalCharge;

  return (
    <div className="bg-cream min-h-[70vh]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-10">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-muted mb-5">
          <Link to="/" className="hover:text-gold-dark transition-colors">
            Home
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-gold/70" aria-hidden="true" />
          <span className="text-espresso font-bold">Cart</span>
        </nav>

        <h1 className="font-serif text-[32px] sm:text-[38px] font-medium text-espresso leading-tight">
          Your Cart{' '}
          <span className="font-sans text-base font-normal text-muted tabular-nums">
            ({cartCount} {cartCount === 1 ? 'item' : 'items'})
          </span>
        </h1>

        {cartItems.length === 0 ? (
          <div className="mt-8 bg-card border border-border rounded-[6px] p-12 text-center shadow-[var(--shadow-card)]">
            <ShoppingBag className="w-11 h-11 text-gold mx-auto mb-3" strokeWidth={1.4} aria-hidden="true" />
            <h2 className="font-serif text-2xl font-medium text-espresso">Your Cart is Empty</h2>
            <p className="mt-2 text-sm text-muted max-w-md mx-auto">
              Discover handcrafted heirloom-inspired jewellery to begin your order.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                to="/jewellery"
                className="px-6 py-2.5 bg-primary text-cream text-sm font-bold rounded-[4px] hover:bg-chocolate transition-colors"
              >
                Shop Jewellery
              </Link>
              <Link
                to="/collections"
                className="px-6 py-2.5 border border-gold text-espresso text-sm font-bold rounded-[4px] hover:bg-beige transition-colors"
              >
                Explore Collections
              </Link>
            </div>
          </div>
        ) : (
          <div className="mt-7 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Column: Cart Line Items + Coupon */}
            <div className="lg:col-span-8 space-y-4">
              {cartItems.map((item) => {
                const unitPrice = getEffectivePrice(item.price, item.salePrice);
                const lineTotal = unitPrice * item.quantity;

                return (
                  <article
                    key={`${item.productId}::${item.size ?? 'default'}`}
                    className="bg-card border border-border rounded-[6px] p-4 sm:p-5 flex gap-4 shadow-[var(--shadow-card)]"
                  >
                    <Link
                      to={`/product/${item.slug}`}
                      className="w-20 h-24 sm:w-24 sm:h-28 rounded-[4px] overflow-hidden shrink-0 border border-border/70"
                    >
                      <StorageImage
                        storagePath={item.imagePath}
                        alt={item.name}
                        fallbackLabel={item.name}
                        loading="lazy"
                      />
                    </Link>

                    <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <Link
                            to={`/product/${item.slug}`}
                            className="font-serif text-lg sm:text-xl font-medium text-espresso hover:text-gold-dark transition-colors block truncate"
                          >
                            {item.name}
                          </Link>
                          {item.size && (
                            <p className="text-xs text-muted mt-0.5">Size: {item.size}</p>
                          )}
                        </div>
                        <p className="text-sm sm:text-base font-bold text-price tabular-nums shrink-0">
                          {formatINR(lineTotal)}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-3 pt-2">
                        <div className="inline-flex items-center border border-border rounded-[4px] bg-cream">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.productId, item.size, item.quantity - 1)}
                            aria-label={`Decrease quantity of ${item.name}`}
                            className="w-8 h-8 text-sm font-bold text-espresso hover:text-gold-dark"
                          >
                            −
                          </button>
                          <span className="w-9 text-center text-xs font-bold tabular-nums">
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
                            showToast({
                              type: 'info',
                              title: 'Removed from Cart',
                              description: item.name,
                            });
                          }}
                          aria-label={`Delete ${item.name} from cart`}
                          className="inline-flex items-center gap-1 text-xs text-muted hover:text-error transition-colors p-1.5"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                          <span className="hidden sm:inline">Remove</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}

              {/* Coupon Form */}
              <div className="bg-card border border-border rounded-[6px] p-5 shadow-[var(--shadow-card)]">
                <p className="text-sm font-bold text-espresso mb-2.5 flex items-center gap-2">
                  <Tag className="w-4 h-4 text-gold-dark" aria-hidden="true" />
                  <span>Have a coupon?</span>
                </p>

                {appliedCoupon ? (
                  <div className="flex items-center justify-between gap-3 bg-cream border border-gold/50 rounded-[4px] px-4 py-2.5 text-sm">
                    <div>
                      <span className="font-bold text-primary">{appliedCoupon.code}</span>
                      <span className="text-muted"> — {appliedCoupon.message}</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleRemoveCoupon}
                      aria-label="Remove applied coupon"
                      className="p-1 text-muted hover:text-error"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleApplyCoupon} className="flex gap-2.5">
                    <label htmlFor="coupon-code-input" className="sr-only">
                      Coupon code
                    </label>
                    <input
                      id="coupon-code-input"
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      placeholder="Enter coupon code (e.g. FESTIVE10)"
                      className="flex-1 h-10 px-3.5 bg-cream/70 border border-border rounded-[4px] text-sm text-espresso placeholder:text-muted focus:border-gold uppercase"
                    />
                    <button
                      type="submit"
                      disabled={couponLoading}
                      className="px-5 h-10 bg-gold-dark text-cream text-xs font-bold rounded-[4px] hover:bg-primary disabled:opacity-60 transition-colors whitespace-nowrap"
                    >
                      {couponLoading ? 'Applying…' : 'Apply'}
                    </button>
                  </form>
                )}

                {couponError && (
                  <p role="alert" className="mt-2 text-xs text-error font-bold">
                    {couponError}
                  </p>
                )}
              </div>
            </div>

            {/* Right Column: Order Summary */}
            <aside className="lg:col-span-4">
              <div className="bg-card border border-border rounded-[6px] p-6 shadow-[var(--shadow-card)] space-y-4">
                <h2 className="font-serif text-2xl font-medium text-espresso pb-3 border-b border-border">
                  Order Summary
                </h2>

                <div className="space-y-3 text-sm pb-4 border-b border-border">
                  <div className="flex justify-between">
                    <span className="text-muted">
                      Subtotal ({cartCount} {cartCount === 1 ? 'item' : 'items'})
                    </span>
                    <span className="font-bold text-price tabular-nums">
                      {formatINR(cartSubtotal)}
                    </span>
                  </div>

                  {discountAmount > 0 && (
                    <div className="flex justify-between text-success">
                      <span>Discount ({appliedCoupon?.code})</span>
                      <span className="font-bold tabular-nums">−{formatINR(discountAmount)}</span>
                    </div>
                  )}

                  <div className="flex justify-between items-start gap-2">
                    <span className="text-muted">Delivery Charges</span>
                    <span
                      data-testid="cart-shipping-value"
                      className={`font-bold tabular-nums text-right ${
                        deliveryQuote.isFree ? 'text-success' : 'text-price'
                      }`}
                    >
                      {deliveryQuote.isFree ? 'Free' : formatINR(deliveryQuote.totalCharge)}
                    </span>
                  </div>

                  {deliveryQuote.breakdown.length > 0 && (
                    <div className="space-y-1 pl-2 border-l-2 border-gold/40 text-[11px] text-muted">
                      {deliveryQuote.breakdown.map((entry) => (
                        <div key={`${entry.categoryId}-${entry.unitCharge}`} className="flex justify-between gap-2">
                          <span className="truncate">
                            {entry.categoryName} ({entry.quantity} × {formatINR(entry.unitCharge)})
                          </span>
                          <span className="font-bold text-espresso tabular-nums shrink-0">
                            {formatINR(entry.lineTotal)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex justify-between items-baseline text-lg font-bold text-espresso">
                  <span>Total</span>
                  <span data-testid="cart-total" className="text-price tabular-nums">
                    {formatINR(total)}
                  </span>
                </div>

                <p className="flex items-start gap-2 text-xs text-muted bg-beige border border-border rounded-[4px] p-3">
                  <Info className="w-4 h-4 text-gold-dark shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Delivery charges are calculated per item based on product category. UPI Only
                    &amp; No COD.
                  </span>
                </p>

                <Link
                  to="/checkout"
                  className="w-full h-12 inline-flex items-center justify-center gap-2 bg-primary text-cream text-sm font-bold rounded-[4px] hover:bg-chocolate transition-colors"
                >
                  <span>Proceed to Checkout</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
