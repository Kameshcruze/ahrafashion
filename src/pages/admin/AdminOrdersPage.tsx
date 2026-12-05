import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Loader2,
  MapPin,
  MessageCircle,
  Phone,
  Save,
  Search,
  Send,
  X,
} from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { useToast } from '../../context/ToastContext';
import {
  adminGetAllSettings,
  adminGetOrder,
  adminListOrders,
  adminUpdateOrderStatus,
  type AdminOrderDetail,
  type AdminOrderListItem,
} from '../../lib/adminApi';
import type { OrderStatus, PaymentStatus } from '../../types/database';
import { formatINR } from '../../utils/cart';
import {
  buildCustomerStatusWhatsAppUrl,
  buildSendUpiDetailsWhatsAppUrl,
} from '../../utils/adminHelpers';
import { OrderStatusBadge, PaymentStatusBadge } from '../../components/admin/AdminStatusBadge';
import { StorageImage } from '../../components/ui/StorageImage';

const ALL_STATUSES: OrderStatus[] = [
  'Pending Payment',
  'Confirmed',
  'Processing',
  'Shipped',
  'Delivered',
  'Cancelled',
];

const PAGE_SIZE = 10;

export function AdminOrdersPage() {
  const { token } = useAdminAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [search, setSearch] = useState(searchParams.get('order') ?? '');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [page, setPage] = useState(1);

  const [orders, setOrders] = useState<AdminOrderListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [upiId, setUpiId] = useState('ahrafashion@okicici');

  // Detail Drawer state
  const [selectedOrder, setSelectedOrder] = useState<AdminOrderDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [editStatus, setEditStatus] = useState<OrderStatus>('Pending Payment');
  const [editPaymentStatus, setEditPaymentStatus] = useState<PaymentStatus>('Unpaid');
  const [editUpiRef, setEditUpiRef] = useState('');
  const [editTracking, setEditTracking] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const loadOrders = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await adminListOrders(token, {
        search,
        status: statusFilter,
        limit: PAGE_SIZE,
        offset: (page - 1) * PAGE_SIZE,
      });
      setOrders(res.orders ?? []);
      setTotal(res.total ?? 0);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Failed to load orders',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setLoading(false);
    }
  }, [token, search, statusFilter, page, showToast]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    if (!token) return;
    adminGetAllSettings(token)
      .then((s) => {
        if (s.upi_id) setUpiId(s.upi_id);
      })
      .catch(() => {});
  }, [token]);

  const openOrderDetail = useCallback(
    async (orderId: string) => {
      if (!token) return;
      setDetailLoading(true);
      try {
        const detail = await adminGetOrder(token, orderId);
        setSelectedOrder(detail);
        setEditStatus(detail.status);
        setEditPaymentStatus(detail.payment_status);
        setEditUpiRef(detail.upi_reference ?? '');
        setEditTracking(detail.tracking_number ?? '');
        setEditNotes(detail.notes ?? '');
      } catch (err) {
        showToast({
          type: 'error',
          title: 'Could not open order',
          description: err instanceof Error ? err.message : 'Order not found.',
        });
      } finally {
        setDetailLoading(false);
      }
    },
    [token, showToast],
  );

  const autoOpenedCodeRef = useRef<string | null>(null);

  const closeOrderDetail = useCallback(() => {
    setSelectedOrder(null);
    setDetailLoading(false);
    if (searchParams.has('order')) {
      const next = new URLSearchParams(searchParams);
      next.delete('order');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  // Auto-open order once if ?order=CODE was passed from Notification Bell or Dashboard
  useEffect(() => {
    const codeParam = searchParams.get('order');
    if (!codeParam) {
      autoOpenedCodeRef.current = null;
      return;
    }
    if (autoOpenedCodeRef.current === codeParam) return;
    if (orders.length > 0) {
      const match = orders.find((o) => o.order_code.toLowerCase() === codeParam.toLowerCase());
      if (match) {
        autoOpenedCodeRef.current = codeParam;
        void openOrderDetail(match.id);
      }
    }
  }, [searchParams, orders, openOrderDetail]);

  // Allow closing the order drawer with the Escape key
  useEffect(() => {
    if (!selectedOrder && !detailLoading) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) {
        closeOrderDetail();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [selectedOrder, detailLoading, saving, closeOrderDetail]);

  const handleSaveOrder = async () => {
    if (!token || !selectedOrder) return;
    setSaving(true);
    try {
      const updated = await adminUpdateOrderStatus(token, {
        orderId: selectedOrder.id,
        status: editStatus,
        paymentStatus: editPaymentStatus,
        upiReference: editUpiRef.trim() || null,
        trackingNumber: editTracking.trim() || null,
        notes: editNotes.trim() || null,
      });
      setSelectedOrder(updated);
      showToast({
        type: 'success',
        title: `Order ${updated.order_code} updated`,
        description: `Status: ${updated.status} · Payment: ${updated.payment_status}`,
      });
      void loadOrders();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Update failed',
        description: err instanceof Error ? err.message : 'Unable to save order changes.',
      });
    } finally {
      setSaving(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl font-medium text-espresso">
          Orders Management
        </h1>
        <p className="text-xs sm:text-sm text-muted">
          Search orders, verify UPI payments, add tracking numbers, and message customers on WhatsApp.
        </p>
      </div>

      {/* Filters & Search Bar */}
      <div className="bg-card border border-border rounded-[6px] p-4 shadow-[var(--shadow-card)] flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search
            className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
              if (searchParams.has('order')) {
                searchParams.delete('order');
                setSearchParams(searchParams, { replace: true });
              }
            }}
            placeholder="Search by Order ID (e.g. AHRA258746), customer name, or 10-digit mobile…"
            aria-label="Search orders"
            className="w-full h-10 pl-10 pr-4 bg-cream/70 border border-border rounded-[4px] text-xs sm:text-sm text-espresso focus:border-gold"
          />
        </div>

        <select
          aria-label="Filter by order status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="h-10 px-3.5 bg-cream/70 border border-border rounded-[4px] text-xs font-bold text-espresso focus:border-gold"
        >
          <option value="All">All Statuses</option>
          {ALL_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      </div>

      {/* Orders Table */}
      <div className="bg-card border border-border rounded-[6px] shadow-[var(--shadow-card)] overflow-hidden">
        {loading ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-12 bg-cream/80 rounded-[4px] animate-pulse" />
            ))}
          </div>
        ) : orders.length === 0 ? (
          <div className="p-10 text-center text-sm text-muted">
            No orders matched your current search or filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-beige border-b border-border text-[11px] uppercase tracking-wider text-muted">
                  <th className="py-3 px-4 font-bold">Order ID</th>
                  <th className="py-3 px-4 font-bold">Date</th>
                  <th className="py-3 px-4 font-bold">Customer</th>
                  <th className="py-3 px-4 font-bold">Location</th>
                  <th className="py-3 px-4 font-bold">Total</th>
                  <th className="py-3 px-4 font-bold">UPI Payment</th>
                  <th className="py-3 px-4 font-bold">Status</th>
                  <th className="py-3 px-4 font-bold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {orders.map((ord) => (
                  <tr key={ord.id} className="hover:bg-surface-soft transition-colors">
                    <td className="py-3 px-4 font-bold text-espresso">{ord.order_code}</td>
                    <td className="py-3 px-4 text-muted whitespace-nowrap">
                      {new Date(ord.created_at).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-bold text-espresso">{ord.customer_name}</p>
                      <p className="text-[11px] text-muted tabular-nums">+91 {ord.phone}</p>
                    </td>
                    <td className="py-3 px-4 text-muted">
                      {ord.city}, {ord.state}
                    </td>
                    <td className="py-3 px-4 font-bold text-price tabular-nums">
                      {formatINR(ord.total)}
                    </td>
                    <td className="py-3 px-4">
                      <PaymentStatusBadge status={ord.payment_status} />
                    </td>
                    <td className="py-3 px-4">
                      <OrderStatusBadge status={ord.status} />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => openOrderDetail(ord.id)}
                        className="px-3 py-1.5 rounded-[4px] bg-cream border border-border text-xs font-bold text-primary hover:border-gold"
                      >
                        Manage
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {total > 0 && (
          <div className="px-4 py-3 border-t border-border bg-cream/40 flex items-center justify-between text-xs">
            <span className="text-muted">
              Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} of {total} orders
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                aria-label="Previous page"
                className="p-1.5 rounded-[4px] border border-border bg-card text-espresso disabled:opacity-40 hover:border-gold"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-2.5 font-bold text-espresso tabular-nums">
                {page} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                aria-label="Next page"
                className="p-1.5 rounded-[4px] border border-border bg-card text-espresso disabled:opacity-40 hover:border-gold"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Order Detail Slide-Over Panel */}
      {(selectedOrder || detailLoading) && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="order-detail-heading"
          className="fixed inset-0 z-50 flex justify-end"
        >
          <div
            onClick={() => !saving && closeOrderDetail()}
            className="fixed inset-0 bg-black/50"
            aria-hidden="true"
          />

          <div className="relative z-10 w-full max-w-xl bg-card h-full overflow-y-auto shadow-2xl border-l border-border flex flex-col">
            {detailLoading || !selectedOrder ? (
              <div className="flex-1 flex items-center justify-center p-8">
                <Loader2 className="w-6 h-6 text-gold-dark animate-spin" />
              </div>
            ) : (
              <>
                <div className="sticky top-0 z-10 bg-admin-sidebar text-white px-6 py-4 flex items-center justify-between gap-3">
                  <div>
                    <h2 id="order-detail-heading" className="font-serif text-2xl font-medium">
                      Order {selectedOrder.order_code}
                    </h2>
                    <p className="text-xs text-[#BDBDBD]">
                      Placed on {new Date(selectedOrder.created_at).toLocaleString('en-IN')}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={closeOrderDetail}
                    aria-label="Close order details"
                    className="p-2 text-[#BDBDBD] hover:text-white disabled:opacity-50"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="p-6 space-y-6 flex-1">
                  {/* WhatsApp Quick Actions */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <a
                      href={buildCustomerStatusWhatsAppUrl({
                        customerPhone: selectedOrder.phone,
                        customerName: selectedOrder.customer_name,
                        orderCode: selectedOrder.order_code,
                        status: editStatus,
                        trackingNumber: editTracking,
                      })}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3.5 py-2.5 rounded-[4px] bg-success text-white text-xs font-bold inline-flex items-center justify-center gap-2 hover:opacity-90"
                    >
                      <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Message Customer on WhatsApp</span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    </a>

                    <a
                      href={buildSendUpiDetailsWhatsAppUrl({
                        customerPhone: selectedOrder.phone,
                        customerName: selectedOrder.customer_name,
                        orderCode: selectedOrder.order_code,
                        total: selectedOrder.total,
                        upiId,
                      })}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3.5 py-2.5 rounded-[4px] bg-gold-dark text-cream text-xs font-bold inline-flex items-center justify-center gap-2 hover:opacity-90"
                    >
                      <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Send UPI Details</span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    </a>
                  </div>

                  {/* Customer & Shipping Address */}
                  <div className="bg-cream/60 border border-border rounded-[6px] p-4 space-y-2 text-xs">
                    <p className="font-bold uppercase tracking-[0.08em] text-muted text-[11px]">
                      Customer &amp; Delivery Address
                    </p>
                    <p className="text-sm font-bold text-espresso">{selectedOrder.customer_name}</p>
                    <p className="text-espresso inline-flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-gold-dark" aria-hidden="true" />
                      <span>+91 {selectedOrder.phone}</span>
                      <span className="text-muted">· {selectedOrder.email}</span>
                    </p>
                    <p className="text-muted inline-flex items-start gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-gold-dark mt-0.5 shrink-0" aria-hidden="true" />
                      <span>
                        {selectedOrder.address}, {selectedOrder.city}, {selectedOrder.state} –{' '}
                        {selectedOrder.pincode}
                      </span>
                    </p>
                  </div>

                  {/* Ordered Items */}
                  <div className="space-y-2.5">
                    <p className="text-xs font-bold uppercase tracking-[0.08em] text-muted">
                      Ordered Items ({selectedOrder.items.length})
                    </p>
                    <ul className="divide-y divide-border/70 border border-border rounded-[6px] overflow-hidden bg-cream/40">
                      {selectedOrder.items.map((item) => (
                        <li key={item.id} className="p-3 flex items-center gap-3">
                          <div className="w-12 h-14 rounded-[4px] overflow-hidden bg-cream border border-border shrink-0">
                            <StorageImage
                              storagePath={item.image_path_snapshot}
                              alt={item.name_snapshot}
                              fallbackLabel="Item"
                              loading="lazy"
                            />
                          </div>
                          <div className="flex-1 min-w-0 text-xs">
                            <p className="font-bold text-espresso truncate">{item.name_snapshot}</p>
                            <p className="text-muted">
                              SKU: {item.sku_snapshot} · Size: {item.size} · Qty: {item.qty}
                            </p>
                          </div>
                          <span className="text-xs font-bold text-price tabular-nums shrink-0">
                            {formatINR(item.unit_price * item.qty)}
                          </span>
                        </li>
                      ))}
                    </ul>

                    {/* Totals */}
                    <div className="bg-surface-soft border border-border rounded-[6px] p-3.5 text-xs space-y-1.5">
                      <div className="flex justify-between text-muted">
                        <span>Subtotal</span>
                        <span className="font-bold text-price tabular-nums">{formatINR(selectedOrder.subtotal)}</span>
                      </div>
                      {selectedOrder.discount > 0 && (
                        <div className="flex justify-between text-success">
                          <span>
                            Discount {selectedOrder.coupon_code ? `(${selectedOrder.coupon_code})` : ''}
                          </span>
                          <span className="tabular-nums">-{formatINR(selectedOrder.discount)}</span>
                        </div>
                      )}
                      <div className="flex justify-between text-muted">
                        <span>Shipping ({selectedOrder.state})</span>
                        <span className={selectedOrder.shipping === 0 ? 'text-success font-bold tabular-nums' : 'text-price font-bold tabular-nums'}>
                          {selectedOrder.shipping === 0 ? 'Free' : formatINR(selectedOrder.shipping)}
                        </span>
                      </div>
                      <div className="pt-2 border-t border-border flex justify-between text-sm font-bold text-espresso">
                        <span>Total (UPI Only)</span>
                        <span className="text-price tabular-nums">{formatINR(selectedOrder.total)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Update Status, UPI Reference & Tracking */}
                  <div className="space-y-4 pt-2 border-t border-border">
                    <p className="text-xs font-bold uppercase tracking-[0.08em] text-espresso">
                      Update Order &amp; Fulfillment
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="ord-status-select" className="block text-xs font-bold text-espresso mb-1">
                          Order Status
                        </label>
                        <select
                          id="ord-status-select"
                          value={editStatus}
                          onChange={(e) => setEditStatus(e.target.value as OrderStatus)}
                          className="w-full h-10 px-3 bg-cream border border-border rounded-[4px] text-xs font-bold text-espresso focus:border-gold"
                        >
                          {ALL_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label htmlFor="ord-payment-select" className="block text-xs font-bold text-espresso mb-1">
                          UPI Payment Status
                        </label>
                        <select
                          id="ord-payment-select"
                          value={editPaymentStatus}
                          onChange={(e) => setEditPaymentStatus(e.target.value as PaymentStatus)}
                          className="w-full h-10 px-3 bg-cream border border-border rounded-[4px] text-xs font-bold text-espresso focus:border-gold"
                        >
                          <option value="Unpaid">Unpaid</option>
                          <option value="Paid">Paid</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="ord-upi-ref" className="block text-xs font-bold text-espresso mb-1">
                          UPI Reference / UTR Number
                        </label>
                        <input
                          id="ord-upi-ref"
                          type="text"
                          value={editUpiRef}
                          onChange={(e) => setEditUpiRef(e.target.value)}
                          placeholder="e.g. UTR432198765401"
                          className="w-full h-10 px-3 bg-cream border border-border rounded-[4px] text-xs text-espresso focus:border-gold"
                        />
                      </div>

                      <div>
                        <label htmlFor="ord-tracking" className="block text-xs font-bold text-espresso mb-1">
                          Courier Tracking Number
                        </label>
                        <input
                          id="ord-tracking"
                          type="text"
                          value={editTracking}
                          onChange={(e) => setEditTracking(e.target.value)}
                          placeholder="e.g. DTDC88451209IN"
                          className="w-full h-10 px-3 bg-cream border border-border rounded-[4px] text-xs text-espresso focus:border-gold"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="ord-notes" className="block text-xs font-bold text-espresso mb-1">
                        Internal Notes
                      </label>
                      <textarea
                        id="ord-notes"
                        rows={2}
                        value={editNotes}
                        onChange={(e) => setEditNotes(e.target.value)}
                        placeholder="Add dispatch notes or WhatsApp conversation remarks…"
                        className="w-full p-3 bg-cream border border-border rounded-[4px] text-xs text-espresso focus:border-gold"
                      />
                    </div>

                    <p className="text-[11px] text-muted">
                      Stock is automatically deducted once when an order is marked{' '}
                      <strong>Confirmed</strong> + <strong>Paid</strong>, and restored if later cancelled.
                    </p>
                  </div>
                </div>

                <div className="sticky bottom-0 bg-card border-t border-border px-6 py-4 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={closeOrderDetail}
                    className="px-4 py-2.5 bg-cream border border-border rounded-[4px] text-xs font-bold text-espresso hover:border-gold"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSaveOrder}
                    className="px-5 py-2.5 bg-primary text-cream rounded-[4px] text-xs font-bold uppercase tracking-[0.08em] hover:bg-chocolate disabled:opacity-60 inline-flex items-center gap-1.5"
                  >
                    {saving ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Save className="w-4 h-4" aria-hidden="true" />
                    )}
                    <span>Save Order Updates</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
