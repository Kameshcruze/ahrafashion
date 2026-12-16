import type { StorefrontProduct } from '../utils/catalogFilter';
import type { DbPolicy, DbShippingZone, TrackOrderResult } from '../types/database';

export interface StorefrontCategory {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  parentSlug: string | null;
  mediaPath: string | null;
  sortOrder: number;
  deliveryCharge: number;
}

export interface StorefrontHeroSlide {
  id: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  buttonText: string;
  buttonLink: string;
  mediaPath: string | null;
  mobileMediaPath?: string | null;
  sortOrder: number;
}

export interface StorefrontBanner {
  key: string;
  title: string;
  subtitle: string;
  buttonText: string;
  buttonLink: string;
  mediaPath: string | null;
}

export interface PublicStoreSettings {
  whatsapp_number: string;
  email: string;
  instagram: string;
  upi_enabled: boolean;
  cod_enabled: boolean;
  free_delivery_enabled: boolean;
  free_delivery_threshold: number;
  hero_slide_interval_seconds: number;
}

export const SEED_PUBLIC_SETTINGS: PublicStoreSettings = {
  whatsapp_number: '919585262522',
  email: 'ahrafancy@gmail.com',
  instagram: 'ahra_fashion',
  upi_enabled: true,
  cod_enabled: false,
  free_delivery_enabled: false,
  free_delivery_threshold: 1999,
  hero_slide_interval_seconds: 3,
};

export const SEED_SHIPPING_ZONES: DbShippingZone[] = [
  {
    id: '70000000-0000-4000-8000-000000000001',
    name: 'Tamil Nadu',
    states: ['Tamil Nadu'],
    charge: 0,
    est_days_min: 2,
    est_days_max: 4,
    is_active: true,
  },
  {
    id: '70000000-0000-4000-8000-000000000002',
    name: 'Other Indian States',
    states: [],
    charge: 100,
    est_days_min: 4,
    est_days_max: 7,
    is_active: true,
  },
];

export const SEED_HERO_SLIDES: StorefrontHeroSlide[] = [
  {
    id: '40000000-0000-4000-8000-000000000001',
    eyebrow: 'NEW COLLECTION',
    title: 'Festive Elegance',
    subtitle: 'Handcrafted Necklaces & Timeless Jewels for Every Special Occasion',
    buttonText: 'Shop the Collection',
    buttonLink: '/collections',
    mediaPath: 'hero/festive-elegance.webp',
    sortOrder: 1,
  },
  {
    id: '40000000-0000-4000-8000-000000000002',
    eyebrow: 'AHRA JEWELS',
    title: 'Heirloom Jewels',
    subtitle: 'Handcrafted Kundan Sets, Temple Jhumkas & Bridal Finishes',
    buttonText: 'Explore Jewellery',
    buttonLink: '/jewellery',
    mediaPath: 'hero/heirloom-jewels.webp',
    sortOrder: 2,
  },
  {
    id: '40000000-0000-4000-8000-000000000003',
    eyebrow: 'SIGNATURE SETS',
    title: 'Bridal & Festive Finishes',
    subtitle: 'Antique Bangles, Pearl Chokers & Statement Jhumka Edits',
    buttonText: 'Shop New Arrivals',
    buttonLink: '/new-arrivals',
    mediaPath: 'hero/seasonal-drapes.webp',
    sortOrder: 3,
  },
];

export const SEED_JEWELLERY_BANNER: StorefrontBanner = {
  key: 'jewellery_feature',
  title: 'Timeless Jewellery for Every Look',
  subtitle: 'From elegant everyday pieces to statement occasion sets',
  buttonText: 'Shop Jewellery',
  buttonLink: '/jewellery',
  mediaPath: 'banners/timeless-jewellery.webp',
};

