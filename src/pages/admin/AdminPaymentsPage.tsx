import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Loader2, QrCode, Save, ShieldCheck } from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { useToast } from '../../context/ToastContext';
import {
  adminGetAllSettings,
  adminListOrders,
  adminUpdateOrderStatus,
  adminUpdateSetting,
  type AdminOrderListItem,
} from '../../lib/adminApi';
import { formatINR } from '../../utils/cart';
import { OrderStatusBadge, PaymentStatusBadge } from '../../components/admin/AdminStatusBadge';
import { ImageUploader, type UploadedImageItem } from '../../components/admin/ImageUploader';

export function AdminPaymentsPage() {
  const { token } = useAdminAuth();
  const { showToast } = useToast();

  const [orders, setOrders] = useState<AdminOrderListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [upiId, setUpiId] = useState('');
  const [qrImages, setQrImages] = useState<UploadedImageItem[]>([]);
  const [savingSettings, setSavingSettings] = useState(false);

  // Inline mark-paid state
  const [upiRefDrafts, setUpiRefDrafts] = useState<Record<string, string>>({});
  const [markingId, setMarkingId] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [ordersRes, settings] = await Promise.all([
        adminListOrders(token, { limit: 50, offset: 0 }),
        adminGetAllSettings(token),
      ]);
      setOrders(ordersRes.orders ?? []);
      setUpiId(settings.upi_id || '');
      if (settings.upi_qr_media_id && (settings.upi_qr_storage_path || settings.upi_qr_preview_url)) {
        setQrImages([
          {
            media_id: settings.upi_qr_media_id,
            storage_path: settings.upi_qr_storage_path || 'settings/upi-qr.webp',
            thumb_path: null,
            is_main: true,
            preview_url: settings.upi_qr_preview_url ?? null,
          },
        ]);
      } else {
        setQrImages([]);
      }
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Failed to load UPI payments',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setLoading(false);
    }
  }, [token, showToast]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleMarkPaid = async (ord: AdminOrderListItem) => {
    if (!token) return;
    const refVal = (upiRefDrafts[ord.id] ?? ord.upi_reference ?? '').trim();
    if (!refVal) {
      showToast({
        type: 'error',
        title: 'UPI Reference Required',
        description: 'Enter the UTR / UPI transaction reference before marking as Paid.',
      });
      return;
    }

    setMarkingId(ord.id);
    try {
      await adminUpdateOrderStatus(token, {
        orderId: ord.id,
        status: ord.status === 'Pending Payment' ? 'Confirmed' : ord.status,
        paymentStatus: 'Paid',
        upiReference: refVal,
      });
      showToast({
        type: 'success',
        title: `Payment verified for ${ord.order_code}`,
        description: `UPI Ref: ${refVal} · Order confirmed & stock updated.`,
      });
      void loadAll();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Verification failed',
        description: err instanceof Error ? err.message : 'Unable to mark order paid.',
      });
    } finally {
      setMarkingId(null);
    }
  };

  const handleSaveUpiSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSavingSettings(true);
    try {
      await Promise.all([
        adminUpdateSetting(token, 'upi_id', upiId.trim()),
        adminUpdateSetting(token, 'upi_qr_media_id', qrImages[0]?.media_id ?? null),
        adminUpdateSetting(token, 'upi_enabled', true),
        adminUpdateSetting(token, 'cod_enabled', false),
      ]);
      showToast({
        type: 'success',
        title: 'UPI settings saved',
        description: 'UPI ID and QR image are updated for admin WhatsApp templates.',
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Could not save UPI settings.',
      });
    } finally {
      setSavingSettings(false);
    }
  };

  const totalCollected = orders
    .filter((o) => o.payment_status === 'Paid' && o.status !== 'Cancelled')
    .reduce((sum, o) => sum + o.total, 0);
  const totalPending = orders
    .filter((o) => o.payment_status === 'Unpaid' && o.status !== 'Cancelled')
    .reduce((sum, o) => sum + o.total, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl font-medium text-espresso">
          Payments (UPI Only)
        </h1>
        <p className="text-xs sm:text-sm text-muted">
          Verify incoming WhatsApp UPI transfers, log UTR numbers, and maintain your store UPI ID &amp; QR code.
        </p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-card border border-border rounded-[6px] p-5 shadow-[var(--shadow-card)]">
          <p className="text-xs font-bold uppercase tracking-[0.08em] text-muted">Verified UPI Collected</p>
          <p className="mt-1.5 font-serif text-3xl font-semibold text-success tabular-nums">
            {formatINR(totalCollected)}
          </p>
        </div>
        <div className="bg-card border border-border rounded-[6px] p-5 shadow-[var(--shadow-card)]">
          <p className="text-xs font-bold uppercase tracking-[0.08em] text-muted">Awaiting UPI Confirmation</p>
          <p className="mt-1.5 font-serif text-3xl font-semibold text-gold-dark tabular-nums">
            {formatINR(totalPending)}
          </p>
        </div>
        <div className="bg-card border border-gold/40 rounded-[6px] p-5 shadow-[var(--shadow-card)] flex items-center gap-3">
          <ShieldCheck className="w-8 h-8 text-gold-dark shrink-0" aria-hidden="true" />
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.08em] text-espresso">
              UPI Only · No COD
            </p>
            <p className="text-xs text-muted mt-0.5">
              Cash on Delivery is permanently disabled across checkout and order RPCs.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* UPI Orders Verification Table */}
        <section className="lg:col-span-2 bg-card border border-border rounded-[6px] shadow-[var(--shadow-card)] overflow-hidden">
          <div className="px-5 py-4 border-b border-border">
            <h2 className="font-serif text-xl font-semibold text-espresso">UPI Payment Ledger</h2>
            <p className="text-xs text-muted">
              Enter the UTR / UPI Reference from WhatsApp and click Mark Payment Received to confirm the order.
            </p>
          </div>

          {loading ? (
            <div className="p-8 space-y-3">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-12 bg-cream/80 rounded-[4px] animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-cream/80 border-b border-border text-[11px] uppercase tracking-wider text-muted">
                    <th className="py-3 px-4 font-bold">Order</th>
                    <th className="py-3 px-3 font-bold">Customer</th>
                    <th className="py-3 px-3 font-bold">Amount</th>
                    <th className="py-3 px-3 font-bold">Payment</th>
                    <th className="py-3 px-4 font-bold">UPI Ref / Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {orders.map((ord) => {
                    const isPaid = ord.payment_status === 'Paid';
                    const isMarking = markingId === ord.id;
                    return (
                      <tr key={ord.id} className="hover:bg-cream/40">
                        <td className="py-3 px-4">
                          <p className="font-bold text-espresso">{ord.order_code}</p>
                          <div className="mt-1">
                            <OrderStatusBadge status={ord.status} />
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <p className="font-bold text-espresso">{ord.customer_name}</p>
                          <p className="text-[11px] text-muted tabular-nums">+91 {ord.phone}</p>
                        </td>
                        <td className="py-3 px-3 font-bold text-espresso tabular-nums">
                          {formatINR(ord.total)}
                        </td>
                        <td className="py-3 px-3">
                          <PaymentStatusBadge status={ord.payment_status} />
                        </td>
                        <td className="py-3 px-4">
                          {isPaid ? (
                            <span className="font-mono text-[11px] text-success font-bold">
                              {ord.upi_reference || 'Verified'}
                            </span>
                          ) : ord.status === 'Cancelled' ? (
                            <span className="text-[11px] text-muted">Order cancelled</span>
                          ) : (
                            <div className="flex flex-col sm:flex-row gap-1.5">
                              <input
                                type="text"
                                value={upiRefDrafts[ord.id] ?? ord.upi_reference ?? ''}
                                onChange={(e) =>
                                  setUpiRefDrafts((prev) => ({ ...prev, [ord.id]: e.target.value }))
                                }
                                placeholder="UTR / UPI Ref…"
                                aria-label={`UPI reference for ${ord.order_code}`}
                                className="h-8 px-2.5 bg-cream border border-border rounded-[4px] text-xs text-espresso w-36 focus:border-gold"
                              />
                              <button
                                type="button"
                                disabled={isMarking}
                                onClick={() => handleMarkPaid(ord)}
                                className="h-8 px-2.5 rounded-[4px] bg-success text-white text-[11px] font-bold hover:opacity-90 disabled:opacity-50 inline-flex items-center justify-center gap-1 whitespace-nowrap"
                              >
                                {isMarking ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                )}
                                <span>Mark Payment Received</span>
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* UPI ID & QR Configuration Card */}
        <form
          onSubmit={handleSaveUpiSettings}
          className="bg-card border border-border rounded-[6px] p-5 shadow-[var(--shadow-card)] space-y-4 h-fit"
        >
          <div className="flex items-center gap-2">
            <QrCode className="w-5 h-5 text-gold-dark" aria-hidden="true" />
            <h2 className="font-serif text-xl font-semibold text-espresso">UPI ID &amp; QR Setup</h2>
          </div>
          <p className="text-xs text-muted">
            Stored securely for admin WhatsApp payment templates. Never exposed publicly without your confirmation.
          </p>

          <div>
            <label htmlFor="admin-upi-id" className="block text-xs font-bold text-espresso mb-1">
              Merchant UPI ID
            </label>
            <input
              id="admin-upi-id"
              type="text"
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              placeholder="e.g. ahrafashion@okicici"
              className="w-full h-10 px-3 bg-cream/70 border border-border rounded-[4px] text-sm font-mono text-espresso focus:border-gold"
            />
          </div>

          <ImageUploader
            folder="settings"
            multiple={false}
            value={qrImages}
            onChange={setQrImages}
            label="Merchant UPI QR Code"
            helperText="Upload your UPI QR screenshot (auto-converted to WebP)."
          />

          <button
            type="submit"
            disabled={savingSettings}
            className="w-full h-10 bg-primary text-cream rounded-[4px] text-xs font-bold uppercase tracking-[0.1em] hover:bg-chocolate disabled:opacity-60 inline-flex items-center justify-center gap-1.5"
          >
            {savingSettings ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            <span>Save UPI Settings</span>
          </button>
        </form>
      </div>
    </div>
  );
}
