import { Link } from 'react-router-dom';
import { ArrowRight, Home } from 'lucide-react';

export function NotFoundPage() {
  return (
    <section className="min-h-[68vh] bg-cream flex items-center justify-center px-4 py-16">
      <div className="max-w-lg w-full bg-card border border-border rounded-[6px] p-8 sm:p-12 text-center shadow-[var(--shadow-soft)]">
        <p className="font-sans text-xs font-bold tracking-[0.26em] uppercase text-gold-dark">
          Page Not Found
        </p>
        <h1 className="mt-2 font-serif italic text-[64px] sm:text-[80px] font-medium text-espresso leading-none">
          404
        </h1>
        <div className="my-5 flex items-center justify-center gap-3">
          <span className="h-px w-12 bg-gold/50" aria-hidden="true" />
          <span className="w-2 h-2 rotate-45 bg-gold" aria-hidden="true" />
          <span className="h-px w-12 bg-gold/50" aria-hidden="true" />
        </div>
        <p className="text-sm sm:text-base text-muted leading-relaxed">
          The page you are looking for may have been moved or is no longer available. Continue
          exploring our curated women&apos;s dresses and jewellery.
        </p>

        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            to="/"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 bg-primary text-cream text-sm font-bold rounded-[4px] hover:bg-chocolate transition-colors whitespace-nowrap"
          >
            <Home className="w-4 h-4" aria-hidden="true" />
            <span>Return Home</span>
          </Link>
          <Link
            to="/collections"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 border border-gold text-espresso text-sm font-bold rounded-[4px] hover:bg-beige transition-colors whitespace-nowrap"
          >
            <span>Explore Collections</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
