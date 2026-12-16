import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronRight,
  Edit3,
  Info,
  Loader2,
  MapPin,
  MessageCircle,
  ShieldCheck,
  ShoppingBag,
  Truck,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';
import {
  fetchCategories,
  fetchProducts,
  fetchPublicSettings,
  placeCustomerOrder,
  validateCouponCode,
} from '../lib/storefrontApi';
import {
  SEED_CATEGORIES,
  SEED_PRODUCTS,
  SEED_PUBLIC_SETTINGS,
  type PublicStoreSettings,
  type StorefrontCategory,
} from '../data/seedCatalog';
import type { StorefrontProduct } from '../utils/catalogFilter';
import { formatINR, getEffectivePrice } from '../utils/cart';
import {
  buildWhatsAppOrderUrl,
  computeCategoryDeliveryShipping,
  INDIAN_STATES,
  LAST_ORDER_CONFIRMATION_STORAGE_KEY,
  SAVED_ADDRESS_STORAGE_KEY,
  validateDeliveryDetails,
  type ConfirmedOrderState,
  type DeliveryDetails,
  type DeliveryFieldErrors,
} from '../utils/checkout';
import { APPLIED_COUPON_STORAGE_KEY } from './CartPage';
import { StorageImage } from '../components/ui/StorageImage';

type CheckoutStep = 1 | 2 | 3;

interface AppliedCouponState {
  code: string;
  discount: number;
  message: string;
}

const EMPTY_DELIVERY: DeliveryDetails = {
  fullName: '',
  phone: '',
  email: '',
  address: '',
  city: '',
  state: '',
  pincode: '',
  notes: '',
};

function loadSavedAddress(): { details: DeliveryDetails; wasSaved: boolean } {
  if (typeof window === 'undefined') {
    return { details: EMPTY_DELIVERY, wasSaved: false };
  }
  try {
    const raw = window.localStorage.getItem(SAVED_ADDRESS_STORAGE_KEY);
    if (!raw) return { details: EMPTY_DELIVERY, wasSaved: false };
    const parsed = JSON.parse(raw) as Partial<DeliveryDetails>;
    return {
      details: {
        fullName: parsed.fullName ?? '',
        phone: parsed.phone ?? '',
        email: parsed.email ?? '',
        address: parsed.address ?? '',
        city: parsed.city ?? '',
        state: parsed.state ?? '',
        pincode: parsed.pincode ?? '',
        notes: parsed.notes ?? '',
      },
      wasSaved: true,
    };
  } catch {
    return { details: EMPTY_DELIVERY, wasSaved: false };
  }
}

function UpiLogoBadge() {
  return (
    <span
      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[4px] bg-cream border border-border select-none"
      aria-label="UPI Logo"
    >
      <span className="font-sans font-extrabold tracking-tight text-sm text-espresso">UPI</span>
      <svg
        width="14"
        height="14"
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden="true"
      >
        <path d="M2 13L7 3L9 8L2 13Z" fill="#0D0D0D" />
        <path d="M7 13L12 3L14 8L7 13Z" fill="#5F5F5F" />
      </svg>
    </span>
  );
}

