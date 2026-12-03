import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronRight,
  Truck,
  Gift,
  Smartphone,
  Ban,
  Instagram,
  Globe,
  Mail,
} from 'lucide-react';
import { fetchPolicies } from '../lib/storefrontApi';
import type { DbPolicy } from '../types/database';
import { BRAND_CONTACT } from '../utils/navigation';
import { SkeletonBox } from '../components/ui/Skeleton';

interface PolicyPageProps {
  activeSlug: 'shipping-delivery' | 'payment' | 'return-refund' | 'privacy' | 'terms' | 'faq';
}

const POLICY_TABS: Array<{ slug: PolicyPageProps['activeSlug']; label: string; to: string }> = [
  { slug: 'return-refund', label: 'Return & Refund', to: '/policies/returns' },
  { slug: 'shipping-delivery', label: 'Shipping & Delivery', to: '/policies/shipping' },
  { slug: 'payment', label: 'Payment (UPI Only)', to: '/policies/payment' },
  { slug: 'faq', label: 'FAQ', to: '/faq' },
  { slug: 'privacy', label: 'Privacy', to: '/policies/privacy' },
  { slug: 'terms', label: 'Terms', to: '/policies/terms' },
];

const CORE_POLICY_CARDS = [
  {
    icon: Truck,
    title: 'All over India Delivery Available',
    description: 'Tracked doorstep delivery across every Indian state and union territory.',
  },
  {
    icon: Gift,
    title: 'Tamilnadu Free delivery & Other State extra shipping charges',
    description: 'Free shipping within Tamil Nadu; other-state shipping is calculated at checkout.',
  },
  {
    icon: Smartphone,
    title: 'UPI Only & No COD',
    description: 'Prepaid payments via GPay, PhonePe, Paytm, or any UPI app. Cash on Delivery is not available.',
  },
  {
    icon: Ban,
    title: 'No Return and No Refund',
    description: 'Once an order is placed, it cannot be cancelled, returned, exchanged, or refunded.',
  },
];

export function PolicyPage({ activeSlug }: PolicyPageProps) {
  const [policies, setPolicies] = useState<DbPolicy[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetchPolicies()
      .then((rows) => {
        if (active) {
          setPolicies(rows);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const currentPolicy = policies.find((p) => p.slug === activeSlug) ?? policies[0];

  return (
    <div className="bg-cream min-h-[70vh]">
      <div className="max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-10">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-muted mb-5">
          <Link to="/" className="hover:text-gold-dark transition-colors">
            Home
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-gold/70" aria-hidden="true" />
          <span className="text-espresso font-bold">Delivery &amp; Policies</span>
        </nav>

        <h1 className="font-serif text-[34px] sm:text-[42px] font-medium text-espresso leading-tight">
          Delivery &amp; Return Policy
        </h1>
        <p className="mt-2 text-sm text-muted max-w-2xl leading-relaxed">
          Clear, upfront delivery, UPI payment, and return policies for every order placed on{' '}
          {BRAND_CONTACT.websiteDisplay}.
        </p>

        {/* 4 Core Policy Highlights (matching mobile & desktop designs) */}
        <div className="mt-7 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {CORE_POLICY_CARDS.map(({ icon: Icon, title, description }) => (
            <div
              key={title}
              className="bg-card border border-border rounded-[6px] p-5 shadow-[var(--shadow-card)] flex flex-col gap-2.5"
            >
              <div className="w-10 h-10 rounded-[6px] bg-beige border border-border flex items-center justify-center text-gold-dark">
                <Icon className="w-5 h-5" strokeWidth={1.7} aria-hidden="true" />
              </div>
              <h2 className="font-sans text-sm font-bold text-espresso leading-snug">{title}</h2>
              <p className="text-xs text-muted leading-relaxed">{description}</p>
            </div>
          ))}
        </div>

        {/* Policy Navigation Tabs */}
        <div className="mt-8 flex flex-wrap gap-2 border-b border-border pb-4">
          {POLICY_TABS.map((tab) => {
            const active = tab.slug === activeSlug;
            return (
              <Link
                key={tab.slug}
                to={tab.to}
                className={`px-4 py-2 text-xs sm:text-sm rounded-[4px] transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-primary text-cream font-bold'
                    : 'bg-card border border-border text-espresso hover:border-gold'
                }`}
              >
                {tab.label}
              </Link>
            );
          })}
        </div>

        {/* Policy Document Body (Loaded from Supabase policies table) */}
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <article className="lg:col-span-8 bg-card border border-border rounded-[6px] p-6 sm:p-8 shadow-[var(--shadow-card)]">
            {loading ? (
              <div className="space-y-4">
                <SkeletonBox className="h-8 w-64" />
                <SkeletonBox className="h-4 w-full" />
                <SkeletonBox className="h-4 w-5/6" />
                <SkeletonBox className="h-4 w-4/5" />
              </div>
            ) : currentPolicy ? (
              <>
                <h2 className="font-serif text-3xl font-medium text-espresso pb-4 border-b border-border">
                  {currentPolicy.title}
                </h2>
                <div className="mt-5 space-y-3 text-sm sm:text-[15px] text-espresso/85 leading-relaxed whitespace-pre-line">
                  {currentPolicy.body}
                </div>
              </>
            ) : (
              <p className="text-sm text-muted">Policy details are currently unavailable.</p>
            )}
          </article>

          {/* Right Sidebar: More Information & Stay Connected (matching design1.2) */}
          <aside className="lg:col-span-4 space-y-5">
            <div className="bg-card border border-border rounded-[6px] p-6 shadow-[var(--shadow-card)] space-y-3">
              <h3 className="font-serif text-2xl font-medium text-espresso">More Information</h3>
              <ul className="space-y-2 text-xs sm:text-sm text-muted list-disc pl-4 leading-relaxed">
                <li>Orders are processed within 1–2 working days.</li>
                <li>Delivery time is usually 3–7 working days depending on your location.</li>
                <li>Once an order is placed, it cannot be cancelled, returned, or refunded.</li>
                <li>You will receive tracking details once your order is shipped.</li>
              </ul>
            </div>

            <div className="bg-card border border-border rounded-[6px] p-6 shadow-[var(--shadow-card)] space-y-3">
              <h3 className="font-serif text-2xl font-medium text-espresso">Stay Connected</h3>
              <div className="space-y-2.5 text-sm text-espresso/90">
                <a
                  href={BRAND_CONTACT.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2.5 hover:text-gold-dark transition-colors"
                >
                  <Instagram className="w-4 h-4 text-gold-dark shrink-0" aria-hidden="true" />
                  <span>{BRAND_CONTACT.instagramHandle}</span>
                </a>
                <a
                  href={`mailto:${BRAND_CONTACT.email}`}
                  className="flex items-center gap-2.5 hover:text-gold-dark transition-colors"
                >
                  <Mail className="w-4 h-4 text-gold-dark shrink-0" aria-hidden="true" />
                  <span>{BRAND_CONTACT.email}</span>
                </a>
                <a
                  href={BRAND_CONTACT.websiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2.5 hover:text-gold-dark transition-colors"
                >
                  <Globe className="w-4 h-4 text-gold-dark shrink-0" aria-hidden="true" />
                  <span>{BRAND_CONTACT.websiteDisplay}</span>
                </a>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
