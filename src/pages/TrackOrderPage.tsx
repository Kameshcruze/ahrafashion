import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ChevronRight,
  PackageSearch,
  CheckCircle2,
  Clock,
  Truck,
  XCircle,
  Loader2,
} from 'lucide-react';
import { trackCustomerOrder } from '../lib/storefrontApi';
import { isValidIndianPhone } from '../lib/adminUploadValidation';
import { formatINR } from '../utils/cart';
import type { OrderStatus, TrackOrderResult } from '../types/database';
import { StorageImage } from '../components/ui/StorageImage';
import { TrustStrip } from '../components/layout/TrustStrip';

const STATUS_STEPS: OrderStatus[] = [
  'Pending Payment',
  'Confirmed',
  'Processing',
  'Shipped',
  'Delivered',
];

export function TrackOrderPage() {
  const [searchParams] = useSearchParams();
  const [orderCode, setOrderCode] = useState(() => (searchParams.get('code') ?? '').toUpperCase());
  const [phone, setPhone] = useState(() => searchParams.get('phone') ?? '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [order, setOrder] = useState<TrackOrderResult | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  const runLookup = async (rawCode: string, rawPhone: string) => {
    setError('');
    setOrder(null);

    const trimmedCode = rawCode.trim().toUpperCase();
    if (!/^AHRA[0-9]{5,6}$/.test(trimmedCode)) {
      setError('Please enter a valid Order ID (for example: AHRA258740).');
      return;
    }

    if (!isValidIndianPhone(rawPhone)) {
      setError('Please enter the 10-digit mobile number used during checkout.');
      return;
    }

    setLoading(true);
    setHasSearched(true);
    try {
      const result = await trackCustomerOrder(trimmedCode, rawPhone);
      setOrder(result);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to look up your order right now. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const initialCode = searchParams.get('code');
    const initialPhone = searchParams.get('phone');
    if (initialCode && initialPhone) {
      void runLookup(initialCode, initialPhone);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleTrack = async (event: FormEvent) => {
    event.preventDefault();
    await runLookup(orderCode, phone);
  };

  const activeStepIndex = order ? STATUS_STEPS.indexOf(order.status) : -1;

  return (
    <div className="bg-cream min-h-[70vh]">
      <div className="max-w-[960px] mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-10">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-muted mb-5">
          <Link to="/" className="hover:text-gold-dark transition-colors">
            Home
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-gold/70" aria-hidden="true" />
          <span className="text-espresso font-bold">Track Order</span>
        </nav>

        <div className="text-center max-w-xl mx-auto">
          <PackageSearch className="w-9 h-9 text-gold-dark mx-auto mb-2.5" strokeWidth={1.5} aria-hidden="true" />
          <h1 className="font-serif text-[34px] sm:text-[42px] font-medium text-espresso leading-tight">
            Track Your Order
          </h1>
          <p className="mt-2 text-sm text-muted leading-relaxed">
            Enter your AHRA Order ID and the 10-digit mobile number used at checkout to check live
            payment confirmation and dispatch progress.
          </p>
        </div>

        {/* Lookup Form */}
        <form
          onSubmit={handleTrack}
          className="mt-8 bg-card border border-border rounded-[6px] p-6 sm:p-8 shadow-[var(--shadow-card)]"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="track-order-id" className="block text-xs font-bold text-espresso mb-1.5">
                Order ID *
              </label>
              <input
                id="track-order-id"
                type="text"
                value={orderCode}
                onChange={(e) => setOrderCode(e.target.value)}
                placeholder="e.g. AHRA258740"
                className="w-full h-11 px-3.5 bg-cream/70 border border-border rounded-[4px] text-sm text-espresso placeholder:text-muted focus:border-gold uppercase"
              />
            </div>

            <div>
              <label htmlFor="track-phone" className="block text-xs font-bold text-espresso mb-1.5">
                Mobile Number (10 digits) *
              </label>
              <input
                id="track-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="e.g. 9585262522"
                className="w-full h-11 px-3.5 bg-cream/70 border border-border rounded-[4px] text-sm text-espresso placeholder:text-muted focus:border-gold"
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="mt-3 text-xs font-bold text-error">
              {error}
            </p>
          )}

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-muted">
              Both Order ID and phone number must match to view order details.
            </p>
            <button
              type="submit"
              disabled={loading}
              className="px-7 h-11 bg-primary text-cream text-sm font-bold rounded-[4px] hover:bg-chocolate disabled:opacity-60 inline-flex items-center gap-2 transition-colors"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              <span>{loading ? 'Searching…' : 'Track Order'}</span>
            </button>
          </div>
        </form>

        {/* Empty / Not Found State */}
        {!loading && hasSearched && !order && !error && (
          <div className="mt-6 bg-card border border-border rounded-[6px] p-8 text-center shadow-[var(--shadow-card)]">
            <Clock className="w-8 h-8 text-gold mx-auto mb-2.5" aria-hidden="true" />
            <h2 className="font-serif text-2xl font-medium text-espresso">No Matching Order Found</h2>
            <p className="mt-1.5 text-sm text-muted max-w-md mx-auto">
              Please double-check your Order ID and 10-digit mobile number, or contact us at{' '}
              <a href="mailto:ahrafancy@gmail.com" className="font-bold text-primary underline">
                ahrafancy@gmail.com
              </a>
              .
            </p>
          </div>
        )}

        {/* Order Details & Status Timeline */}
        {order && (
          <div className="mt-8 bg-card border border-border rounded-[6px] p-6 sm:p-8 shadow-[var(--shadow-card)] space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-border">
              <div>
                <p className="text-xs text-muted uppercase tracking-wider">Order Reference</p>
                <h2 className="font-serif text-3xl font-semibold text-espresso mt-0.5 tabular-nums">
                  {order.order_code}
                </h2>
                <p className="text-xs text-muted mt-1">
                  Placed for <span className="font-bold text-espresso">{order.customer_name}</span> ·{' '}
                  {order.city}, {order.state} – {order.pincode}
                </p>
              </div>
              <div className="text-left sm:text-right text-xs space-y-1">
                <p>
                  <span className="text-muted">Payment: </span>
                  <span className="font-bold text-espresso">
                    {order.payment_method} ({order.payment_status})
                  </span>
                </p>
                {order.tracking_number && (
                  <p>
                    <span className="text-muted">Tracking ID: </span>
                    <span className="font-bold text-primary tabular-nums">
                      {order.tracking_number}
                    </span>
                  </p>
                )}
              </div>
            </div>

            {/* Status Timeline */}
            {order.status === 'Cancelled' ? (
              <div className="flex items-center gap-3 p-4 rounded-[4px] bg-error-bg border border-error/25 text-error text-sm font-bold">
                <XCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>This order has been cancelled.</span>
              </div>
            ) : (
              <div>
                <h3 className="text-xs font-bold uppercase tracking-[0.12em] text-muted mb-4">
                  Order Status Timeline
                </h3>
                <ol className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                  {STATUS_STEPS.map((step, index) => {
                    const completed = index <= activeStepIndex;
                    const current = index === activeStepIndex;
                    return (
                      <li
                        key={step}
                        className={`relative p-3.5 rounded-[4px] border text-left sm:text-center transition-colors ${
                          current
                            ? 'bg-beige border-gold text-espresso'
                            : completed
                              ? 'bg-cream/80 border-success/40 text-espresso'
                              : 'bg-card border-border/70 text-muted'
                        }`}
                      >
                        <div className="flex sm:flex-col items-center gap-2">
                          {completed ? (
                            <CheckCircle2
                              className={`w-4 h-4 shrink-0 ${
                                current ? 'text-gold-dark' : 'text-success'
                              }`}
                              aria-hidden="true"
                            />
                          ) : (
                            <Truck className="w-4 h-4 shrink-0 text-muted/50" aria-hidden="true" />
                          )}
                          <span className={`text-xs ${completed ? 'font-bold' : 'font-normal'}`}>
                            {step}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </div>
            )}

            {/* Itemized Receipt */}
            <div className="pt-4 border-t border-border">
              <h3 className="text-xs font-bold uppercase tracking-[0.12em] text-muted mb-3">
                Items Ordered
              </h3>
              <ul className="divide-y divide-border">
                {order.items.map((item) => (
                  <li key={item.id} className="py-3 flex items-center gap-4">
                    <div className="w-14 h-16 rounded-[4px] overflow-hidden border border-border/70 shrink-0">
                      <StorageImage
                        storagePath={item.image_path_snapshot}
                        alt={item.name_snapshot}
                        fallbackLabel={item.name_snapshot}
                        loading="lazy"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-espresso truncate">
                        {item.name_snapshot}
                      </p>
                      <p className="text-xs text-muted">
                        {item.size ? `Size: ${item.size} · ` : ''}Qty: {item.qty}
                      </p>
                    </div>
                    <p className="text-sm font-bold text-price tabular-nums">
                      {formatINR(item.unit_price * item.qty)}
                    </p>
                  </li>
                ))}
              </ul>

              <div className="mt-4 pt-4 border-t border-border space-y-1.5 text-sm max-w-xs ml-auto tabular-nums">
                <div className="flex justify-between text-muted">
                  <span>Subtotal</span>
                  <span className="font-bold text-price">{formatINR(order.subtotal)}</span>
                </div>
                {order.discount > 0 && (
                  <div className="flex justify-between text-success">
                    <span>Discount</span>
                    <span>−{formatINR(order.discount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-muted">
                  <span>Shipping</span>
                  <span className={order.shipping === 0 ? 'text-success font-bold' : 'text-price font-bold'}>
                    {order.shipping === 0 ? 'Free' : formatINR(order.shipping)}
                  </span>
                </div>
                <div className="flex justify-between font-bold text-base text-espresso pt-2 border-t border-border">
                  <span>Total</span>
                  <span className="text-price">{formatINR(order.total)}</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <TrustStrip className="mt-10" />
    </div>
  );
}