export function CheckoutPage() {
  const { cartItems, cartCount, cartSubtotal, clearCart } = useStore();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const initialAddress = useMemo(() => loadSavedAddress(), []);
  const [step, setStep] = useState<CheckoutStep>(1);
  const [details, setDetails] = useState<DeliveryDetails>(initialAddress.details);
  const [saveAddress, setSaveAddress] = useState<boolean>(
    initialAddress.wasSaved ? true : true,
  );
  const [fieldErrors, setFieldErrors] = useState<DeliveryFieldErrors>({});

  const [categories, setCategories] = useState<StorefrontCategory[]>(SEED_CATEGORIES);
  const [products, setProducts] = useState<StorefrontProduct[]>(SEED_PRODUCTS);
  const [settings, setSettings] = useState<PublicStoreSettings>(SEED_PUBLIC_SETTINGS);

  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCouponState | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const saved = window.sessionStorage.getItem(APPLIED_COUPON_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as AppliedCouponState) : null;
    } catch {
      return null;
    }
  });

  const [policyAccepted, setPolicyAccepted] = useState(false);
  const [policyError, setPolicyError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Load live categories, products, and public settings from Supabase
  useEffect(() => {
    let active = true;
    Promise.all([fetchCategories(), fetchProducts(), fetchPublicSettings()])
      .then(([cats, prods, publicSettings]) => {
        if (!active) return;
        setCategories(cats);
        setProducts(prods);
        setSettings(publicSettings);
      })
      .catch(() => {
        // Retain safe default seeds if fetch fails
      });
    return () => {
      active = false;
    };
  }, []);

  // Re-validate coupon if subtotal changed
  useEffect(() => {
    if (!appliedCoupon || cartSubtotal <= 0) return;
    let active = true;
    validateCouponCode(appliedCoupon.code, cartSubtotal).then((res) => {
      if (!active) return;
      if (res.valid) {
        setAppliedCoupon({
          code: res.coupon_code ?? appliedCoupon.code,
          discount: res.discount,
          message: res.message,
        });
      } else {
        setAppliedCoupon(null);
        try {
          window.sessionStorage.removeItem(APPLIED_COUPON_STORAGE_KEY);
        } catch {
          // Ignore storage error
        }
      }
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cartSubtotal]);

  const discountAmount = appliedCoupon ? Math.min(cartSubtotal, appliedCoupon.discount) : 0;
  const netSubtotal = Math.max(0, cartSubtotal - discountAmount);

  const deliveryQuote = useMemo(
    () =>
      computeCategoryDeliveryShipping({
        items: cartItems,
        categories,
        products,
      }),
    [cartItems, categories, products],
  );

  const estimatedTotal = netSubtotal + deliveryQuote.totalCharge;

  const updateField = <K extends keyof DeliveryDetails>(field: K, value: DeliveryDetails[K]) => {
    setDetails((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (submitError) setSubmitError('');
  };

  const persistAddressPreference = (currentDetails: DeliveryDetails, shouldSave: boolean) => {
    try {
      if (shouldSave) {
        window.localStorage.setItem(SAVED_ADDRESS_STORAGE_KEY, JSON.stringify(currentDetails));
      } else {
        window.localStorage.removeItem(SAVED_ADDRESS_STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota errors
    }
  };

  const handleStep1Submit = (event: FormEvent) => {
    event.preventDefault();
    const validation = validateDeliveryDetails(details);
    if (!validation.valid) {
      setFieldErrors(validation.errors);
      showToast({
        type: 'error',
        title: 'Please check your delivery details',
        description: 'Complete all highlighted fields before continuing.',
      });
      return;
    }

    const normalizedDetails: DeliveryDetails = {
      ...details,
      fullName: details.fullName.trim(),
      phone: validation.normalizedPhone,
      email: details.email.trim(),
      address: details.address.trim(),
      city: details.city.trim(),
      state: details.state.trim(),
      pincode: details.pincode.trim(),
    };
    setDetails(normalizedDetails);
    setFieldErrors({});
    persistAddressPreference(normalizedDetails, saveAddress);
    setStep(2);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStep2Continue = () => {
    const validation = validateDeliveryDetails(details);
    if (!validation.valid) {
      setFieldErrors(validation.errors);
      setStep(1);
      return;
    }
    setStep(3);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleFinalConfirm = async () => {
    if (submitting) return;
    setSubmitError('');
    setPolicyError('');

    const validation = validateDeliveryDetails(details);
    if (!validation.valid) {
      setFieldErrors(validation.errors);
      setStep(1);
      return;
    }

    if (!policyAccepted) {
      setPolicyError('Please confirm that you understand there is No Return and No Refund.');
      return;
    }

    if (cartItems.length === 0) {
      setSubmitError('Your cart is empty. Please add items before confirming an order.');
      return;
    }

    setSubmitting(true);
    try {
      persistAddressPreference(
        { ...details, phone: validation.normalizedPhone },
        saveAddress,
      );

      // Call place_order RPC — NEVER send client prices, shipping, or totals
      const serverOrder = await placeCustomerOrder({
        customer_name: details.fullName.trim(),
        phone: validation.normalizedPhone,
        email: details.email.trim(),
        address: details.address.trim(),
        city: details.city.trim(),
        state: details.state.trim(),
        pincode: details.pincode.trim(),
        coupon_code: appliedCoupon?.code ?? null,
        notes: details.notes?.trim() || null,
        items: cartItems.map((item) => ({
          product_id: item.productId,
          qty: item.quantity,
          size: item.size ?? null,
        })),
      });

      const summaryItems = cartItems.map((item) => ({
        name: item.name,
        size: item.size,
        qty: item.quantity,
        unitPrice: getEffectivePrice(item.price, item.salePrice),
      }));

      // Build WhatsApp URL using SERVER-RETURNED order_code, subtotal, discount, shipping, and total
      const whatsappUrl = buildWhatsAppOrderUrl(settings.whatsapp_number, {
        orderCode: serverOrder.order_code,
        customerName: details.fullName.trim(),
        phone: validation.normalizedPhone,
        address: details.address.trim(),
        city: details.city.trim(),
        state: details.state.trim(),
        pincode: details.pincode.trim(),
        items: summaryItems,
        subtotal: serverOrder.subtotal,
        discount: serverOrder.discount,
        shipping: serverOrder.shipping,
        total: serverOrder.total,
      });

      // Attempt opening WhatsApp in a new tab; track if blocked by popup blocker or iframe
      let whatsappBlocked = false;
      try {
        const opened = window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
        if (!opened || opened.closed || typeof opened.closed === 'undefined') {
          whatsappBlocked = true;
        }
      } catch {
        whatsappBlocked = true;
      }

      const confirmationState: ConfirmedOrderState = {
        order: serverOrder,
        customer: { ...details, phone: validation.normalizedPhone },
        items: summaryItems,
        couponCode: appliedCoupon?.code ?? null,
        whatsappUrl,
        whatsappBlocked,
        createdAt: new Date().toISOString(),
      };

      try {
        window.sessionStorage.setItem(
          LAST_ORDER_CONFIRMATION_STORAGE_KEY,
          JSON.stringify(confirmationState),
        );
        window.sessionStorage.removeItem(APPLIED_COUPON_STORAGE_KEY);
      } catch {
        // Ignore storage error
      }

      clearCart();

      showToast({
        type: 'success',
        title: `Order ${serverOrder.order_code} Created`,
        description: 'Complete your UPI payment on WhatsApp to confirm.',
      });

      navigate(`/order-confirmation/${serverOrder.order_code}`, {
        replace: true,
        state: confirmationState,
      });
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Could not place your order. Please verify stock and try again.';
      setSubmitError(message);
      showToast({
        type: 'error',
        title: 'Order Could Not Be Placed',
        description: message,
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (cartItems.length === 0) {
    return (
      <div className="bg-cream min-h-[70vh]">
        <div className="max-w-[960px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="bg-card border border-border rounded-[6px] p-10 text-center shadow-[var(--shadow-card)]">
            <ShoppingBag
              className="w-11 h-11 text-gold mx-auto mb-3"
              strokeWidth={1.4}
              aria-hidden="true"
            />
            <h1 className="font-serif text-3xl font-medium text-espresso">
              Your Checkout Bag is Empty
            </h1>
            <p className="mt-2 text-sm text-muted max-w-md mx-auto">
              Add jewellery pieces to your cart before proceeding to WhatsApp UPI checkout.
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
        </div>
      </div>
    );
  }

  const steps: Array<{ id: CheckoutStep; label: string }> = [
    { id: 1, label: 'Address' },
    { id: 2, label: 'Payment' },
    { id: 3, label: 'Review' },
  ];

  return (
    <div className="bg-cream min-h-[75vh]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-10">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-muted mb-4">
          <Link to="/" className="hover:text-gold-dark transition-colors">
            Home
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-gold/70" aria-hidden="true" />
          <Link to="/cart" className="hover:text-gold-dark transition-colors">
            Cart
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-gold/70" aria-hidden="true" />
          <span className="text-espresso font-bold">Checkout</span>
        </nav>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-border">
          <div>
            <h1 className="font-serif text-[32px] sm:text-[38px] font-medium text-espresso leading-tight">
              Checkout
            </h1>
            <p className="text-xs sm:text-sm text-muted mt-1">
              UPI Only &amp; No COD — Confirm your order directly with Ahra Fashion on WhatsApp.
            </p>
          </div>

          {/* 3-Step Indicator (1 Address — 2 Payment — 3 Review) */}
          <ol
            aria-label="Checkout steps"
            className="flex items-center gap-2 sm:gap-3"
          >
            {steps.map((s, idx) => {
              const isActive = step === s.id;
              const isDone = step > s.id;
              const canJump = s.id < step;
              return (
                <li key={s.id} className="flex items-center gap-2 sm:gap-3">
                  <button
                    type="button"
                    disabled={!canJump}
                    onClick={() => {
                      if (canJump) setStep(s.id);
                    }}
                    aria-current={isActive ? 'step' : undefined}
                    className={`inline-flex items-center gap-2 text-xs sm:text-sm transition-colors ${
                      canJump ? 'cursor-pointer hover:text-primary' : 'cursor-default'
                    }`}
                  >
                    <span
                      className={`w-6 h-6 rounded-full inline-flex items-center justify-center text-xs font-bold tabular-nums transition-colors ${
                        isActive
                          ? 'bg-primary text-cream'
                          : isDone
                            ? 'bg-gold-dark text-cream'
                            : 'bg-beige text-muted border border-border'
                      }`}
                    >
                      {isDone ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : s.id}
                    </span>
                    <span
                      className={
                        isActive
                          ? 'font-bold text-espresso'
                          : isDone
                            ? 'font-bold text-gold-dark'
                            : 'text-muted'
                      }
                    >
                      {s.label}
                    </span>
                  </button>
                  {idx < steps.length - 1 && (
                    <span
                      className={`w-6 sm:w-10 h-px ${
                        step > s.id ? 'bg-gold' : 'bg-border'
                      }`}
                      aria-hidden="true"
                    />
                  )}
                </li>
              );
            })}
          </ol>
        </div>

        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* LEFT MAIN COLUMN: Active Step */}
          <div className="lg:col-span-7 xl:col-span-8 space-y-6">
            {/* STEP 1: DELIVERY DETAILS */}
            {step === 1 && (
              <form
                onSubmit={handleStep1Submit}
                noValidate
                className="bg-card border border-border rounded-[6px] p-5 sm:p-7 shadow-[var(--shadow-card)] space-y-5"
              >
                <div className="flex items-center gap-2.5 pb-4 border-b border-border">
                  <span className="w-7 h-7 rounded-full bg-primary text-cream text-xs font-bold inline-flex items-center justify-center">
                    1
                  </span>
                  <h2 className="font-serif text-2xl font-medium text-espresso">
                    Delivery Details
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Full Name */}
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="checkout-full-name"
                      className="block text-xs font-bold text-espresso mb-1.5"
                    >
                      Full Name <span className="text-error">*</span>
                    </label>
                    <input
                      id="checkout-full-name"
                      name="fullName"
                      type="text"
                      autoComplete="name"
                      required
                      value={details.fullName}
                      onChange={(e) => updateField('fullName', e.target.value)}
                      placeholder="Enter your full name"
                      aria-invalid={Boolean(fieldErrors.fullName)}
                      className={`w-full h-11 px-3.5 bg-cream/60 border rounded-[4px] text-sm text-espresso placeholder:text-muted focus:border-gold ${
                        fieldErrors.fullName ? 'border-error' : 'border-border'
                      }`}
                    />
                    {fieldErrors.fullName && (
                      <p role="alert" className="mt-1 text-xs text-error">
                        {fieldErrors.fullName}
                      </p>
                    )}
                  </div>

                  {/* Phone */}
                  <div>
                    <label
                      htmlFor="checkout-phone"
                      className="block text-xs font-bold text-espresso mb-1.5"
                    >
                      Phone Number (10-digit mobile) <span className="text-error">*</span>
                    </label>
                    <input
                      id="checkout-phone"
                      name="phone"
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel"
                      required
                      value={details.phone}
                      onChange={(e) => updateField('phone', e.target.value)}
                      placeholder="e.g. 9585262522"
                      aria-invalid={Boolean(fieldErrors.phone)}
                      className={`w-full h-11 px-3.5 bg-cream/60 border rounded-[4px] text-sm text-espresso placeholder:text-muted focus:border-gold ${
                        fieldErrors.phone ? 'border-error' : 'border-border'
                      }`}
                    />
                    {fieldErrors.phone && (
                      <p role="alert" className="mt-1 text-xs text-error">
                        {fieldErrors.phone}
                      </p>
                    )}
                  </div>

                  {/* Email */}
                  <div>
                    <label
                      htmlFor="checkout-email"
                      className="block text-xs font-bold text-espresso mb-1.5"
                    >
                      Email Address <span className="text-error">*</span>
                    </label>
                    <input
                      id="checkout-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      value={details.email}
                      onChange={(e) => updateField('email', e.target.value)}
                      placeholder="you@example.com"
                      aria-invalid={Boolean(fieldErrors.email)}
                      className={`w-full h-11 px-3.5 bg-cream/60 border rounded-[4px] text-sm text-espresso placeholder:text-muted focus:border-gold ${
                        fieldErrors.email ? 'border-error' : 'border-border'
                      }`}
                    />
                    {fieldErrors.email && (
                      <p role="alert" className="mt-1 text-xs text-error">
                        {fieldErrors.email}
                      </p>
                    )}
                  </div>

                  {/* Address */}
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="checkout-address"
                      className="block text-xs font-bold text-espresso mb-1.5"
                    >
                      Delivery Address <span className="text-error">*</span>
                    </label>
                    <textarea
                      id="checkout-address"
                      name="address"
                      rows={2}
                      autoComplete="street-address"
                      required
                      value={details.address}
                      onChange={(e) => updateField('address', e.target.value)}
                      placeholder="House / Flat No., Street, Area, Landmark"
                      aria-invalid={Boolean(fieldErrors.address)}
                      className={`w-full px-3.5 py-2.5 bg-cream/60 border rounded-[4px] text-sm text-espresso placeholder:text-muted focus:border-gold resize-none ${
                        fieldErrors.address ? 'border-error' : 'border-border'
                      }`}
                    />
                    {fieldErrors.address && (
                      <p role="alert" className="mt-1 text-xs text-error">
                        {fieldErrors.address}
                      </p>
                    )}
                  </div>

                  {/* City */}
                  <div>
                    <label
                      htmlFor="checkout-city"
                      className="block text-xs font-bold text-espresso mb-1.5"
                    >
                      City <span className="text-error">*</span>
                    </label>
                    <input
                      id="checkout-city"
                      name="city"
                      type="text"
                      autoComplete="address-level2"
                      required
                      value={details.city}
                      onChange={(e) => updateField('city', e.target.value)}
                      placeholder="e.g. Chennai, Bengaluru"
                      aria-invalid={Boolean(fieldErrors.city)}
                      className={`w-full h-11 px-3.5 bg-cream/60 border rounded-[4px] text-sm text-espresso placeholder:text-muted focus:border-gold ${
                        fieldErrors.city ? 'border-error' : 'border-border'
                      }`}
                    />
                    {fieldErrors.city && (
                      <p role="alert" className="mt-1 text-xs text-error">
                        {fieldErrors.city}
                      </p>
                    )}
                  </div>

                  {/* State Dropdown */}
                  <div>
                    <label
                      htmlFor="checkout-state"
                      className="block text-xs font-bold text-espresso mb-1.5"
                    >
                      State <span className="text-error">*</span>
                    </label>
                    <select
                      id="checkout-state"
                      name="state"
                      autoComplete="address-level1"
                      required
                      value={details.state}
                      onChange={(e) => updateField('state', e.target.value)}
                      aria-invalid={Boolean(fieldErrors.state)}
                      className={`w-full h-11 px-3.5 bg-cream/60 border rounded-[4px] text-sm text-espresso focus:border-gold ${
                        fieldErrors.state ? 'border-error' : 'border-border'
                      }`}
                    >
                      <option value="">Select Indian State / UT</option>
                      {INDIAN_STATES.map((stateName) => (
                        <option key={stateName} value={stateName}>
                          {stateName}
                        </option>
                      ))}
                    </select>
                    {fieldErrors.state && (
                      <p role="alert" className="mt-1 text-xs text-error">
                        {fieldErrors.state}
                      </p>
                    )}
                  </div>

                  {/* Pincode */}
                  <div>
                    <label
                      htmlFor="checkout-pincode"
                      className="block text-xs font-bold text-espresso mb-1.5"
                    >
                      Pincode (6 digits) <span className="text-error">*</span>
                    </label>
                    <input
                      id="checkout-pincode"
                      name="pincode"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      autoComplete="postal-code"
                      required
                      value={details.pincode}
                      onChange={(e) =>
                        updateField('pincode', e.target.value.replace(/\D/g, '').slice(0, 6))
                      }
                      placeholder="e.g. 600040"
                      aria-invalid={Boolean(fieldErrors.pincode)}
                      className={`w-full h-11 px-3.5 bg-cream/60 border rounded-[4px] text-sm text-espresso placeholder:text-muted focus:border-gold tabular-nums ${
                        fieldErrors.pincode ? 'border-error' : 'border-border'
                      }`}
                    />
                    {fieldErrors.pincode && (
                      <p role="alert" className="mt-1 text-xs text-error">
                        {fieldErrors.pincode}
                      </p>
                    )}
                  </div>

                  {/* Live per-category delivery charges badge */}
                  <div className="flex items-end">
                    <div className="w-full h-11 px-3.5 rounded-[4px] bg-beige/70 border border-border flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 text-espresso font-bold">
                        <Truck className="w-4 h-4 text-gold-dark shrink-0" aria-hidden="true" />
                        <span>Delivery Charges</span>
                      </span>
                      <span
                        className={`font-bold tabular-nums ${
                          deliveryQuote.isFree ? 'text-success' : 'text-price'
                        }`}
                      >
                        {deliveryQuote.isFree ? 'Free' : formatINR(deliveryQuote.totalCharge)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Save Address Checkbox */}
                <label className="flex items-center gap-2.5 pt-1 text-sm text-espresso cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={saveAddress}
                    onChange={(e) => setSaveAddress(e.target.checked)}
                    className="w-4 h-4 rounded-[3px] border-border accent-primary"
                  />
                  <span>Save this address for future orders</span>
                </label>

                <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                  <Link
                    to="/cart"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-muted hover:text-espresso transition-colors"
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    <span>Back to Cart</span>
                  </Link>
                  <button
                    type="submit"
                    className="h-12 px-7 inline-flex items-center justify-center gap-2 bg-primary text-cream text-sm font-bold rounded-[4px] hover:bg-chocolate transition-colors"
                  >
                    <span>Continue to Payment</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </form>
            )}

            {/* STEP 2: PAYMENT (UPI ONLY VIA WHATSAPP) */}
            {step === 2 && (
              <div className="space-y-5">
                {/* Compact Shipping Address Card (matching design1.3) */}
                <div className="bg-card border border-border rounded-[6px] p-5 shadow-[var(--shadow-card)]">
                  <div className="flex items-center justify-between gap-3 mb-2">
                    <h2 className="text-sm font-bold text-espresso flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-gold-dark" aria-hidden="true" />
                      <span>Shipping Address</span>
                    </h2>
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-gold-dark hover:text-primary transition-colors"
                    >
                      <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Edit</span>
                    </button>
                  </div>
                  <p className="text-sm font-bold text-espresso">{details.fullName}</p>
                  <p className="text-xs sm:text-sm text-muted mt-0.5 leading-relaxed">
                    {details.address}, {details.city}, {details.state} - {details.pincode}
                  </p>
                  <p className="text-xs text-muted mt-1">
                    +91 {details.phone} &middot; {details.email}
                  </p>
                </div>

                {/* Payment Method Card */}
                <div className="bg-card border border-border rounded-[6px] p-5 sm:p-7 shadow-[var(--shadow-card)] space-y-5">
                  <div className="flex items-center gap-2.5 pb-4 border-b border-border">
                    <span className="w-7 h-7 rounded-full bg-primary text-cream text-xs font-bold inline-flex items-center justify-center">
                      2
                    </span>
                    <h2 className="font-serif text-2xl font-medium text-espresso">
                      Payment Method
                    </h2>
                  </div>

                  {/* Single Payment Option: UPI (Only) */}
                  <div className="border-2 border-primary bg-cream/70 rounded-[6px] p-4 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span
                        className="w-5 h-5 rounded-full bg-primary text-cream inline-flex items-center justify-center shrink-0"
                        aria-hidden="true"
                      >
                        <Check className="w-3 h-3" />
                      </span>
                      <div>
                        <p className="text-sm font-bold text-espresso">UPI (Only)</p>
                        <p className="text-xs text-muted">
                          GPay, PhonePe, Paytm, BHIM &amp; all Indian UPI apps
                        </p>
                      </div>
                    </div>
                    <UpiLogoBadge />
                  </div>

                  {/* UPI Only & No COD Info Box */}
                  <div className="flex items-center gap-2.5 bg-beige/90 border border-gold/40 rounded-[4px] px-4 py-3 text-xs sm:text-sm font-bold text-espresso">
                    <Info className="w-4 h-4 text-gold-dark shrink-0" aria-hidden="true" />
                    <span>UPI Only &amp; No COD</span>
                  </div>

                  {/* WhatsApp Confirmation Note */}
                  <div className="bg-cream border border-border rounded-[4px] p-4 text-sm text-espresso/90 leading-relaxed flex items-start gap-3">
                    <MessageCircle
                      className="w-5 h-5 text-success shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <p>
                      After placing your order you&apos;ll be redirected to WhatsApp to confirm your
                      order and receive the UPI payment details.
                    </p>
                  </div>

                  <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-muted hover:text-espresso transition-colors"
                    >
                      <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                      <span>Back to Address</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleStep2Continue}
                      className="h-12 px-7 inline-flex items-center justify-center gap-2 bg-primary text-cream text-sm font-bold rounded-[4px] hover:bg-chocolate transition-colors"
                    >
                      <MessageCircle className="w-4 h-4" aria-hidden="true" />
                      <span>Confirm Order on WhatsApp</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 3: REVIEW & CONFIRM */}
            {step === 3 && (
              <div className="bg-card border border-border rounded-[6px] p-5 sm:p-7 shadow-[var(--shadow-card)] space-y-6">
                <div className="flex items-center gap-2.5 pb-4 border-b border-border">
                  <span className="w-7 h-7 rounded-full bg-primary text-cream text-xs font-bold inline-flex items-center justify-center">
                    3
                  </span>
                  <h2 className="font-serif text-2xl font-medium text-espresso">
                    Review Your Order
                  </h2>
                </div>

                {/* Delivery & Payment Review Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="bg-cream/70 border border-border rounded-[6px] p-4">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-xs font-bold uppercase tracking-wider text-muted">
                        Delivering To
                      </span>
                      <button
                        type="button"
                        onClick={() => setStep(1)}
                        className="text-xs font-bold text-gold-dark hover:text-primary"
                      >
                        Edit
                      </button>
                    </div>
                    <p className="text-sm font-bold text-espresso">{details.fullName}</p>
                    <p className="text-xs text-muted mt-0.5 leading-relaxed">
                      {details.address}, {details.city}, {details.state} - {details.pincode}
                    </p>
                    <p className="text-xs text-muted mt-1">
                      +91 {details.phone} &middot; {details.email}
                    </p>
                  </div>

                  <div className="bg-cream/70 border border-border rounded-[6px] p-4">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-xs font-bold uppercase tracking-wider text-muted">
                        Payment
                      </span>
                      <UpiLogoBadge />
                    </div>
                    <p className="text-sm font-bold text-espresso">UPI (Only) via WhatsApp</p>
                    <p className="text-xs text-muted mt-1 leading-relaxed">
                      UPI Only &amp; No COD. We will share our UPI ID / QR code on WhatsApp to
                      complete payment.
                    </p>
                  </div>
                </div>

                {/* Items List */}
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-[0.12em] text-muted mb-3">
                    Order Items ({cartCount})
                  </h3>
                  <div className="divide-y divide-border border border-border rounded-[6px] bg-cream/40">
                    {cartItems.map((item) => {
                      const unitPrice = getEffectivePrice(item.price, item.salePrice);
                      return (
                        <div
                          key={`${item.productId}::${item.size ?? 'default'}`}
                          className="p-3.5 flex items-center gap-3.5"
                        >
                          <div className="w-14 h-16 rounded-[4px] overflow-hidden border border-border shrink-0">
                            <StorageImage
                              storagePath={item.imagePath}
                              alt={item.name}
                              fallbackLabel={item.name}
                              loading="lazy"
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-serif text-base font-medium text-espresso truncate">
                              {item.name}
                            </p>
                            <p className="text-xs text-muted">
                              {item.size ? `Size: ${item.size}` : 'Free Size'} &middot; Qty{' '}
                              {item.quantity}
                            </p>
                          </div>
                          <p className="text-sm font-bold text-price tabular-nums shrink-0">
                            {formatINR(unitPrice * item.quantity)}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Review Totals Box */}
                <div className="bg-surface-soft border border-border rounded-[6px] p-4 space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted">Subtotal</span>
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
                  <div className="flex justify-between">
                    <span className="text-muted">Delivery Charges</span>
                    <span
                      className={`font-bold tabular-nums ${
                        deliveryQuote.isFree ? 'text-success' : 'text-price'
                      }`}
                    >
                      {deliveryQuote.isFree ? 'Free' : formatINR(deliveryQuote.totalCharge)}
                    </span>
                  </div>
                  {deliveryQuote.breakdown.length > 0 && (
                    <div className="space-y-1 pl-2 border-l-2 border-gold/40 text-xs text-muted">
                      {deliveryQuote.breakdown.map((entry) => (
                        <div key={`${entry.categoryId}-${entry.unitCharge}`} className="flex justify-between gap-2">
                          <span>
                            {entry.categoryName} ({entry.quantity} × {formatINR(entry.unitCharge)})
                          </span>
                          <span className="font-bold text-espresso tabular-nums">
                            {formatINR(entry.lineTotal)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="pt-2 mt-2 border-t border-border flex justify-between text-base font-bold text-espresso">
                    <span>Total Payable via UPI</span>
                    <span className="text-price tabular-nums">{formatINR(estimatedTotal)}</span>
                  </div>
                </div>

                {/* Required No Return & No Refund Checkbox */}
                <div className="bg-beige/60 border border-gold/45 rounded-[6px] p-4">
                  <label className="flex items-start gap-3 cursor-pointer select-none">
                    <input
                      id="policy-accept-checkbox"
                      type="checkbox"
                      checked={policyAccepted}
                      onChange={(e) => {
                        setPolicyAccepted(e.target.checked);
                        if (e.target.checked) setPolicyError('');
                      }}
                      className="mt-0.5 w-4 h-4 rounded-[3px] border-border accent-primary shrink-0"
                    />
                    <span className="text-sm font-bold text-espresso leading-snug">
                      I understand there is No Return and No Refund
                    </span>
                  </label>
                  <p className="mt-1.5 pl-7 text-xs text-muted">
                    Once placed, orders cannot be cancelled, returned, or refunded.{' '}
                    <Link
                      to="/policies/returns"
                      className="text-gold-dark underline hover:text-primary"
                    >
                      Read policy
                    </Link>
                  </p>
                  {policyError && (
                    <p role="alert" className="mt-2 pl-7 text-xs font-bold text-error">
                      {policyError}
                    </p>
                  )}
                </div>

                {/* Server / Stock Error Banner */}
                {submitError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 bg-error-bg border border-error/25 text-error rounded-[4px] px-4 py-3 text-xs sm:text-sm font-bold"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{submitError}</span>
                  </div>
                )}

                <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setStep(2)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-muted hover:text-espresso disabled:opacity-50 transition-colors"
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    <span>Back to Payment</span>
                  </button>

                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleFinalConfirm}
                    className="h-12 px-7 inline-flex items-center justify-center gap-2 bg-primary text-cream text-sm font-bold rounded-[4px] hover:bg-chocolate disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        <span>Placing Order…</span>
                      </>
                    ) : (
                      <>
                        <MessageCircle className="w-4 h-4" aria-hidden="true" />
                        <span>Confirm Order on WhatsApp</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* RIGHT COLUMN: Live Order Summary */}
          <aside className="lg:col-span-5 xl:col-span-4">
            <div className="sticky top-24 bg-card border border-border rounded-[6px] p-6 shadow-[var(--shadow-card)] space-y-4">
              <h2 className="font-serif text-2xl font-medium text-espresso pb-3 border-b border-border">
                Order Summary
              </h2>

              {/* Compact items list */}
              <div className="space-y-3 max-h-60 overflow-y-auto pr-1 pb-3 border-b border-border">
                {cartItems.map((item) => {
                  const unitPrice = getEffectivePrice(item.price, item.salePrice);
                  return (
                    <div
                      key={`${item.productId}::${item.size ?? 'default'}`}
                      className="flex items-center gap-3 text-sm"
                    >
                      <div className="w-12 h-14 rounded-[4px] overflow-hidden border border-border shrink-0">
                        <StorageImage
                          storagePath={item.imagePath}
                          alt={item.name}
                          fallbackLabel={item.name}
                          loading="lazy"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-espresso text-xs sm:text-sm truncate">
                          {item.name}
                        </p>
                        <p className="text-[11px] text-muted">
                          {item.size ? `Size ${item.size}` : 'Free Size'} &times; {item.quantity}
                        </p>
                      </div>
                      <span className="text-xs sm:text-sm font-bold text-price tabular-nums shrink-0">
                        {formatINR(unitPrice * item.quantity)}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Totals */}
              <div className="space-y-2.5 text-sm pb-4 border-b border-border">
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
                    data-testid="checkout-shipping-value"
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
                <span data-testid="checkout-total" className="text-price tabular-nums">
                  {formatINR(estimatedTotal)}
                </span>
              </div>

              <div className="space-y-2 pt-1 text-xs text-muted">
                <p className="flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-gold-dark shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Final totals are verified securely on our server when you confirm your order.
                  </span>
                </p>
                <p className="flex items-start gap-2">
                  <Info className="w-4 h-4 text-gold-dark shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    All over India delivery &middot; Per-category delivery charges apply &middot;
                    UPI Only &amp; No COD.
                  </span>
                </p>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
