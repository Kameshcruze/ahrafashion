interface SkeletonProps {
  className?: string;
}

export function SkeletonBox({ className = '' }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={`shimmer-bone rounded-[4px] ${className}`}
    />
  );
}

export function ProductCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="bg-card border border-border rounded-[6px] p-3 flex flex-col gap-3"
    >
      <SkeletonBox className="w-full aspect-[4/5] rounded-[4px]" />
      <div className="flex flex-col items-center gap-2 px-2 pb-1">
        <SkeletonBox className="h-4 w-3/4" />
        <SkeletonBox className="h-3.5 w-1/3" />
        <SkeletonBox className="h-8 w-full mt-1" />
      </div>
    </div>
  );
}

export function ProductGridSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div
      role="status"
      aria-label="Loading products"
      className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <ProductCardSkeleton key={idx} />
      ))}
      <span className="sr-only">Loading products…</span>
    </div>
  );
}

export function BannerSkeleton() {
  return (
    <div role="status" aria-label="Loading banner" className="w-full">
      <SkeletonBox className="w-full h-[calc(100svh-101px)] lg:h-[calc(100svh-115px)] min-h-[280px] rounded-none" />
      <span className="sr-only">Loading banner…</span>
    </div>
  );
}

export function PageSectionSkeleton() {
  return (
    <div role="status" aria-label="Loading content" className="space-y-6 py-8">
      <div className="flex flex-col items-center gap-2">
        <SkeletonBox className="h-7 w-56" />
        <SkeletonBox className="h-4 w-80 max-w-full" />
      </div>
      <ProductGridSkeleton count={4} />
      <span className="sr-only">Loading section…</span>
    </div>
  );
}
