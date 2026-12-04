import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

interface SeoMeta {
  title: string;
  description: string;
  robots?: string;
}

const SITE_ORIGIN = 'https://www.ahrafashion.in';
const DEFAULT_TITLE = "AHRA FASHION | JEWELS — Women's Dresses & Timeless Jewellery";
const DEFAULT_DESC =
  "Shop curated women's festive dresses, sarees, lehengas, and handcrafted jewellery at AHRA Fashion. Free delivery across Tamil Nadu, pan-India shipping, UPI only.";

function resolveRouteSeo(pathname: string): SeoMeta {
  if (pathname.startsWith('/admin')) {
    return {
      title: 'Admin Console | AHRA FASHION',
      description: 'Private administration portal for AHRA FASHION | JEWELS.',
      robots: 'noindex, nofollow',
    };
  }
  if (pathname === '/') {
    return { title: DEFAULT_TITLE, description: DEFAULT_DESC };
  }
  if (pathname.startsWith('/dresses')) {
    return {
      title: "Women's Dresses — Anarkali, Kurti, Saree & Lehenga | AHRA Fashion",
      description:
        "Explore luxury women's dresses including Anarkalis, Kurtis, Gowns, Co-ord Sets, Sarees, and Lehengas. Free shipping in Tamil Nadu & pan-India delivery.",
    };
  }
  if (pathname.startsWith('/jewellery')) {
    return {
      title: 'Timeless Jewellery — Necklaces, Earrings & Bangles | AHRA Jewels',
      description:
        'Discover handcrafted Kundan necklaces, temple jhumkas, antique bangles, and bridal jewellery sets at AHRA Fashion | Jewels. Pan-India delivery.',
    };
  }
  if (pathname === '/new-arrivals') {
    return {
      title: 'New Arrivals — Festive Dresses & Jewels | AHRA Fashion',
      description:
        'Shop the latest seasonal silhouettes and heirloom jewellery arrivals curated by AHRA Fashion | Jewels.',
    };
  }
  if (pathname === '/best-sellers') {
    return {
      title: 'Best Sellers — Most Loved Dresses & Jewellery | AHRA Fashion',
      description:
        'Browse our most-loved festive Anarkalis, silk sarees, Kundan sets, and statement earrings across India.',
    };
  }
  if (pathname === '/collections') {
    return {
      title: 'All Collections — Dresses & Jewellery | AHRA Fashion',
      description:
        'Explore the complete AHRA Fashion | Jewels collection with filters by category, size, color, and price.',
    };
  }
  if (pathname === '/cart') {
    return {
      title: 'Shopping Bag | AHRA Fashion',
      description: 'Review your selected AHRA Fashion dresses and jewellery, apply promo codes, and proceed to checkout.',
      robots: 'noindex, nofollow',
    };
  }
  if (pathname === '/wishlist') {
    return {
      title: 'Saved Wishlist | AHRA Fashion',
      description: 'View and shop your favourite saved dresses and timeless jewellery pieces at AHRA Fashion.',
    };
  }
  if (pathname === '/checkout' || pathname.startsWith('/order-confirmation')) {
    return {
      title: 'Checkout (UPI Only via WhatsApp) | AHRA Fashion',
      description: 'Complete your AHRA Fashion order via WhatsApp and UPI. Free delivery in Tamil Nadu.',
      robots: 'noindex, nofollow',
    };
  }
  if (pathname === '/track-order') {
    return {
      title: 'Track Your Order | AHRA Fashion',
      description: 'Enter your AHRA Order ID and 10-digit mobile number to check live order and courier dispatch status.',
    };
  }
  if (pathname === '/contact') {
    return {
      title: 'Contact Us & WhatsApp Concierge | AHRA Fashion',
      description: 'Reach AHRA Fashion | Jewels via WhatsApp (+91 95852 62522) or our contact form for sizing and styling assistance.',
    };
  }
  if (pathname === '/about') {
    return {
      title: 'About AHRA FASHION | JEWELS — Where Tradition Meets Elegance',
      description:
        'Learn about the AHRA Fashion atelier in Tamil Nadu crafting festive women’s wear and heirloom jewellery for modern Indian celebrations.',
    };
  }
  if (pathname.startsWith('/policies') || pathname === '/faq') {
    return {
      title: 'Delivery, Payment & Return Policy | AHRA Fashion',
      description:
        'All over India delivery, Tamil Nadu free delivery, UPI only (No COD), and No Return / No Refund policy details for AHRA Fashion.',
    };
  }
  return { title: DEFAULT_TITLE, description: DEFAULT_DESC };
}

function setMetaTag(attr: 'name' | 'property', key: string, content: string) {
  let el = document.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setCanonical(url: string) {
  let link = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', url);
}

export function RouteSeo() {
  const { pathname } = useLocation();

  useEffect(() => {
    // Product detail sets its own dynamic title/description/JSON-LD after fetching the product
    if (pathname.startsWith('/product/')) return;

    const meta = resolveRouteSeo(pathname);
    const canonicalUrl = `${SITE_ORIGIN}${pathname === '/' ? '/' : pathname}`;

    document.title = meta.title;
    setMetaTag('name', 'description', meta.description);
    setMetaTag('name', 'robots', meta.robots ?? 'index, follow');
    setMetaTag('property', 'og:title', meta.title);
    setMetaTag('property', 'og:description', meta.description);
    setMetaTag('property', 'og:url', canonicalUrl);
    setMetaTag('name', 'twitter:title', meta.title);
    setMetaTag('name', 'twitter:description', meta.description);
    setCanonical(canonicalUrl);
  }, [pathname]);

  return null;
}

export function applyProductSeo(params: {
  name: string;
  slug: string;
  description: string;
  sku: string;
  price: number;
  stock: number;
  imageUrl?: string | null;
}) {
  const title = `${params.name} | AHRA Fashion`;
  const desc =
    params.description.replace(/\s+/g, ' ').trim().slice(0, 155) ||
    `Shop ${params.name} at AHRA FASHION | JEWELS. Free delivery in Tamil Nadu, pan-India shipping, UPI only.`;
  const canonicalUrl = `${SITE_ORIGIN}/product/${params.slug}`;

  document.title = title;
  setMetaTag('name', 'description', desc);
  setMetaTag('name', 'robots', 'index, follow');
  setMetaTag('property', 'og:title', title);
  setMetaTag('property', 'og:description', desc);
  setMetaTag('property', 'og:url', canonicalUrl);
  setMetaTag('name', 'twitter:title', title);
  setMetaTag('name', 'twitter:description', desc);
  setCanonical(canonicalUrl);

  const scriptId = 'ahra-product-jsonld';
  let script = document.getElementById(scriptId) as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement('script');
    script.id = scriptId;
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: params.name,
    sku: params.sku,
    description: desc,
    image: params.imageUrl || `${SITE_ORIGIN}/og-image.jpg`,
    brand: { '@type': 'Brand', name: 'AHRA FASHION | JEWELS' },
    offers: {
      '@type': 'Offer',
      url: canonicalUrl,
      priceCurrency: 'INR',
      price: String(params.price),
      availability:
        params.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
    },
  });
}

export function clearProductSeoJsonLd() {
  const script = document.getElementById('ahra-product-jsonld');
  if (script) script.remove();
}
