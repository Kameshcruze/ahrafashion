import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { TrustStrip } from '../components/layout/TrustStrip';
import { InstagramBanner } from '../components/layout/InstagramBanner';
import { SectionHeading } from '../components/ui/SectionHeading';
import { StorageImage } from '../components/ui/StorageImage';
import { BannerSkeleton, ProductGridSkeleton } from '../components/ui/Skeleton';
import { ProductCard } from '../components/storefront/ProductCard';
import {
  fetchHeroSlides,
  fetchJewelleryBanner,
  fetchProducts,
} from '../lib/storefrontApi';
import type { StorefrontBanner, StorefrontHeroSlide } from '../data/seedCatalog';
import type { StorefrontProduct } from '../utils/catalogFilter';

const CATEGORY_TILES = [
  {
    title: 'Dresses',
    to: '/dresses',
    storagePath: 'products/lavender-anarkali-set.webp',
    tone: 'lavender' as const,
  },
  {
    title: 'Jewellery',
    to: '/jewellery',
    storagePath: 'products/royal-kundan-necklace-set.webp',
    tone: 'gold' as const,
  },
  {
    title: 'New Arrivals',
    to: '/new-arrivals',
    storagePath: 'products/ivory-cotton-kurti-set.webp',
    tone: 'cream' as const,
  },
  {
    title: 'Bestsellers',
    to: '/best-sellers',
    storagePath: 'products/wine-velvet-evening-gown.webp',
    tone: 'plum' as const,
  },
];

const FEATURED_TABS = ['All', 'Dresses', 'Jewellery', 'New Arrivals'] as const;
type FeaturedTab = (typeof FEATURED_TABS)[number];