export const SEED_CATEGORIES: StorefrontCategory[] = [
  {
    id: '20000000-0000-4000-8000-000000000002',
    name: 'Jewellery',
    slug: 'jewellery',
    parentId: null,
    parentSlug: null,
    mediaPath: 'products/royal-kundan-necklace-set.webp',
    sortOrder: 1,
    deliveryCharge: 0,
  },
  {
    id: '20000000-0000-4000-8000-000000000201',
    name: 'Necklaces',
    slug: 'necklaces',
    parentId: '20000000-0000-4000-8000-000000000002',
    parentSlug: 'jewellery',
    mediaPath: 'products/royal-kundan-necklace-set.webp',
    sortOrder: 1,
    deliveryCharge: 0,
  },
  {
    id: '20000000-0000-4000-8000-000000000202',
    name: 'Earrings',
    slug: 'earrings',
    parentId: '20000000-0000-4000-8000-000000000002',
    parentSlug: 'jewellery',
    mediaPath: 'products/temple-jhumka-earrings.webp',
    sortOrder: 2,
    deliveryCharge: 0,
  },
  {
    id: '20000000-0000-4000-8000-000000000203',
    name: 'Bangles',
    slug: 'bangles',
    parentId: '20000000-0000-4000-8000-000000000002',
    parentSlug: 'jewellery',
    mediaPath: 'products/antique-gold-bangles-set.webp',
    sortOrder: 3,
    deliveryCharge: 0,
  },
  {
    id: '20000000-0000-4000-8000-000000000204',
    name: 'Sets',
    slug: 'sets',
    parentId: '20000000-0000-4000-8000-000000000002',
    parentSlug: 'jewellery',
    mediaPath: 'products/bridal-pearl-choker-set.webp',
    sortOrder: 4,
    deliveryCharge: 0,
  },
];

