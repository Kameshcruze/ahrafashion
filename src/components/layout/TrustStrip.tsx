import { Truck, Gift, Ban, Smartphone } from 'lucide-react';
import { BRAND_CONTACT } from '../../utils/navigation';

interface TrustStripProps {
  className?: string;
}

const TRUST_ITEMS = [
  {
    icon: Truck,
    title: BRAND_CONTACT.deliveryIndia,
  },
  {
    icon: Gift,
    title: BRAND_CONTACT.deliveryTamilNadu,
  },
  {
    icon: Ban,
    title: BRAND_CONTACT.returnPolicy,
  },
  {
    icon: Smartphone,
    title: BRAND_CONTACT.paymentPolicy,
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
          {TRUST_ITEMS.map(({ icon: Icon, title }) => (
            <div
              key={title}
              className="flex flex-col items-center text-center px-3 sm:px-5"
            >
              <div className="w-10 h-10 rounded-full bg-cream border border-border/90 flex items-center justify-center mb-2.5 text-primary">
                <Icon className="w-5 h-5 text-gold-dark" strokeWidth={1.6} aria-hidden="true" />
              </div>
              <p className="text-xs sm:text-[13px] font-bold text-espresso leading-snug max-w-[230px]">
                {title}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
