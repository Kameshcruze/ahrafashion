import type { OrderStatus, PaymentStatus } from '../../types/database';

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const styles: Record<OrderStatus, string> = {
    'Pending Payment': 'bg-beige text-muted border border-border',
    Confirmed: 'bg-beige text-[#333333] border border-border-strong',
    Processing: 'bg-beige text-muted border border-border',
    Shipped: 'bg-beige text-[#333333] border border-border-strong',
    Delivered: 'bg-beige text-[#333333] border border-border-strong',
    Cancelled: 'bg-error-bg text-error border border-error/25',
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
          ? 'bg-beige text-[#333333] border border-border-strong'
          : 'bg-error-bg text-error border border-error/25'
      }`}
    >
      {status}
    </span>
  );
}
