import { Truck, Gift, Ban, Smartphone } from 'lucide-react';

interface TrustStripProps {
  className?: string;
}

const TRUST_ITEMS = [
  {
    icon: Truck,
    title: 'Pan-India Delivery',
    subline: 'Shipped safely to your doorstep',
  },
  {
    icon: Gift,
    title: 'Free Shipping in Tamil Nadu',
    subline: 'Nominal charges apply for other states',
  },
  {
    icon: Ban,
    title: 'All Sales Final',
    subline: 'Please review your order before purchase',
  },
  {
    icon: Smartphone,
    title: 'Secure UPI Payments',
    subline: 'Fast, safe and hassle-free checkout',
  },
] as const;

export function TrustStrip({ className = '' }: TrustStripProps) {
  return (
    <section
      aria-label="Store Guarantees and Policies"
      className={`bg-card border-y border-border ${className}`}
    >
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-y-6 lg:gap-y-0 lg:divide-x lg:divide-border">
          {TRUST_ITEMS.map(({ icon: Icon, title, subline }) => (
            <div
              key={title}
              className="w-full flex flex-col items-center text-center py-4 px-2"
            >
              <Icon
                className="w-7 h-7 text-[#B08D57] mb-2.5 shrink-0"
                strokeWidth={1.2}
                aria-hidden="true"
              />
              <p className="text-[13px] font-medium text-[#222222] tracking-[0.3px] leading-snug">
                {title}
              </p>
              <p className="text-[11px] font-normal text-[#777777] leading-[1.4] mt-1">
                {subline}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
