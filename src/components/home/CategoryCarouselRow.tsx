import { useCallback, useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  computeCategoryRowLayout,
  type HomeCategoryTile,
} from '../../utils/catalogFilter';
import { StorageImage } from '../ui/StorageImage';

interface CategoryCarouselRowProps {
  tiles: HomeCategoryTile[];
  loading: boolean;
}

export function CategoryCarouselRow({ tiles, loading }: CategoryCarouselRowProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startScrollLeft: number;
    dragged: boolean;
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startScrollLeft: 0,
    dragged: false,
  });

  const [isDragging, setIsDragging] = useState(false);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [activePage, setActivePage] = useState(0);
  const [pageCount, setPageCount] = useState(1);

  const count = tiles.length;
  const layout = computeCategoryRowLayout(count);

  const syncScrollMetrics = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;

    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    const hasOverflow = maxScroll > 6;
    setCanScrollLeft(hasOverflow && el.scrollLeft > 4);
    setCanScrollRight(hasOverflow && el.scrollLeft < maxScroll - 4);

    if (!hasOverflow || el.clientWidth <= 0) {
      setPageCount(1);
      setActivePage(0);
      return;
    }

    const pages = Math.max(2, Math.ceil(el.scrollWidth / el.clientWidth - 0.05));
    setPageCount(pages);
    const ratio = maxScroll > 0 ? el.scrollLeft / maxScroll : 0;
    setActivePage(Math.min(pages - 1, Math.round(ratio * (pages - 1))));
  }, []);

  useEffect(() => {
    syncScrollMetrics();
    const el = trackRef.current;
    if (!el) return;

    const handleResize = () => syncScrollMetrics();
    window.addEventListener('resize', handleResize);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => syncScrollMetrics());
      observer.observe(el);
    }

    return () => {
      window.removeEventListener('resize', handleResize);
      observer?.disconnect();
    };
  }, [count, loading, syncScrollMetrics]);

  const scrollByPage = useCallback((direction: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    const distance = Math.max(el.clientWidth * 0.92, 220);
    el.scrollBy({ left: direction * distance, behavior: 'smooth' });
  }, []);

  const scrollToPage = useCallback((pageIndex: number) => {
    const el = trackRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    if (maxScroll <= 0) return;
    const targetLeft = pageCount <= 1 ? 0 : (pageIndex / (pageCount - 1)) * maxScroll;
    el.scrollTo({ left: targetLeft, behavior: 'smooth' });
  }, [pageCount]);

  // Mouse click-and-drag swipe support on desktop while preserving native touch swipe
  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    const el = trackRef.current;
    if (!el || el.scrollWidth <= el.clientWidth + 6) return;

    dragStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startScrollLeft: el.scrollLeft,
      dragged: false,
    };
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const state = dragStateRef.current;
    const el = trackRef.current;
    if (!state.active || !el) return;

    const deltaX = e.clientX - state.startX;
    if (!state.dragged && Math.abs(deltaX) > 8) {
      state.dragged = true;
      setIsDragging(true);
    }
    if (state.dragged) {
      el.scrollLeft = state.startScrollLeft - deltaX;
    }
  };

  const endMouseDrag = () => {
    if (!dragStateRef.current.active) return;
    const wasDragged = dragStateRef.current.dragged;
    dragStateRef.current.active = false;
    dragStateRef.current.pointerId = null;
    setIsDragging(false);
    if (wasDragged) {
      window.setTimeout(() => {
        dragStateRef.current.dragged = false;
      }, 60);
    }
  };

  const handleTileClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (dragStateRef.current.dragged) {
      e.preventDefault();
    }
  };

  if (loading) {
    return (
      <div className="mt-7 sm:mt-10 lg:mt-11 flex flex-nowrap justify-center gap-3 sm:gap-5 lg:gap-12 overflow-hidden">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="shrink-0 w-[calc((100%-1.5rem)/3)] max-w-[114px] sm:w-[calc((100%-2.5rem)/3)] sm:max-w-[190px] md:max-w-[220px] lg:w-[calc((100%-6rem)/3)] lg:max-w-[250px] flex flex-col items-center"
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
    );
  }

  // Exact single-row sizing:
  // - Never wraps (flex-nowrap)
  // - Mobile & tablet (< 1024px): max 4 visible per view; swipeable when count > 4
  // - Desktop (>= 1024px): max 6 visible per view; swipeable when count > 6
  const gapClass = count <= 3 ? 'gap-3 sm:gap-5 lg:gap-12' : 'gap-3 sm:gap-5 lg:gap-6';

  const justifyClass = !layout.mobileSwipeable
    ? 'justify-center'
    : !layout.desktopSwipeable
      ? 'justify-start lg:justify-center'
      : 'justify-start';

  const mobileWidthClass =
    count <= 3
      ? 'w-[calc((100%-1.5rem)/3)] max-w-[114px] sm:w-[calc((100%-2.5rem)/3)] sm:max-w-[190px] md:max-w-[220px]'
      : 'w-[calc((100%-2.25rem)/4)] sm:w-[calc((100%-3.75rem)/4)]';

  const desktopWidthClass =
    count <= 3
      ? 'lg:w-[calc((100%-6rem)/3)] lg:max-w-[250px]'
      : count === 4
        ? 'lg:w-[calc((100%-4.5rem)/4)] lg:max-w-[230px]'
        : count === 5
          ? 'lg:w-[calc((100%-6rem)/5)] lg:max-w-[205px]'
          : count === 6
            ? 'lg:w-[calc((100%-7.5rem)/6)] lg:max-w-[190px]'
            : 'lg:w-[calc((100%-7.5rem)/6)] lg:max-w-none';

  const labelClass =
    count <= 3
      ? 'mt-2.5 sm:mt-4 lg:mt-5 font-serif text-[15px] sm:text-[22px] lg:text-[26px]'
      : count === 4
        ? 'mt-2 sm:mt-3.5 lg:mt-4 font-serif text-[13px] sm:text-[18px] lg:text-[22px]'
        : 'mt-2 sm:mt-3.5 lg:mt-4 font-serif text-[13px] sm:text-[17px] lg:text-[19px]';

  const isOverflowing = canScrollLeft || canScrollRight;

  return (
    <div className="relative mt-7 sm:mt-10 lg:mt-11 group/catrow">
      {/* Swipeable single-row category track */}
      <div
        ref={trackRef}
        data-testid="category-carousel-track"
        data-category-count={count}
        data-mobile-swipeable={layout.mobileSwipeable ? 'true' : 'false'}
        data-desktop-swipeable={layout.desktopSwipeable ? 'true' : 'false'}
        onScroll={syncScrollMetrics}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endMouseDrag}
        onPointerCancel={endMouseDrag}
        onPointerLeave={endMouseDrag}
        className={`flex flex-nowrap items-start ${justifyClass} ${gapClass} overflow-x-auto snap-x snap-mandatory scroll-smooth py-2 px-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
          isOverflowing ? (isDragging ? 'cursor-grabbing select-none' : 'cursor-grab') : ''
        }`}
      >
        {tiles.map((tile) => (
          <Link
            key={tile.key}
            to={tile.to}
            onClick={handleTileClick}
            draggable={false}
            className={`group shrink-0 snap-start ${mobileWidthClass} ${desktopWidthClass} flex flex-col items-center text-center focus-visible:outline-none`}
          >
            <div className="relative w-full aspect-square shrink-0 rounded-full bg-gradient-to-br from-[#DEC07A] via-[#B48332] to-[#E5C983] shadow-[0_6px_24px_rgba(180,131,50,0.16)] group-hover:shadow-[0_10px_30px_rgba(180,131,50,0.28)] group-focus-visible:ring-2 group-focus-visible:ring-[#B48332] group-focus-visible:ring-offset-4 transition-shadow duration-200">
              <div className="absolute inset-[1.5px] sm:inset-[2px] rounded-full p-[3px] sm:p-[5px] md:p-[6px] bg-white">
                <div className="w-full h-full rounded-full overflow-hidden bg-[#F7F3EE]">
                  <StorageImage
                    storagePath={tile.storagePath}
                    alt={tile.title}
                    fallbackLabel={tile.title}
                    fallbackTone={tile.tone}
                    fallbackShape="circle"
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04] pointer-events-none select-none"
                  />
                </div>
              </div>
            </div>
            <h3
              className={`${labelClass} font-medium text-[#4A0E1C] group-hover:text-[#7A1F2B] tracking-[0.01em] leading-snug transition-colors px-0.5`}
            >
              {tile.title}
            </h3>
          </Link>
        ))}
      </div>

      {/* Subtle swipe arrows when categories overflow current view */}
      {isOverflowing && (
        <>
          <button
            type="button"
            onClick={() => scrollByPage(-1)}
            disabled={!canScrollLeft}
            aria-label="Previous categories"
            className={`hidden sm:inline-flex absolute -left-2 lg:-left-4 top-[42%] -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white/95 border border-[#DEC07A]/70 text-[#4A0E1C] shadow-[0_4px_14px_rgba(74,14,28,0.12)] items-center justify-center transition-all duration-200 hover:bg-white hover:border-[#B48332] ${
              canScrollLeft ? 'opacity-100' : 'opacity-0 pointer-events-none'
            }`}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => scrollByPage(1)}
            disabled={!canScrollRight}
            aria-label="Next categories"
            className={`hidden sm:inline-flex absolute -right-2 lg:-right-4 top-[42%] -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white/95 border border-[#DEC07A]/70 text-[#4A0E1C] shadow-[0_4px_14px_rgba(74,14,28,0.12)] items-center justify-center transition-all duration-200 hover:bg-white hover:border-[#B48332] ${
              canScrollRight ? 'opacity-100' : 'opacity-0 pointer-events-none'
            }`}
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </>
      )}

      {/* Subtle pagination dots shown only when more categories are swipeable */}
      {isOverflowing && pageCount > 1 && (
        <div
          className="mt-4 flex items-center justify-center gap-1.5"
          role="tablist"
          aria-label="Category pages"
        >
          {Array.from({ length: pageCount }).map((_, idx) => {
            const isActive = idx === activePage;
            return (
              <button
                key={idx}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={`View category page ${idx + 1}`}
                onClick={() => scrollToPage(idx)}
                className="p-1 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A0E1C]/60"
              >
                <span
                  className={`block h-1.5 rounded-full transition-all duration-200 ${
                    isActive
                      ? 'w-5 bg-[#4A0E1C]'
                      : 'w-1.5 bg-[#4A0E1C]/25 hover:bg-[#4A0E1C]/50'
                  }`}
                />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
