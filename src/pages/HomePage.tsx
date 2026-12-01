import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Sparkles } from 'lucide-react';
import { TrustStrip } from '../components/layout/TrustStrip';
import { InstagramBanner } from '../components/layout/InstagramBanner';
import { SectionHeading } from '../components/ui/SectionHeading';
import { StorageImage } from '../components/ui/StorageImage';

const CATEGORY_CARDS = [
  {
    title: 'Dresses',
    subtitle: 'Anarkalis, Sarees, Kurtis & Co-ords',
    to: '/dresses',
    storagePath: '',
  },
  {
    title: 'Jewellery',
    subtitle: 'Kundan Necklaces, Jhumkas & Bangles',
    to: '/jewellery',
    storagePath: '',
  },
  {
    title: 'New Arrivals',
    subtitle: 'Fresh Festive & Contemporary Edits',
    to: '/new-arrivals',
    storagePath: '',
  },
  {
    title: 'Bestsellers',
    subtitle: 'Most Loved Signatures Across India',
    to: '/best-sellers',
    storagePath: '',
  },
] as const;

const FEATURED_TABS = ['All', 'Dresses', 'Jewellery', 'New Arrivals'] as const;
type FeaturedTab = (typeof FEATURED_TABS)[number];

export function HomePage() {
  const [activeTab, setActiveTab] = useState<FeaturedTab>('All');

  return (
    <div className="bg-cream">
      {/* Hero Banner Section */}
      <section
        aria-label="Featured Collection"
        className="relative overflow-hidden bg-gradient-to-r from-beige via-cream to-beige/90 border-b border-border"
      >
        {/* Subtle decorative silk drape / lotus arc backdrop */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_82%_45%,rgba(90,45,58,0.12),transparent_52%),radial-gradient(circle_at_18%_25%,rgba(184,137,59,0.12),transparent_48%)]"
        />

        <div className="relative z-10 max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 space-y-5">
              <p className="font-sans text-xs font-bold tracking-[0.26em] uppercase text-gold-dark">
                New Collection
              </p>
              <h1 className="font-serif italic text-[44px] sm:text-[56px] lg:text-[64px] font-medium text-espresso leading-[1.06]">
                Festive Elegance
              </h1>
              <p className="font-serif text-xl sm:text-2xl text-espresso/85 leading-relaxed max-w-lg">
                Statement Dresses &amp; Timeless Jewels for Every Special Occasion
              </p>
              <div className="pt-2 flex flex-wrap items-center gap-3.5">
                <Link
                  to="/collections"
                  className="inline-flex items-center gap-2.5 px-7 py-3 bg-card/85 border border-gold text-espresso text-sm font-bold rounded-[4px] hover:bg-primary hover:text-cream hover:border-primary transition-colors shadow-[var(--shadow-card)] whitespace-nowrap"
                >
                  <span>Shop the Collection</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/dresses"
                  className="inline-flex items-center gap-2 px-6 py-3 bg-primary text-cream text-sm font-bold rounded-[4px] hover:bg-chocolate transition-colors whitespace-nowrap"
                >
                  <span>Explore Dresses</span>
                </Link>
              </div>
            </div>

            {/* Hero Editorial Visual Frame (backed by getImageUrl when Supabase banners are connected) */}
            <div className="lg:col-span-6">
              <div className="relative aspect-[16/10] sm:aspect-[16/9] lg:aspect-[5/4] rounded-[6px] overflow-hidden border border-gold/35 shadow-[var(--shadow-soft)] bg-card">
                <StorageImage
                  storagePath=""
                  alt="AHRA Festive Elegance Collection"
                  fallbackLabel="Festive Elegance — Dresses & Timeless Jewels"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-chocolate/95 via-chocolate/70 to-transparent px-6 pt-10 pb-5 text-cream">
                  <p className="font-serif italic text-xl text-cream">
                    Handpicked Silhouettes &amp; Heirloom Finishes
                  </p>
                  <p className="text-xs text-cream/90 mt-1">
                    Curated for celebrations across India
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Trust Strip */}
      <TrustStrip />

      {/* Shop by Category */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
        <SectionHeading title="Shop by Category" italic />

        <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
          {CATEGORY_CARDS.map((card) => (
            <Link
              key={card.to}
              to={card.to}
              className="group bg-card border border-border rounded-[6px] overflow-hidden shadow-[var(--shadow-card)] hover:shadow-[var(--shadow-soft)] hover:border-gold/60 transition-all duration-200 flex flex-col"
            >
              <div className="aspect-[4/4] overflow-hidden">
                <StorageImage
                  storagePath={card.storagePath}
                  alt={card.title}
                  fallbackLabel={card.title}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </div>
              <div className="p-4 text-center flex-1 flex flex-col items-center justify-between">
                <div>
                  <h3 className="font-serif text-2xl font-medium text-espresso group-hover:text-primary transition-colors">
                    {card.title}
                  </h3>
                  <p className="text-xs text-muted mt-1">{card.subtitle}</p>
                </div>
                <span className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-espresso border-b border-gold/70 pb-0.5 group-hover:text-gold-dark transition-colors">
                  <span>View Collection</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Plum Jewellery Feature Banner (#5A2D3A) */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pb-14 sm:pb-16">
        <div className="relative overflow-hidden rounded-[6px] bg-plum text-cream border border-gold/30 shadow-[var(--shadow-soft)] px-6 sm:px-12 py-12 sm:py-16 text-center">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_15%_50%,rgba(212,175,90,0.22),transparent_42%),radial-gradient(circle_at_85%_50%,rgba(212,175,90,0.22),transparent_42%)]"
          />
          <div className="relative z-10 max-w-xl mx-auto space-y-3.5">
            <p className="font-sans text-[11px] font-bold tracking-[0.28em] uppercase text-gold-light">
              AHRA JEWELS
            </p>
            <h2 className="font-serif italic text-[32px] sm:text-[42px] font-medium text-cream leading-[1.12]">
              Timeless Jewellery for Every Look
            </h2>
            <p className="text-sm sm:text-base text-cream/85 leading-relaxed">
              From elegant everyday pieces to statement occasion sets
            </p>
            <div className="pt-3">
              <Link
                to="/jewellery"
                className="inline-flex items-center gap-2 px-7 py-2.5 bg-chocolate/50 border border-gold-light text-cream text-sm font-bold rounded-[4px] hover:bg-gold hover:text-chocolate hover:border-gold transition-colors whitespace-nowrap"
              >
                <span>Shop Jewellery</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Products Section */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pb-16">
        <SectionHeading title="Featured Products" italic />

        {/* Interactive Filter Tabs */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2 sm:gap-4" role="tablist" aria-label="Featured product categories">
          {FEATURED_TABS.map((tab) => {
            const selected = activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab)}
                className={`px-5 py-1.5 text-sm rounded-[4px] transition-colors whitespace-nowrap ${
                  selected
                    ? 'bg-gold text-card font-bold shadow-xs'
                    : 'text-espresso/80 hover:text-primary hover:bg-beige/70 font-normal'
                }`}
              >
                {tab}
              </button>
            );
          })}
        </div>

        <div className="mt-8">
          <div className="bg-card border border-border rounded-[6px] px-6 py-12 text-center shadow-[var(--shadow-card)]">
            <Sparkles className="w-6 h-6 text-gold mx-auto mb-3" strokeWidth={1.6} aria-hidden="true" />
            <h3 className="font-serif text-2xl font-medium text-espresso">
              {activeTab === 'All'
                ? 'Curated Pieces Arriving Soon'
                : `${activeTab} Edit`}
            </h3>
            <p className="mt-2 text-sm text-muted max-w-lg mx-auto leading-relaxed">
              Our seasonal selection of embroidered dresses and heirloom-inspired jewellery is
              being prepared for display. Explore our categories or follow @ahra_fashion for live
              releases.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <Link
                to={
                  activeTab === 'Jewellery'
                    ? '/jewellery'
                    : activeTab === 'Dresses'
                      ? '/dresses'
                      : activeTab === 'New Arrivals'
                        ? '/new-arrivals'
                        : '/collections'
                }
                className="inline-flex items-center gap-2 px-6 py-2.5 bg-primary text-cream text-xs font-bold rounded-[4px] hover:bg-chocolate transition-colors"
              >
                <span>Browse {activeTab === 'All' ? 'Collections' : activeTab}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
              <Link
                to="/track-order"
                className="px-5 py-2.5 border border-gold text-espresso text-xs font-bold rounded-[4px] hover:bg-beige transition-colors"
              >
                Track an Existing Order
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Instagram Banner */}
      <InstagramBanner />
    </div>
  );
}
