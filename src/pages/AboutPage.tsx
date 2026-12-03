import { Link } from 'react-router-dom';
import { ChevronRight, ArrowRight } from 'lucide-react';
import { TrustStrip } from '../components/layout/TrustStrip';
import { InstagramBanner } from '../components/layout/InstagramBanner';
import { SectionHeading } from '../components/ui/SectionHeading';
import { StorageImage } from '../components/ui/StorageImage';

export function AboutPage() {
  return (
    <div className="bg-cream">
      <div className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-12">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-muted mb-6">
          <Link to="/" className="hover:text-gold-dark transition-colors">
            Home
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-gold/70" aria-hidden="true" />
          <span className="text-espresso font-bold">About Us</span>
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-5">
            <p className="font-sans text-xs font-bold tracking-[0.26em] uppercase text-gold-dark">
              Our Story
            </p>
            <h1 className="font-serif italic text-[38px] sm:text-[50px] font-medium text-espresso leading-[1.08]">
              Where Tradition Meets Modern Elegance
            </h1>
            <p className="text-sm sm:text-base text-espresso/85 leading-relaxed">
              Founded in Tamil Nadu and delivering across India, <strong>AHRA FASHION | JEWELS</strong>{' '}
              is a curated destination for women&apos;s festive dresses and timeless imitation
              jewellery. Every Anarkali, designer saree, everyday kurti, Kundan necklace, and temple
              jhumka is handpicked for fine craftsmanship, comfortable wearability, and refined
              pricing.
            </p>
            <p className="text-sm sm:text-base text-muted leading-relaxed">
              Whether you are dressing for a wedding celebration, a family festival, or an intimate
              evening gathering, our collections pair effortlessly so you can style complete looks
              from a single trusted boutique.
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <Link
                to="/dresses"
                className="inline-flex items-center gap-2 px-6 py-2.5 bg-primary text-cream text-sm font-bold rounded-[4px] hover:bg-chocolate transition-colors"
              >
                <span>Shop Dresses</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                to="/jewellery"
                className="inline-flex items-center gap-2 px-6 py-2.5 border border-gold text-espresso text-sm font-bold rounded-[4px] hover:bg-beige transition-colors"
              >
                <span>Shop Jewellery</span>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="aspect-[4/3] rounded-[6px] overflow-hidden border border-gold/40 shadow-[var(--shadow-soft)]">
              <StorageImage
                storagePath="hero/festive-elegance.webp"
                alt="AHRA Fashion and Jewels Atelier"
                fallbackLabel="AHRA FASHION | JEWELS — Curated in Tamil Nadu, Delivered Across India"
                fallbackTone="plum"
                loading="lazy"
              />
            </div>
          </div>
        </div>

        <section className="mt-16 pt-12 border-t border-border">
          <SectionHeading title="The AHRA Promise" italic />
          <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-card border border-border rounded-[6px] p-6 shadow-[var(--shadow-card)]">
              <h3 className="font-serif text-2xl font-medium text-espresso">
                01. Curated Craftsmanship
              </h3>
              <p className="mt-2 text-sm text-muted leading-relaxed">
                Each silhouette and jewellery piece is inspected for embroidery finish, stone setting,
                and drape quality before dispatch.
              </p>
            </div>
            <div className="bg-card border border-border rounded-[6px] p-6 shadow-[var(--shadow-card)]">
              <h3 className="font-serif text-2xl font-medium text-espresso">
                02. All Over India Reach
              </h3>
              <p className="mt-2 text-sm text-muted leading-relaxed">
                Enjoy complimentary free delivery across Tamil Nadu, with reliable tracked shipping
                to every other Indian state.
              </p>
            </div>
            <div className="bg-card border border-border rounded-[6px] p-6 shadow-[var(--shadow-card)]">
              <h3 className="font-serif text-2xl font-medium text-espresso">
                03. Transparent Policies
              </h3>
              <p className="mt-2 text-sm text-muted leading-relaxed">
                Prepaid UPI-only checkout with personal WhatsApp order assistance and clear upfront
                policies—no hidden fees.
              </p>
            </div>
          </div>
        </section>
      </div>

      <TrustStrip />
      <InstagramBanner />
    </div>
  );
}
