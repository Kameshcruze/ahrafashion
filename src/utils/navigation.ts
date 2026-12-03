import type { NavItem } from '../types';

export const BRAND_CONTACT = {
  instagramHandle: '@ahra_fashion',
  instagramUrl: 'https://instagram.com/ahra_fashion',
  email: 'ahrafancy@gmail.com',
  websiteDisplay: 'www.ahrafashion.in',
  websiteUrl: 'https://www.ahrafashion.in',
  deliveryIndia: 'All over India Delivery Available',
  deliveryTamilNadu: 'Tamilnadu Free delivery & Other State extra shipping charges',
  returnPolicy: 'No Return and No Refund',
  paymentPolicy: 'UPI Only & No COD',
  copyright: '© 2026 Ahra Fashion. All Rights Reserved.',
} as const;

export const PRIMARY_NAV_ITEMS: NavItem[] = [
  {
    label: 'Home',
    to: '/',
  },
  {
    label: 'Dresses',
    to: '/dresses',
    children: [
      { label: 'All Dresses', to: '/dresses', description: 'Explore the complete women’s edit' },
      { label: 'Anarkali', to: '/dresses/anarkali', description: 'Flowing festive & embroidered silhouettes' },
      { label: 'Kurti', to: '/dresses/kurti', description: 'Refined everyday & festive kurtis' },
      { label: 'Gown', to: '/dresses/gown', description: 'Statement evening & reception gowns' },
      { label: 'Co-ord Set', to: '/dresses/co-ord-set', description: 'Modern tailored two-piece ensembles' },
      { label: 'Saree', to: '/dresses/saree', description: 'Graceful drapes for celebrations' },
      { label: 'Lehenga', to: '/dresses/lehenga', description: 'Celebration-ready festive lehengas' },
    ],
  },
  {
    label: 'Jewellery',
    to: '/jewellery',
    children: [
      { label: 'All Jewellery', to: '/jewellery', description: 'Timeless heirloom-inspired pieces' },
      { label: 'Necklaces', to: '/jewellery/necklaces', description: 'Kundan & statement necklace sets' },
      { label: 'Earrings', to: '/jewellery/earrings', description: 'Temple jhumkas & pearl chandbalis' },
      { label: 'Bangles', to: '/jewellery/bangles', description: 'Handcrafted festive kadas & sets' },
      { label: 'Sets', to: '/jewellery/sets', description: 'Curated bridal & festive pairings' },
    ],
  },
  {
    label: 'Collections',
    to: '/collections',
  },
  {
    label: 'New Arrivals',
    to: '/new-arrivals',
  },
  {
    label: 'Best Sellers',
    to: '/best-sellers',
  },
];

export const FOOTER_QUICK_LINKS = [
  { label: 'Home', to: '/' },
  { label: 'Dresses', to: '/dresses' },
  { label: 'Jewellery', to: '/jewellery' },
  { label: 'Collections', to: '/collections' },
  { label: 'New Arrivals', to: '/new-arrivals' },
  { label: 'About Us', to: '/about' },
];

export const FOOTER_SUPPORT_LINKS = [
  { label: 'Contact Us', to: '/contact' },
  { label: 'Shipping & Delivery', to: '/policies/shipping' },
  { label: 'Payment Information', to: '/policies/payment' },
  { label: 'Return & Refund Policy', to: '/policies/returns' },
  { label: 'FAQ', to: '/faq' },
];

export const SEARCH_QUICK_SUGGESTIONS = [
  { label: 'Anarkali Sets', to: '/dresses/anarkali', category: 'Dresses' },
  { label: 'Designer Sarees', to: '/dresses/saree', category: 'Dresses' },
  { label: 'Festive Kurtis', to: '/dresses/kurti', category: 'Dresses' },
  { label: 'Kundan Necklaces', to: '/jewellery/necklaces', category: 'Jewellery' },
  { label: 'Temple Jhumkas', to: '/jewellery/earrings', category: 'Jewellery' },
  { label: 'Bridal Bangles', to: '/jewellery/bangles', category: 'Jewellery' },
];