export const SEED_PRODUCTS: StorefrontProduct[] = [
  {
    id: '30000000-0000-4000-8000-000000000009',
    name: 'Royal Kundan Necklace Set',
    slug: 'royal-kundan-necklace-set',
    sku: 'AF-JW-201',
    categoryId: '20000000-0000-4000-8000-000000000002',
    categorySlug: 'jewellery',
    categoryName: 'Jewellery',
    subcategoryId: '20000000-0000-4000-8000-000000000201',
    subcategorySlug: 'necklaces',
    subcategoryName: 'Necklaces',
    description:
      'Handcrafted antique-gold Kundan necklace accented with emerald drop beads and matching chandbali earrings. Adjustable dori clasp for a tailored collar fit.',
    price: 1999,
    discountType: 'flat',
    discountValue: 500,
    salePrice: 1499,
    stock: 20,
    lowStockAlert: 5,
    sizes: ['Free Size'],
    colors: ['Gold', 'Emerald'],
    isActive: true,
    isFeatured: true,
    isNewArrival: true,
    isBestSeller: true,
    createdAt: '2026-11-30T09:00:00Z',
    images: [
      {
        id: 'img-201-1',
        mediaId: '10000000-0000-4000-8000-000000000201',
        storagePath: 'products/royal-kundan-necklace-set.webp',
        thumbPath: 'thumbs/royal-kundan-necklace-set.webp',
        position: 0,
        isMain: true,
      },
      {
        id: 'img-201-2',
        mediaId: '10000000-0000-4000-8000-000000000201',
        storagePath: 'products/royal-kundan-earrings-detail.webp',
        thumbPath: null,
        position: 1,
        isMain: false,
      },
    ],
  },
  {
    id: '30000000-0000-4000-8000-000000000010',
    name: 'Traditional Temple Jhumka Earrings',
    slug: 'traditional-temple-jhumka-earrings',
    sku: 'AF-JW-202',
    categoryId: '20000000-0000-4000-8000-000000000002',
    categorySlug: 'jewellery',
    categoryName: 'Jewellery',
    subcategoryId: '20000000-0000-4000-8000-000000000202',
    subcategorySlug: 'earrings',
    subcategoryName: 'Earrings',
    description:
      'South Indian temple-finish gold jhumkas embellished with micro-pearl danglers and floral stud tops—featherlight enough for all-day festive wear.',
    price: 899,
    discountType: 'flat',
    discountValue: 200,
    salePrice: 699,
    stock: 32,
    lowStockAlert: 5,
    sizes: ['Free Size'],
    colors: ['Gold', 'Ivory'],
    isActive: true,
    isFeatured: true,
    isNewArrival: true,
    isBestSeller: true,
    createdAt: '2026-11-29T09:00:00Z',
    images: [
      {
        id: 'img-202-1',
        mediaId: '10000000-0000-4000-8000-000000000202',
        storagePath: 'products/temple-jhumka-earrings.webp',
        thumbPath: 'thumbs/temple-jhumka-earrings.webp',
        position: 0,
        isMain: true,
      },
    ],
  },
  {
    id: '30000000-0000-4000-8000-000000000011',
    name: 'Antique Gold Kundan Bangles Set',
    slug: 'antique-gold-kundan-bangles-set',
    sku: 'AF-JW-203',
    categoryId: '20000000-0000-4000-8000-000000000002',
    categorySlug: 'jewellery',
    categoryName: 'Jewellery',
    subcategoryId: '20000000-0000-4000-8000-000000000203',
    subcategorySlug: 'bangles',
    subcategoryName: 'Bangles',
    description:
      'Set of 2 intricately carved antique gold kadas inlaid with uncut Kundan stones and luminous pearl edging, complete with screw-lock clasp.',
    price: 1499,
    discountType: 'flat',
    discountValue: 300,
    salePrice: 1199,
    stock: 4,
    lowStockAlert: 5,
    sizes: ['2.4', '2.6', '2.8'],
    colors: ['Gold'],
    isActive: true,
    isFeatured: false,
    isNewArrival: true,
    isBestSeller: false,
    createdAt: '2026-11-28T09:00:00Z',
    images: [
      {
        id: 'img-203-1',
        mediaId: '10000000-0000-4000-8000-000000000203',
        storagePath: 'products/antique-gold-bangles-set.webp',
        thumbPath: 'thumbs/antique-gold-bangles-set.webp',
        position: 0,
        isMain: true,
      },
    ],
  },
  {
    id: '30000000-0000-4000-8000-000000000012',
    name: 'Royal Pearl Choker Bridal Set',
    slug: 'royal-pearl-choker-bridal-set',
    sku: 'AF-JW-204',
    categoryId: '20000000-0000-4000-8000-000000000002',
    categorySlug: 'jewellery',
    categoryName: 'Jewellery',
    subcategoryId: '20000000-0000-4000-8000-000000000204',
    subcategorySlug: 'sets',
    subcategoryName: 'Sets',
    description:
      'Statement heirloom bridal choker set combining polki-style stones, ruby and emerald accents, matching jhumkas, and a delicate maang tikka.',
    price: 2399,
    discountType: 'flat',
    discountValue: 500,
    salePrice: 1899,
    stock: 12,
    lowStockAlert: 5,
    sizes: ['Free Size'],
    colors: ['Gold', 'Maroon'],
    isActive: true,
    isFeatured: true,
    isNewArrival: true,
    isBestSeller: true,
    createdAt: '2026-11-27T09:00:00Z',
    images: [
      {
        id: 'img-204-1',
        mediaId: '10000000-0000-4000-8000-000000000204',
        storagePath: 'products/bridal-pearl-choker-set.webp',
        thumbPath: 'thumbs/bridal-pearl-choker-set.webp',
        position: 0,
        isMain: true,
      },
    ],
  },
];