export function HomePage() {
  const [slides, setSlides] = useState<StorefrontHeroSlide[]>([]);
  const [banner, setBanner] = useState<StorefrontBanner | null>(null);
  const [products, setProducts] = useState<StorefrontProduct[]>([]);
  const [loading, setLoading] = useState(true);

  const [currentSlide, setCurrentSlide] = useState(0);
  const [carouselPaused, setCarouselPaused] = useState(false);
  const [activeTab, setActiveTab] = useState<FeaturedTab>('All');
  const [newArrivalPage, setNewArrivalPage] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([fetchHeroSlides(), fetchJewelleryBanner(), fetchProducts()])
      .then(([loadedSlides, loadedBanner, loadedProducts]) => {
        if (!active) return;
        setSlides(loadedSlides);
        setBanner(loadedBanner);
        setProducts(loadedProducts);
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const totalSlides = slides.length;

  const goToNextSlide = useCallback(() => {
    if (totalSlides <= 1) return;
    setCurrentSlide((prev) => (prev + 1) % totalSlides);
  }, [totalSlides]);

  const goToPrevSlide = useCallback(() => {
    if (totalSlides <= 1) return;
    setCurrentSlide((prev) => (prev - 1 + totalSlides) % totalSlides);
  }, [totalSlides]);

  // Auto-playing hero carousel (5.5s interval, pauses on hover/focus)
  useEffect(() => {
    if (totalSlides <= 1 || carouselPaused) return;
    const timer = setInterval(goToNextSlide, 5500);
    return () => clearInterval(timer);
  }, [totalSlides, carouselPaused, goToNextSlide]);

  const featuredProducts = useMemo(() => {
    if (activeTab === 'Dresses') {
      return products.filter((p) => p.categorySlug === 'dresses').slice(0, 5);
    }
    if (activeTab === 'Jewellery') {
      return products.filter((p) => p.categorySlug === 'jewellery').slice(0, 5);
    }
    if (activeTab === 'New Arrivals') {
      return products.filter((p) => p.isNewArrival).slice(0, 5);
    }
    // "All" tab: interleave Dresses and Jewellery like the curated desktop design
    const pool = products.filter((p) => p.isFeatured || p.isBestSeller);
    const source = pool.length > 0 ? pool : products;
    const dresses = source.filter((p) => p.categorySlug === 'dresses');
    const jewellery = source.filter((p) => p.categorySlug === 'jewellery');
    const mixed: StorefrontProduct[] = [];
    const maxLen = Math.max(dresses.length, jewellery.length);
    for (let i = 0; i < maxLen && mixed.length < 5; i += 1) {
      if (dresses[i] && mixed.length < 5) mixed.push(dresses[i]);
      if (jewellery[i] && mixed.length < 5) mixed.push(jewellery[i]);
    }
    return mixed;
  }, [products, activeTab]);

  const newArrivals = useMemo(
    () => products.filter((p) => p.isNewArrival),
    [products],
  );

  const newArrivalsPerView = 4;
  const maxArrivalPage = Math.max(0, Math.ceil(newArrivals.length / newArrivalsPerView) - 1);
  const visibleNewArrivals = newArrivals.slice(
    newArrivalPage * newArrivalsPerView,
    newArrivalPage * newArrivalsPerView + newArrivalsPerView,
  );

  const activeSlide = slides[currentSlide];

  return (
    <div className="bg-white">
      {/* 1. AUTO-PLAYING HERO CAROUSEL */}
      {loading ? (
        <BannerSkeleton />
      ) : (
        activeSlide && (
          <section
            aria-label="Featured Collection Carousel"
            aria-roledescription="carousel"
            onMouseEnter={() => setCarouselPaused(true)}
            onMouseLeave={() => setCarouselPaused(false)}
            onFocus={() => setCarouselPaused(true)}
            onBlur={() => setCarouselPaused(false)}
            className="relative overflow-hidden bg-gradient-to-br from-[#FFFFFF] to-[#F4F4F4] border-b border-border"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_80%_45%,rgba(255,255,255,0.9),transparent_55%),radial-gradient(circle_at_15%_25%,rgba(244,244,244,0.6),transparent_50%)]"
            />

            <div className="relative z-10 max-w-[1280px] mx-auto px-4 sm:px-8 lg:px-14 py-12 sm:py-16 lg:py-20">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
                {/* Left Editorial Copy */}
                <div className="lg:col-span-6 space-y-4 sm:space-y-5 text-center lg:text-left">
                  <p className="font-sans text-xs font-bold tracking-[0.26em] uppercase text-primary">
                    {activeSlide.eyebrow}
                  </p>
                  <h1 className="font-serif italic text-[42px] sm:text-[54px] lg:text-[64px] font-medium text-primary leading-[1.05]">
                    {activeSlide.title}
                  </h1>
                  <p className="font-serif text-lg sm:text-2xl text-muted leading-relaxed max-w-lg mx-auto lg:mx-0">
                    {activeSlide.subtitle}
                  </p>
                  <div className="pt-2 flex flex-wrap items-center justify-center lg:justify-start gap-3">
                    <Link
                      to={activeSlide.buttonLink}
                      className="inline-flex items-center gap-2.5 px-7 py-3 bg-white border border-gold text-primary text-sm font-bold rounded-[4px] hover:bg-primary hover:text-white hover:border-primary transition-colors shadow-[var(--shadow-card)] whitespace-nowrap"
                    >
                      <span>{activeSlide.buttonText}</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                  </div>
                </div>

                {/* Right Slide Media */}
                <div className="lg:col-span-6">
                  <div className="relative aspect-[16/10] sm:aspect-[16/9] lg:aspect-[5/4] rounded-[6px] overflow-hidden border border-border shadow-[var(--shadow-soft)] bg-white">
                    <StorageImage
                      storagePath={activeSlide.mediaPath}
                      alt={activeSlide.title}
                      fallbackLabel={`${activeSlide.title} — ${activeSlide.eyebrow}`}
                      loading="eager"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-6 pt-10 pb-5 text-white">
                      <p className="font-serif italic text-xl text-white">{activeSlide.title}</p>
                      <p className="text-xs text-[#E0E0E0] mt-0.5 line-clamp-1">
                        {activeSlide.subtitle}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Pagination Dots */}
              {totalSlides > 1 && (
                <div className="mt-8 flex items-center justify-center gap-2.5" role="tablist" aria-label="Hero slide pagination">
                  {slides.map((slide, index) => {
                    const isCurrent = index === currentSlide;
                    return (
                      <button
                        key={slide.id}
                        type="button"
                        role="tab"
                        aria-selected={isCurrent}
                        aria-label={`Go to slide ${index + 1}: ${slide.title}`}
                        onClick={() => setCurrentSlide(index)}
                        className={`h-2.5 rounded-full transition-all ${
                          isCurrent
                            ? 'w-7 bg-gold'
                            : 'w-2.5 bg-border-strong hover:bg-muted-light'
                        }`}
                      />
                    );
                  })}
                </div>
              )}
            </div>

            {/* Carousel Left / Right Arrows */}
            {totalSlides > 1 && (
              <>
                <button
                  type="button"
                  onClick={goToPrevSlide}
                  aria-label="Previous hero slide"
                  className="hidden sm:inline-flex absolute left-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-white border border-border text-primary hover:bg-primary hover:text-white hover:border-primary items-center justify-center transition-colors shadow-xs"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={goToNextSlide}
                  aria-label="Next hero slide"
                  className="hidden sm:inline-flex absolute right-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-white border border-border text-primary hover:bg-primary hover:text-white hover:border-primary items-center justify-center transition-colors shadow-xs"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}
          </section>
        )
      )}

      {/* 2. TRUST STRIP */}
      <TrustStrip />

      {/* 3. SHOP BY CATEGORY (4 Image Tiles) */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
        <SectionHeading title="Shop by Category" italic />

        <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
          {CATEGORY_TILES.map((tile) => (
            <Link
              key={tile.to}
              to={tile.to}
              className="group bg-card border border-border rounded-[6px] overflow-hidden shadow-[var(--shadow-card)] hover:shadow-[var(--shadow-soft)] hover:border-gold/60 transition-all duration-200 flex flex-col"
            >
              <div className="aspect-[4/4] overflow-hidden">
                <StorageImage
                  storagePath={tile.storagePath}
                  alt={tile.title}
                  fallbackLabel={tile.title}
                  fallbackTone={tile.tone}
                  loading="lazy"
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </div>
              <div className="py-4 px-3 text-center">
                <h3 className="font-serif text-2xl font-medium text-espresso group-hover:text-primary transition-colors">
                  {tile.title}
                </h3>
                <span className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-espresso border-b border-gold/70 pb-0.5 group-hover:text-gold-dark transition-colors">
                  <span>View Collection</span>
                  <ArrowRight
                    className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 4. BLACK "TIMELESS JEWELLERY FOR EVERY LOOK" BANNER */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pb-14 sm:pb-16">
        <div className="relative overflow-hidden rounded-[6px] bg-gradient-to-r from-[#0D0D0D] to-[#1A1A1A] text-white border border-white/10 shadow-[var(--shadow-soft)] px-6 sm:px-12 py-12 sm:py-16 text-center">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_12%_50%,rgba(255,255,255,0.12),transparent_40%),radial-gradient(circle_at_88%_50%,rgba(255,255,255,0.12),transparent_40%)]"
          />
          <div className="relative z-10 max-w-xl mx-auto space-y-3.5">
            <p className="font-sans text-[11px] font-bold tracking-[0.28em] uppercase text-[#E0E0E0]">
              AHRA JEWELS
            </p>
            <h2 className="font-serif italic text-[32px] sm:text-[42px] font-medium text-white leading-[1.12]">
              {banner?.title ?? 'Timeless Jewellery for Every Look'}
            </h2>
            <p className="text-sm sm:text-base text-[#F0F0F0] leading-relaxed">
              {banner?.subtitle ?? 'From elegant everyday pieces to statement occasion sets'}
            </p>
            <div className="pt-3">
              <Link
                to={banner?.buttonLink ?? '/jewellery'}
                className="inline-flex items-center gap-2 px-7 py-2.5 bg-transparent border border-[#E0E0E0] text-white text-sm font-bold rounded-[4px] hover:bg-white hover:text-[#0D0D0D] hover:border-white transition-colors whitespace-nowrap"
              >
                <span>{banner?.buttonText ?? 'Shop Jewellery'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 5. FEATURED PRODUCTS WITH WORKING TABS */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pb-14 sm:pb-16">
        <SectionHeading title="Featured Products" italic />

        <div
          className="mt-6 flex flex-wrap items-center justify-center gap-2 sm:gap-3"
          role="tablist"
          aria-label="Featured product category tabs"
        >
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
                    ? 'bg-primary text-white font-bold shadow-xs'
                    : 'text-muted hover:text-primary hover:bg-beige font-normal'
                }`}
              >
                {tab}
              </button>
            );
          })}
        </div>

        <div className="mt-8">
          {loading ? (
            <ProductGridSkeleton count={5} />
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-5">
              {featuredProducts.map((product) => (
                <ProductCard key={product.id} product={product} showAddToCart />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 6. NEW ARRIVALS CAROUSEL */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pb-16">
        <div className="relative">
          <SectionHeading title="New Arrivals" italic />

          {!loading && maxArrivalPage > 0 && (
            <div className="hidden sm:flex items-center gap-2 absolute right-0 top-1/2 -translate-y-1/2">
              <button
                type="button"
                onClick={() => setNewArrivalPage((p) => (p <= 0 ? maxArrivalPage : p - 1))}
                aria-label="Previous new arrivals"
                className="w-9 h-9 rounded-full bg-card border border-border text-espresso hover:border-gold hover:text-gold-dark inline-flex items-center justify-center transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setNewArrivalPage((p) => (p >= maxArrivalPage ? 0 : p + 1))}
                aria-label="Next new arrivals"
                className="w-9 h-9 rounded-full bg-card border border-border text-espresso hover:border-gold hover:text-gold-dark inline-flex items-center justify-center transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        <div className="mt-8">
          {loading ? (
            <ProductGridSkeleton count={4} />
          ) : (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
                {visibleNewArrivals.map((product) => (
                  <ProductCard key={product.id} product={product} showAddToCart={false} />
                ))}
              </div>

              {maxArrivalPage > 0 && (
                <div className="mt-6 flex items-center justify-center gap-2">
                  {Array.from({ length: maxArrivalPage + 1 }).map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      aria-label={`Show New Arrivals page ${idx + 1}`}
                      onClick={() => setNewArrivalPage(idx)}
                      className={`h-2 rounded-full transition-all ${
                        idx === newArrivalPage
                          ? 'w-6 bg-gold'
                          : 'w-2 bg-border-strong hover:bg-muted-light'
                      }`}
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </section>

      {/* 7. INSTAGRAM STRIP */}
      <InstagramBanner />
    </div>
  );
}
