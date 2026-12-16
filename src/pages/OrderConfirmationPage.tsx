import { useMemo } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Ban,
  CheckCircle2,
  Globe,
  Info,
  Instagram,
  MessageCircle,
  PackageSearch,
  ShoppingBag,
  Smartphone,
  Truck,
} from 'lucide-react';
import { formatINR } from '../utils/cart';
import {
  DEFAULT_WHATSAPP_NUMBER,
  LAST_ORDER_CONFIRMATION_STORAGE_KEY,
  type ConfirmedOrderState,
} from '../utils/checkout';

function loadConfirmedOrder(
  routeState: unknown,
  orderIdParam?: string,
): ConfirmedOrderState | null {
  if (routeState && typeof routeState === 'object' && 'order' in routeState) {
    return routeState as ConfirmedOrderState;
  }
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(LAST_ORDER_CONFIRMATION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ConfirmedOrderState;
    if (!orderIdParam || parsed.order.order_code === orderIdParam) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function OrderConfirmationPage() {
  const { orderId } = useParams();
  const location = useLocation();

  const confirmation = useMemo(
    () => loadConfirmedOrder(location.state, orderId),
    [location.state, orderId],
  );

  const displayOrderCode = confirmation?.order.order_code ?? orderId ?? 'AHRA-ORDER';
  const fallbackWhatsappUrl = `https://wa.me/${DEFAULT_WHATSAPP_NUMBER}?text=${encodeURIComponent(
    `Hello Ahra Fashion 👋\nI'd like to confirm my order.\nOrder ID: ${displayOrderCode}\nPayment: UPI only. Please share the UPI details/QR.\nWebsite: www.ahrafashion.in`,
  )}`;
  const whatsappUrl = confirmation?.whatsappUrl ?? fallbackWhatsappUrl;
  const trackOrderLink = confirmation
    ? `/track-order?code=${encodeURIComponent(displayOrderCode)}&phone=${encodeURIComponent(confirmation.customer.phone)}`
    : '/track-order';

  return (
    <div className="bg-cream min-h-[75vh]">
      <div className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* LEFT / PRIMARY THANK YOU CARD (matching design1.2 & design1.3) */}
          <section className="lg:col-span-7 bg-card border border-border rounded-[6px] p-6 sm:p-10 shadow-[var(--shadow-soft)] text-center relative overflow-hidden">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(0,0,0,0.03),transparent_42%),radial-gradient(circle_at_bottom_left,rgba(0,0,0,0.02),transparent_42%)]"
            />

            <div className="relative z-10 max-w-lg mx-auto">
              <div className="w-16 h-16 rounded-full bg-cream border-2 border-gold mx-auto flex items-center justify-center mb-5 shadow-xs">
                <CheckCircle2 className="w-9 h-9 text-gold-dark" strokeWidth={1.6} aria-hidden="true" />
              </div>

              <h1 className="font-serif text-[32px] sm:text-[40px] font-medium text-espresso leading-tight">
                Thank You for Your Order!
              </h1>

              <p className="mt-3 text-sm sm:text-base text-espresso/85 leading-relaxed">
                Your order request has been sent. Please complete the UPI payment in WhatsApp to
                confirm it.
              </p>

              {/* Order ID Pill Box */}
              <div className="mt-6 inline-block w-full max-w-xs bg-cream border border-gold/60 rounded-[6px] px-5 py-3.5">
                <p className="text-[11px] uppercase tracking-[0.2em] text-muted font-bold">
                  Order ID
                </p>
                <p
                  data-testid="confirmed-order-code"
                  className="mt-0.5 font-sans text-xl font-bold tracking-wider text-espresso tabular-nums"
                >
                  {displayOrderCode}
                </p>
              </div>

              {/* Popup-blocked helper callout */}
              {confirmation?.whatsappBlocked && (
                <div
                  role="status"
                  className="mt-5 flex items-start gap-2.5 text-left bg-beige border border-gold/50 rounded-[4px] px-4 py-3 text-xs text-espresso"
                >
                  <AlertTriangle
                    className="w-4 h-4 text-gold-dark shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>
                    Your browser blocked the automatic WhatsApp window. Tap{' '}
                    <strong>Open WhatsApp Again</strong> below to send your pre-filled order
                    message and receive UPI payment details.
                  </span>
                </div>
              )}

              {/* Primary & Secondary Action Buttons */}
              <div className="mt-6 space-y-3">
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full h-12 inline-flex items-center justify-center gap-2 bg-primary text-cream text-sm font-bold rounded-[4px] hover:bg-chocolate transition-colors"
                >
                  <MessageCircle className="w-4 h-4" aria-hidden="true" />
                  <span>Open WhatsApp Again</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </a>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Link
                    to={trackOrderLink}
                    className="h-11 inline-flex items-center justify-center gap-2 bg-cream border border-gold text-espresso text-xs sm:text-sm font-bold rounded-[4px] hover:bg-beige transition-colors"
                  >
                    <PackageSearch className="w-4 h-4 text-gold-dark" aria-hidden="true" />
                    <span>Track Order</span>
                  </Link>
                  <Link
                    to="/collections"
                    className="h-11 inline-flex items-center justify-center gap-2 bg-card border border-border text-espresso text-xs sm:text-sm font-bold rounded-[4px] hover:border-gold transition-colors"
                  >
                    <ShoppingBag className="w-4 h-4 text-gold-dark" aria-hidden="true" />
                    <span>Continue Shopping</span>
                  </Link>
                </div>
              </div>

              {/* Confirmed Order Breakdown (server-returned totals) */}
              {confirmation && (
                <div className="mt-7 pt-6 border-t border-border text-left space-y-4">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-muted mb-2">
                      Order Summary
                    </p>
                    <div className="space-y-1.5 text-xs sm:text-sm">
                      {confirmation.items.map((item, index) => (
                        <div key={`${item.name}-${index}`} className="flex justify-between gap-2">
                          <span className="text-espresso/90 truncate">
                            {item.name}
                            {item.size ? ` (${item.size})` : ''} &times; {item.qty}
                          </span>
                          <span className="font-bold text-price tabular-nums shrink-0">
                            {formatINR(item.unitPrice * item.qty)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-surface-soft border border-border rounded-[4px] p-3.5 space-y-1.5 text-xs sm:text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted">Subtotal</span>
                      <span className="font-bold text-price tabular-nums">
                        {formatINR(confirmation.order.subtotal)}
                      </span>
                    </div>
                    {confirmation.order.discount > 0 && (
                      <div className="flex justify-between text-success">
                        <span>
                          Discount{confirmation.couponCode ? ` (${confirmation.couponCode})` : ''}
                        </span>
                        <span className="font-bold tabular-nums">
                          −{formatINR(confirmation.order.discount)}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span className="text-muted">Delivery Charges</span>
                      <span
                        className={`font-bold tabular-nums ${
                          confirmation.order.shipping <= 0 ? 'text-success' : 'text-price'
                        }`}
                      >
                        {confirmation.order.shipping <= 0
                          ? 'Free'
                          : formatINR(confirmation.order.shipping)}
                      </span>
                    </div>
                    <div className="pt-2 mt-1 border-t border-border flex justify-between text-sm sm:text-base font-bold text-espresso">
                      <span>Total Payable via UPI</span>
                      <span className="text-price tabular-nums">{formatINR(confirmation.order.total)}</span>
                    </div>
                  </div>

                  <p className="text-xs text-muted">
                    Delivering to <strong>{confirmation.customer.fullName}</strong> —{' '}
                    {confirmation.customer.address}, {confirmation.customer.city},{' '}
                    {confirmation.customer.state} - {confirmation.customer.pincode}
                  </p>
                </div>
              )}
            </div>
          </section>

          {/* RIGHT COLUMN: Delivery & Policies + More Information (matching design1.2) */}
          <aside className="lg:col-span-5 space-y-5">
            <div className="bg-card border border-border rounded-[6px] p-6 shadow-[var(--shadow-card)] space-y-4">
              <h2 className="font-serif text-2xl font-medium text-espresso pb-2.5 border-b border-border">
                Delivery &amp; Policies
              </h2>

              <div className="flex items-start gap-3">
                <Truck className="w-5 h-5 text-gold-dark shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-sm font-bold text-espresso">Delivery</p>
                  <ul className="mt-1 space-y-1 text-xs text-muted list-disc pl-4">
                    <li>All over India delivery available.</li>
                    <li>Delivery charges are calculated per item based on product category at checkout.</li>
                    <li>Orders are dispatched within 1–2 business days after UPI confirmation.</li>
                  </ul>
                </div>
              </div>

              <div className="flex items-start gap-3 pt-3 border-t border-border/70">
                <Ban className="w-5 h-5 text-gold-dark shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-sm font-bold text-espresso">Return &amp; Refund</p>
                  <p className="mt-1 text-xs text-muted">
                    Strict No Return and No Refund policy once an order is placed.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 pt-3 border-t border-border/70">
                <Smartphone className="w-5 h-5 text-gold-dark shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-sm font-bold text-espresso">Payment</p>
                  <p className="mt-1 text-xs text-muted">
                    UPI Only (No COD). Payment is confirmed on WhatsApp via UPI ID / QR.
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-card border border-border rounded-[6px] p-6 shadow-[var(--shadow-card)] space-y-4">
              <h2 className="font-serif text-2xl font-medium text-espresso flex items-center gap-2 pb-2.5 border-b border-border">
                <Info className="w-5 h-5 text-gold-dark" aria-hidden="true" />
                <span>More Information</span>
              </h2>
              <ul className="space-y-1.5 text-xs text-muted list-disc pl-4 leading-relaxed">
                <li>Orders are processed within 1–2 working days after UPI payment confirmation.</li>
                <li>Delivery time is usually 3–7 working days depending on your location.</li>
                <li>You will receive tracking details once your parcel is shipped.</li>
                <li>
                  For any queries, email{' '}
                  <a
                    href="mailto:ahrafancy@gmail.com"
                    className="text-espresso font-bold hover:text-gold-dark"
                  >
                    ahrafancy@gmail.com
                  </a>
                  .
                </li>
              </ul>

              <div className="pt-3 border-t border-border/70 grid grid-cols-2 gap-3 text-xs">
                <a
                  href="https://instagram.com/ahra_fashion"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 text-espresso hover:text-gold-dark transition-colors"
                >
                  <Instagram className="w-4 h-4 text-gold-dark shrink-0" aria-hidden="true" />
                  <span className="truncate font-bold">@ahra_fashion</span>
                </a>
                <a
                  href="https://www.ahrafashion.in"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 text-espresso hover:text-gold-dark transition-colors"
                >
                  <Globe className="w-4 h-4 text-gold-dark shrink-0" aria-hidden="true" />
                  <span className="truncate font-bold">www.ahrafashion.in</span>
                </a>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
