import { useCallback, useEffect, useMemo, useRef, useState, type TouchEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { TrustStrip } from '../components/layout/TrustStrip';
import { InstagramBanner } from '../components/layout/InstagramBanner';
import { SectionHeading } from '../components/ui/SectionHeading';
import { StorageImage } from '../components/ui/StorageImage';
import { BannerSkeleton, ProductGridSkeleton } from '../components/ui/Skeleton';
import { ProductCard } from '../components/storefront/ProductCard';
import {
  fetchCategories,
  fetchHeroSlides,
  fetchJewelleryBanner,
  fetchProducts,
} from '../lib/storefrontApi';
import type {
  StorefrontBanner,
  StorefrontCategory,
  StorefrontHeroSlide,
} from '../data/seedCatalog';
import {
  buildHomeCategoryTiles,
  buildHomeFeaturedTabs,
  getCategoryRoutePath,
  selectFeaturedTabProducts,
  type StorefrontProduct,
} from '../utils/catalogFilter';
import { resolveSwipeDirection } from '../utils/swipe';

export function HomePage() {
  const [slides, setSlides] = useState<StorefrontHeroSlide[]>([]);
  const [banner, setBanner] = useState<StorefrontBanner | null>(null);
  const [categories, setCategories] = useState<StorefrontCategory[]>([]);
  const [products, setProducts] = useState<StorefrontProduct[]>([]);
  const [loading, setLoading] = useState(true);

  const [currentSlide, setCurrentSlide] = useState(0);
  const [carouselPaused, setCarouselPaused] = useState(false);
  const [activeTab, setActiveTab] = useState<string>('all');
  const [newArrivalPage, setNewArrivalPage] = useState(0);
  const heroTouchStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchHeroSlides(),
      fetchJewelleryBanner(),
      fetchCategories(),
      fetchProducts(),
    ])
      .then(([loadedSlides, loadedBanner, loadedCategories, loadedProducts]) => {
        if (!active) return;
        setSlides(loadedSlides);
        setBanner(loadedBanner);
        setCategories(loadedCategories);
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

  const handleHeroTouchStart = useCallback(
    (event: TouchEvent<HTMLElement>) => {
      if (totalSlides <= 1) return;
      const touch = event.touches[0];
      if (!touch) return;
      heroTouchStartRef.current = { x: touch.clientX, y: touch.clientY };
      setCarouselPaused(true);
    },
    [totalSlides],
  );

  const handleHeroTouchEnd = useCallback(
    (event: TouchEvent<HTMLElement>) => {
      const start = heroTouchStartRef.current;
      heroTouchStartRef.current = null;
      setCarouselPaused(false);
      if (!start || totalSlides <= 1) return;
      const touch = event.changedTouches[0];
      if (!touch) return;

      const direction = resolveSwipeDirection(touch.clientX - start.x, touch.clientY - start.y);
      if (direction === 'next') {
        goToNextSlide();
      } else if (direction === 'prev') {
        goToPrevSlide();
      }
    },
    [totalSlides, goToNextSlide, goToPrevSlide],
  );

  const handleHeroTouchCancel = useCallback(() => {
    heroTouchStartRef.current = null;
    setCarouselPaused(false);
  }, []);

  // Auto-playing hero carousel (5.5s interval, pauses on hover/focus/touch)
  useEffect(() => {
    if (totalSlides <= 1 || carouselPaused) return;
    const timer = setInterval(goToNextSlide, 5500);
    return () => clearInterval(timer);
  }, [totalSlides, carouselPaused, currentSlide, goToNextSlide]);

  const categoryTiles = useMemo(
    () => buildHomeCategoryTiles(categories, products),
    [categories, products],
  );

  const featuredTabs = useMemo(() => buildHomeFeaturedTabs(categories), [categories]);

  const featuredProducts = useMemo(
    () => selectFeaturedTabProducts(products, featuredTabs, activeTab, 5),
    [products, featuredTabs, activeTab],
  );

  const featuredViewMoreHref = useMemo(() => {
    const activeTabObj = featuredTabs.find((t) => t.key === activeTab);
    if (!activeTabObj || activeTabObj.kind === 'all') return '/collections';
    if (activeTabObj.kind === 'new-arrivals') return '/new-arrivals';
    if (activeTabObj.categorySlug) return getCategoryRoutePath(activeTabObj.categorySlug);
    return '/collections';
  }, [featuredTabs, activeTab]);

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
            onTouchStart={handleHeroTouchStart}
            onTouchEnd={handleHeroTouchEnd}
            onTouchCancel={handleHeroTouchCancel}
            className="relative overflow-hidden bg-gradient-to-br from-[#FFFFFF] to-[#F4F4F4] border-b border-border touch-pan-y"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_80%_45%,rgba(255,255,255,0.9),transparent_55%),radial-gradient(circle_at_15%_25%,rgba(244,244,244,0.6),transparent_50%)]"
            />

            <div className="relative z-10 max-w-[1280px] mx-auto px-4 sm:px-8 lg:px-14 py-12 sm:py-16 lg:py-20 touch-pan-y">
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

            {/* Carousel Left / Right Arrows (desktop only; mobile & tablet use touch swipe) */}
            {totalSlides > 1 && (
              <>
                <button
                  type="button"
                  onClick={goToPrevSlide}
                  aria-label="Previous hero slide"
                  className="hidden lg:inline-flex absolute left-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-white border border-border text-primary hover:bg-primary hover:text-white hover:border-primary items-center justify-center transition-colors shadow-xs"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={goToNextSlide}
                  aria-label="Next hero slide"
                  className="hidden lg:inline-flex absolute right-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-white border border-border text-primary hover:bg-primary hover:text-white hover:border-primary items-center justify-center transition-colors shadow-xs"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}
          </section>
        )
      )}

      {/* 2. SHOP BY CATEGORY (Circular Gold-Rimmed Medallions) */}
      <section className="bg-[#FDFBFA] pt-[5px] pb-10 sm:pb-14 lg:pb-16">
        <div className="max-w-[1120px] mx-auto px-3 sm:px-6 lg:px-8">
          {/* Gold Lotus Emblem + Burgundy Italic Heading */}
          <div className="text-center">
            <div className="flex justify-center mb-1.5 sm:mb-2" aria-hidden="true">
              <svg
                viewBox="0 0 48 28"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="w-8 h-5 sm:w-10 sm:h-6 text-[#B6862C]"
              >
                {/* Center petal */}
                <path
                  d="M24 3C21.5 8.5 21 15.5 24 22.5C27 15.5 26.5 8.5 24 3Z"
                  stroke="currentColor"
                  strokeWidth="1.25"
                  strokeLinejoin="round"
                />
                {/* Inner left & right petals */}
                <path
                  d="M24 22.5C19 19.5 16 13.5 15.5 7.5C19.5 9.5 22.5 15 24 22.5Z"
                  stroke="currentColor"
                  strokeWidth="1.2"
                  strokeLinejoin="round"
                />
                <path
                  d="M24 22.5C29 19.5 32 13.5 32.5 7.5C28.5 9.5 25.5 15 24 22.5Z"
                  stroke="currentColor"
                  strokeWidth="1.2"
                  strokeLinejoin="round"
                />
                {/* Outer left & right petals */}
                <path
                  d="M24 23C17.5 22.5 11.5 18.5 9 13C14 13.5 19.5 17 24 23Z"
                  stroke="currentColor"
                  strokeWidth="1.15"
                  strokeLinejoin="round"
                />
                <path
                  d="M24 23C30.5 22.5 36.5 18.5 39 13C34 13.5 28.5 17 24 23Z"
                  stroke="currentColor"
                  strokeWidth="1.15"
                  strokeLinejoin="round"
                />
                {/* Delicate petal veins */}
                <path d="M24 8.5V21" stroke="currentColor" strokeWidth="0.9" strokeLinecap="round" />
                <path d="M18.2 12.2L22.6 20.6" stroke="currentColor" strokeWidth="0.85" strokeLinecap="round" />
                <path d="M29.8 12.2L25.4 20.6" stroke="currentColor" strokeWidth="0.85" strokeLinecap="round" />
              </svg>
            </div>

            <div className="flex items-center justify-center gap-3 sm:gap-5 md:gap-7">
              <span
                aria-hidden="true"
                className="h-px w-10 sm:w-20 md:w-28 bg-gradient-to-l from-[#6E2A38]/85 via-[#6E2A38]/40 to-transparent"
              />
              <h2 className="font-serif italic text-[24px] sm:text-[32px] lg:text-[38px] font-medium text-[#4A0E1C] tracking-[0.02em] leading-tight whitespace-nowrap">
                Shop by Category
              </h2>
              <span
                aria-hidden="true"
                className="h-px w-10 sm:w-20 md:w-28 bg-gradient-to-r from-[#6E2A38]/85 via-[#6E2A38]/40 to-transparent"
              />
            </div>
          </div>

          {loading ? (
            <div className="mt-7 sm:mt-10 lg:mt-11 flex flex-wrap justify-center gap-x-3 gap-y-6 sm:gap-x-7 md:gap-x-10 lg:gap-x-16">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="w-[calc((100%-1.5rem)/3)] max-w-[114px] sm:w-[calc((100%-3.5rem)/3)] sm:max-w-[200px] md:w-[calc((100%-5rem)/3)] md:max-w-[230px] lg:w-[calc((100%-8rem)/3)] lg:max-w-[260px] flex flex-col items-center"
                >
                  <div className="w-full aspect-square rounded-full p-[1.5px] sm:p-[2px] bg-gradient-to-br from-[#DEC07A] via-[#B48332] to-[#E5C983] shadow-[0_6px_22px_rgba(180,131,50,0.14)]">
                    <div className="w-full h-full rounded-full p-[3px] sm:p-[5px] bg-white">
                      <div className="w-full h-full rounded-full bg-surface-soft animate-pulse" />
                    </div>
                  </div>
                  <div className="mt-3 sm:mt-4 h-4 sm:h-6 w-20 sm:w-28 bg-surface-soft rounded animate-pulse" />
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-7 sm:mt-10 lg:mt-11 flex flex-wrap justify-center gap-x-3 gap-y-6 sm:gap-x-7 md:gap-x-10 lg:gap-x-16">
              {categoryTiles.map((tile) => (
                <Link
                  key={tile.key}
                  to={tile.to}
                  className="group w-[calc((100%-1.5rem)/3)] max-w-[114px] sm:w-[calc((100%-3.5rem)/3)] sm:max-w-[200px] md:w-[calc((100%-5rem)/3)] md:max-w-[230px] lg:w-[calc((100%-8rem)/3)] lg:max-w-[260px] flex flex-col items-center text-center focus-visible:outline-none"
                >
                  <div className="w-full aspect-square rounded-full p-[1.5px] sm:p-[2px] bg-gradient-to-br from-[#DEC07A] via-[#B48332] to-[#E5C983] shadow-[0_6px_24px_rgba(180,131,50,0.16)] group-hover:shadow-[0_10px_30px_rgba(180,131,50,0.28)] group-focus-visible:ring-2 group-focus-visible:ring-[#B48332] group-focus-visible:ring-offset-4 transition-shadow duration-200">
                    <div className="w-full h-full rounded-full p-[3px] sm:p-[5px] md:p-[6px] bg-white">
                      <div className="w-full h-full rounded-full overflow-hidden bg-[#F7F3EE]">
                        <StorageImage
                          storagePath={tile.storagePath}
                          alt={tile.title}
                          fallbackLabel={tile.title}
                          fallbackTone={tile.tone}
                          fallbackShape="circle"
                          loading="lazy"
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                        />
                      </div>
                    </div>
                  </div>
                  <h3 className="mt-2.5 sm:mt-4 lg:mt-5 font-serif text-[15px] sm:text-[22px] lg:text-[26px] font-medium text-[#4A0E1C] group-hover:text-[#7A1F2B] tracking-[0.01em] leading-snug transition-colors">
                    {tile.title}
                  </h3>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 3. FEATURED PRODUCTS WITH WORKING TABS */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-[5px] pb-14 sm:pb-16">
        <SectionHeading title="Featured Products" italic />

        <div
          className="mt-6 flex flex-wrap items-center justify-center gap-2 sm:gap-3"
          role="tablist"
          aria-label="Featured product category tabs"
        >
          {featuredTabs.map((tab) => {
            const selected = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.key)}
                className={`px-5 py-1.5 text-sm rounded-[4px] transition-colors whitespace-nowrap ${
                  selected
                    ? 'bg-primary text-white font-bold shadow-xs'
                    : 'text-muted hover:text-primary hover:bg-beige font-normal'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="mt-8">
          {loading ? (
            <ProductGridSkeleton count={5} />
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-[repeat(5,minmax(0,1fr))_minmax(160px,0.9fr)] gap-4 sm:gap-5">
              {featuredProducts.map((product) => (
                <ProductCard key={product.id} product={product} showAddToCart />
              ))}

              {featuredProducts.length > 0 && (
                <div className="flex items-center justify-center min-h-[220px] sm:min-h-[260px]">
                  <Link
                    to={featuredViewMoreHref}
                    aria-label="View more featured products"
                    className="group relative flex items-center justify-center w-[156px] h-[156px] sm:w-[172px] sm:h-[172px] rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-price focus-visible:ring-offset-4 transition-transform duration-200 hover:scale-[1.04]"
                  >
                    {/* Soft blush watercolor halo */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-3 right-2 w-24 h-24 rounded-full bg-[#F6D5D9]/55 blur-xl"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute bottom-3 left-2 w-24 h-24 rounded-full bg-[#F8DFE2]/55 blur-xl"
                    />

                    {/* Thin metallic gold open circle with botanical leaf sprig */}
                    <svg
                      viewBox="0 0 180 180"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 w-full h-full"
                    >
                      <defs>
                        <linearGradient id="viewMoreGold" x1="18" y1="18" x2="164" y2="162" gradientUnits="userSpaceOnUse">
                          <stop offset="0%" stopColor="#C49A52" />
                          <stop offset="50%" stopColor="#D8B673" />
                          <stop offset="100%" stopColor="#B6863E" />
                        </linearGradient>
                      </defs>
                      {/* Main open circle arc from lower-center sweeping clockwise to upper-right */}
                      <path
                        d="M 85 164 A 74 74 0 1 1 159 64"
                        stroke="url(#viewMoreGold)"
                        strokeWidth="1.2"
                        strokeLinecap="round"
                      />
                      {/* Delicate curved botanical branch along lower-right arc */}
                      <path
                        d="M 94 163 C 122 159 148 139 158 109 C 162 96 163 83 160 72"
                        stroke="url(#viewMoreGold)"
                        strokeWidth="1.15"
                        strokeLinecap="round"
                      />
                      {/* Leaves along the branch */}
                      <path
                        d="M 109 158 C 109 149 113 142 119 138 C 119 146 116 153 109 158 Z"
                        stroke="url(#viewMoreGold)"
                        strokeWidth="1.05"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M 116 156 C 124 157 131 154 136 149 C 128 148 122 150 116 156 Z"
                        stroke="url(#viewMoreGold)"
                        strokeWidth="1.05"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M 129 146 C 128 137 131 129 136 124 C 138 132 136 140 129 146 Z"
                        stroke="url(#viewMoreGold)"
                        strokeWidth="1.05"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M 136 141 C 145 141 153 137 158 131 C 150 130 142 134 136 141 Z"
                        stroke="url(#viewMoreGold)"
                        strokeWidth="1.05"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M 146 127 C 144 118 146 110 151 104 C 153 112 152 120 146 127 Z"
                        stroke="url(#viewMoreGold)"
                        strokeWidth="1.05"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M 151 120 C 160 119 167 114 171 108 C 163 108 156 112 151 120 Z"
                        stroke="url(#viewMoreGold)"
                        strokeWidth="1.05"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M 157 104 C 154 96 155 88 159 82 C 162 89 161 97 157 104 Z"
                        stroke="url(#viewMoreGold)"
                        strokeWidth="1.05"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M 160 95 C 167 92 172 86 174 80 C 168 81 163 87 160 95 Z"
                        stroke="url(#viewMoreGold)"
                        strokeWidth="1.05"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M 160 76 C 157 70 157 63 160 58 C 163 63 163 70 160 76 Z"
                        stroke="url(#viewMoreGold)"
                        strokeWidth="1.05"
                        strokeLinejoin="round"
                      />
                    </svg>

                    {/* Centered Arrow Circle + Serif Label in Price Color */}
                    <span className="relative z-10 -translate-x-1.5 -translate-y-1.5 flex flex-col items-center justify-center text-center text-price">
                      <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-full border-[1.5px] border-price inline-flex items-center justify-center bg-white/60 transition-colors group-hover:bg-price group-hover:text-white">
                        <ArrowRight
                          className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5"
                          strokeWidth={1.8}
                          aria-hidden="true"
                        />
                      </span>
                      <span className="mt-2 font-serif text-[18px] sm:text-[20px] font-medium tracking-[0.01em] leading-none whitespace-nowrap">
                        View More
                      </span>
                    </span>
                  </Link>
                </div>
              )}
            </div>
          )}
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

      {/* 5. NEW ARRIVALS CAROUSEL */}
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

      {/* 6. INSTAGRAM STRIP */}
      <InstagramBanner />

      {/* 7. TRUST STRIP (directly above footer) */}
      <TrustStrip />
    </div>
  );
}
