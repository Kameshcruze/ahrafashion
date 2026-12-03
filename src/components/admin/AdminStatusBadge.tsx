import type { OrderStatus, PaymentStatus } from '../../types/database';

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const styles: Record<OrderStatus, string> = {
    'Pending Payment': 'bg-beige text-gold-dark border border-gold/40',
    Confirmed: 'bg-success/15 text-success border border-success/30',
    Processing: 'bg-status-processing-bg text-status-processing-text border border-status-processing-text/20',
    Shipped: 'bg-status-shipped-bg text-status-shipped-text border border-status-shipped-text/20',
    Delivered: 'bg-success/15 text-success border border-success/30',
    Cancelled: 'bg-error/12 text-error border border-error/30',
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-[4px] text-[11px] font-bold whitespace-nowrap ${
        styles[status] ?? 'bg-beige text-espresso'
      }`}
    >
      {status}
    </span>
  );
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-[4px] text-[11px] font-bold whitespace-nowrap ${
        status === 'Paid'
          ? 'bg-success/15 text-success border border-success/30'
          : 'bg-error/10 text-error border border-error/25'
      }`}
    >
      {status}
    </span>
  );
}