export const SEED_POLICIES: DbPolicy[] = [
  {
    slug: 'shipping-delivery',
    title: 'Shipping & Delivery Policy',
    body: 'All over India delivery available.\n\n• Tamilnadu Free delivery: Complimentary shipping across Tamil Nadu (estimated 2–4 working days).\n• Other Indian States: Extra shipping charges apply as calculated at checkout (estimated 4–7 working days depending on your location).\n• Orders are processed within 1–2 working days after UPI payment confirmation.\n• You will receive tracking details once your order is shipped.',
    updated_at: '2026-11-30T00:00:00Z',
  },
  {
    slug: 'payment',
    title: 'Payment Information',
    body: 'UPI Only & No COD.\n\nWe accept prepaid UPI payments only via Google Pay (GPay), PhonePe, Paytm, BHIM, or any UPI app. Cash on Delivery (COD) is strictly not available.',
    updated_at: '2026-11-30T00:00:00Z',
  },
  {
    slug: 'return-refund',
    title: 'Return & Refund Policy',
    body: 'No Return and No Refund.\n\nOnce an order is placed with AHRA FASHION | JEWELS, it cannot be cancelled, returned, exchanged, or refunded. Please review product dimensions, finish, and colour details carefully before placing your order. For pre-purchase queries, contact us at ahrafancy@gmail.com or DM on Instagram @ahra_fashion.',
    updated_at: '2026-11-30T00:00:00Z',
  },
  {
    slug: 'privacy',
    title: 'Privacy Policy',
    body: 'AHRA FASHION | JEWELS collects only the details required to process and dispatch your orders—your name, mobile number, email address, and delivery address. We never sell or share customer information with unrelated third parties.',
    updated_at: '2026-11-30T00:00:00Z',
  },
  {
    slug: 'terms',
    title: 'Terms & Conditions',
    body: 'By shopping at www.ahrafashion.in, you agree to our UPI-only payment terms, state-wise shipping policy, and strict No Return and No Refund policy. Subtle colour variations may occur due to studio lighting and device display settings.',
    updated_at: '2026-11-30T00:00:00Z',
  },
  {
    slug: 'faq',
    title: 'Frequently Asked Questions',
    body: 'Q: Do you deliver all over India?\nA: Yes, All over India delivery is available. Delivery is free within Tamil Nadu, and other states carry extra shipping charges calculated at checkout.\n\nQ: Is Cash on Delivery (COD) available?\nA: No. We accept UPI Only and No COD.\n\nQ: Can I return, exchange, or cancel my order?\nA: No. We maintain a strict No Return and No Refund policy once an order is placed.\n\nQ: How long does delivery take?\nA: Orders are processed within 1–2 working days. Delivery typically takes 2–4 working days in Tamil Nadu and 3–7 working days across other Indian states.',
    updated_at: '2026-11-30T00:00:00Z',
  },
];

export const SEED_DEMO_TRACK_ORDER: TrackOrderResult = {
  order_code: 'AHRA258740',
  customer_name: 'Kaamesh K',
  city: 'Bengaluru',
  state: 'Karnataka',
  pincode: '560041',
  subtotal: 2198,
  discount: 0,
  shipping: 100,
  total: 2298,
  coupon_code: null,
  status: 'Shipped',
  payment_method: 'UPI (via WhatsApp)',
  payment_status: 'Paid',
  tracking_number: 'DTDC-TN-884210',
  created_at: '2026-11-29T11:30:00Z',
  items: [
    {
      id: 'demo-item-1',
      order_id: 'demo-order',
      product_id: '30000000-0000-4000-8000-000000000009',
      name_snapshot: 'Royal Kundan Necklace Set',
      sku_snapshot: 'AF-JW-201',
      size: 'Free Size',
      qty: 1,
      unit_price: 1499,
      image_path_snapshot: 'products/royal-kundan-necklace-set.webp',
    },
    {
      id: 'demo-item-2',
      order_id: 'demo-order',
      product_id: '30000000-0000-4000-8000-000000000010',
      name_snapshot: 'Traditional Temple Jhumka Earrings',
      sku_snapshot: 'AF-JW-202',
      size: 'Free Size',
      qty: 1,
      unit_price: 699,
      image_path_snapshot: 'products/temple-jhumka-earrings.webp',
    },
  ],
};

export const COLOR_SWATCH_MAP: Record<string, string> = {
  Ivory: '#EFE6D5',
  Blush: '#D8A3A8',
  Lavender: '#B49BC7',
  Maroon: '#7B2433',
  Plum: '#5A2D3A',
  Gold: '#C69943',
  Emerald: '#1F5C4A',
};
