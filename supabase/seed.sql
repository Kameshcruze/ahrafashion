-- ============================================================================
-- AHRA FASHION | JEWELS — Sample Storefront Seed Data
-- Run AFTER supabase/schema.sql in the Supabase SQL Editor.
-- All images use placeholder media rows that you can replace from Admin later.
-- ============================================================================

SET search_path TO public, extensions;

-- 1. PLACEHOLDER MEDIA ROWS (15 rows: 3 hero slides, 1 jewellery banner, 12 products)
INSERT INTO public.media (id, storage_path, thumb_path, width, height, size_bytes)
VALUES
  ('10000000-0000-4000-8000-000000000001', 'hero/festive-elegance.webp', NULL, 1600, 900, 180000),
  ('10000000-0000-4000-8000-000000000002', 'hero/heirloom-jewels.webp', NULL, 1600, 900, 175000),
  ('10000000-0000-4000-8000-000000000003', 'hero/seasonal-drapes.webp', NULL, 1600, 900, 170000),
  ('10000000-0000-4000-8000-000000000004', 'banners/timeless-jewellery.webp', NULL, 1400, 480, 140000),
  ('10000000-0000-4000-8000-000000000101', 'products/lavender-anarkali-set.webp', 'thumbs/lavender-anarkali-set.webp', 1000, 1250, 150000),
  ('10000000-0000-4000-8000-000000000102', 'products/ivory-cotton-kurti-set.webp', 'thumbs/ivory-cotton-kurti-set.webp', 1000, 1250, 145000),
  ('10000000-0000-4000-8000-000000000103', 'products/wine-velvet-evening-gown.webp', 'thumbs/wine-velvet-evening-gown.webp', 1000, 1250, 160000),
  ('10000000-0000-4000-8000-000000000104', 'products/blush-floral-coord-set.webp', 'thumbs/blush-floral-coord-set.webp', 1000, 1250, 140000),
  ('10000000-0000-4000-8000-000000000105', 'products/champagne-zari-saree.webp', 'thumbs/champagne-zari-saree.webp', 1000, 1250, 155000),
  ('10000000-0000-4000-8000-000000000106', 'products/emerald-festive-lehenga.webp', 'thumbs/emerald-festive-lehenga.webp', 1000, 1250, 165000),
  ('10000000-0000-4000-8000-000000000107', 'products/rose-gold-anarkali-dress.webp', 'thumbs/rose-gold-anarkali-dress.webp', 1000, 1250, 150000),
  ('10000000-0000-4000-8000-000000000108', 'products/sage-embroidered-kurti.webp', 'thumbs/sage-embroidered-kurti.webp', 1000, 1250, 142000),
  ('10000000-0000-4000-8000-000000000201', 'products/royal-kundan-necklace-set.webp', 'thumbs/royal-kundan-necklace-set.webp', 1000, 1000, 130000),
  ('10000000-0000-4000-8000-000000000202', 'products/temple-jhumka-earrings.webp', 'thumbs/temple-jhumka-earrings.webp', 1000, 1000, 125000),
  ('10000000-0000-4000-8000-000000000203', 'products/antique-gold-bangles-set.webp', 'thumbs/antique-gold-bangles-set.webp', 1000, 1000, 128000),
  ('10000000-0000-4000-8000-000000000204', 'products/bridal-pearl-choker-set.webp', 'thumbs/bridal-pearl-choker-set.webp', 1000, 1000, 138000)
ON CONFLICT (id) DO NOTHING;

-- 2. CATEGORIES (2 Parents + 10 Subcategories)
INSERT INTO public.categories (id, name, slug, parent_id, media_id, sort_order, is_active)
VALUES
  ('20000000-0000-4000-8000-000000000001', 'Dresses', 'dresses', NULL, '10000000-0000-4000-8000-000000000101', 1, true),
  ('20000000-0000-4000-8000-000000000002', 'Jewellery', 'jewellery', NULL, '10000000-0000-4000-8000-000000000201', 2, true),
  -- Dress Subcategories
  ('20000000-0000-4000-8000-000000000101', 'Anarkali', 'anarkali', '20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000101', 1, true),
  ('20000000-0000-4000-8000-000000000102', 'Kurti', 'kurti', '20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000102', 2, true),
  ('20000000-0000-4000-8000-000000000103', 'Gown', 'gown', '20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000103', 3, true),
  ('20000000-0000-4000-8000-000000000104', 'Co-ord Set', 'co-ord-set', '20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000104', 4, true),
  ('20000000-0000-4000-8000-000000000105', 'Saree', 'saree', '20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000105', 5, true),
  ('20000000-0000-4000-8000-000000000106', 'Lehenga', 'lehenga', '20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000106', 6, true),
  -- Jewellery Subcategories
  ('20000000-0000-4000-8000-000000000201', 'Necklaces', 'necklaces', '20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000201', 1, true),
  ('20000000-0000-4000-8000-000000000202', 'Earrings', 'earrings', '20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000202', 2, true),
  ('20000000-0000-4000-8000-000000000203', 'Bangles', 'bangles', '20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000203', 3, true),
  ('20000000-0000-4000-8000-000000000204', 'Sets', 'sets', '20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000204', 4, true)
ON CONFLICT (id) DO NOTHING;

-- 3. 12 SAMPLE PRODUCTS (8 Dresses + 4 Jewellery covering every subcategory)
INSERT INTO public.products (
  id, name, slug, sku, category_id, subcategory_id, description,
  price, discount_type, discount_value, sale_price, stock, low_stock_alert,
  sizes, colors, is_active, is_featured, is_new_arrival, is_best_seller
)
VALUES
  (
    '30000000-0000-4000-8000-000000000001',
    'Lavender Embroidered Anarkali Set',
    'lavender-embroidered-anarkali-set',
    'AF-DR-101',
    '20000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000101',
    'Graceful lavender georgette Anarkali crafted with intricate zari and sequin embroidery, paired with a matching scalloped organza dupatta and soft lining for all-day festive comfort.',
    3499, 'flat', 500, 2999, 14, 5,
    ARRAY['XS','S','M','L','XL','XXL'], ARRAY['Lavender','Ivory'], true, true, true, true
  ),
  (
    '30000000-0000-4000-8000-000000000002',
    'Ivory Cotton Kurti Set',
    'ivory-cotton-kurti-set',
    'AF-DR-102',
    '20000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000102',
    'Breathable ivory chanderi cotton kurti adorned with delicate gold threadwork and matching straight trousers—effortless elegance for daytime celebrations.',
    1599, 'flat', 300, 1299, 3, 5,
    ARRAY['XS','S','M','L','XL'], ARRAY['Ivory','Gold'], true, false, true, false
  ),
  (
    '30000000-0000-4000-8000-000000000003',
    'Royal Plum Evening Gown',
    'royal-plum-evening-gown',
    'AF-DR-103',
    '20000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000103',
    'Floor-sweeping plum evening gown featuring hand-beaded yoke accents, flowing pleated flare, and subtle golden shimmer tailored for receptions and sangeet nights.',
    3999, 'percent', 15, 3399, 9, 5,
    ARRAY['S','M','L','XL','XXL'], ARRAY['Plum','Maroon'], true, true, false, true
  ),
  (
    '30000000-0000-4000-8000-000000000004',
    'Blush Floral Co-ord Set',
    'blush-floral-coord-set',
    'AF-DR-104',
    '20000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000104',
    'Contemporary two-piece blush silk-blend co-ord set finished with pastel botanical embroidery, relaxed collar neckline, and wide-leg trousers.',
    2199, 'flat', 500, 1699, 18, 5,
    ARRAY['XS','S','M','L','XL'], ARRAY['Blush','Ivory'], true, false, true, false
  ),
  (
    '30000000-0000-4000-8000-000000000005',
    'Champagne Zari Designer Saree',
    'champagne-zari-designer-saree',
    'AF-DR-105',
    '20000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000105',
    'Luminous champagne tissue-silk saree woven with antique gold zari borders and floral motifs, accompanied by an unstitched embroidered blouse piece.',
    2999, 'flat', 500, 2499, 11, 5,
    ARRAY['Free Size'], ARRAY['Ivory','Gold'], true, true, false, true
  ),
  (
    '30000000-0000-4000-8000-000000000006',
    'Emerald Festive Lehenga Set',
    'emerald-festive-lehenga-set',
    'AF-DR-106',
    '20000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000106',
    'Rich emerald green festive lehenga detailed with mirror-work and golden dori embroidery, paired with a sweetheart-neck blouse and sheer netted dupatta.',
    4999, 'flat', 700, 4299, 4, 5,
    ARRAY['S','M','L','XL'], ARRAY['Emerald','Gold'], true, false, true, true
  ),
  (
    '30000000-0000-4000-8000-000000000007',
    'Embroidered Maroon Anarkali Dress',
    'embroidered-maroon-anarkali-dress',
    'AF-DR-107',
    '20000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000101',
    'Regal maroon Anarkali dress with intricate gold threadwork along the bodice and hem, creating a graceful twirl for festive gatherings.',
    2799, 'flat', 500, 2299, 16, 5,
    ARRAY['XS','S','M','L','XL','XXL'], ARRAY['Maroon','Gold'], true, true, true, true
  ),
  (
    '30000000-0000-4000-8000-000000000008',
    'Sage Festive Suit Kurti',
    'sage-festive-suit-kurti',
    'AF-DR-108',
    '20000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000102',
    'Soft sage green festive kurti set finished with tonal resham embroidery and airy organza dupatta—lightweight luxury for daytime ceremonies.',
    2199, NULL, NULL, NULL, 0, 5,
    ARRAY['S','M','L','XL'], ARRAY['Emerald','Ivory'], true, true, false, false
  ),
  (
    '30000000-0000-4000-8000-000000000009',
    'Royal Kundan Necklace Set',
    'royal-kundan-necklace-set',
    'AF-JW-201',
    '20000000-0000-4000-8000-000000000002',
    '20000000-0000-4000-8000-000000000201',
    'Handcrafted antique-gold Kundan necklace accented with emerald drop beads and matching chandbali earrings. Adjustable dori clasp for a tailored collar fit.',
    1999, 'flat', 500, 1499, 20, 5,
    ARRAY['Free Size'], ARRAY['Gold','Emerald'], true, true, true, true
  ),
  (
    '30000000-0000-4000-8000-000000000010',
    'Traditional Temple Jhumka Earrings',
    'traditional-temple-jhumka-earrings',
    'AF-JW-202',
    '20000000-0000-4000-8000-000000000002',
    '20000000-0000-4000-8000-000000000202',
    'South Indian temple-finish gold jhumkas embellished with micro-pearl danglers and floral stud tops—featherlight enough for all-day festive wear.',
    899, 'flat', 200, 699, 32, 5,
    ARRAY['Free Size'], ARRAY['Gold','Ivory'], true, true, true, true
  ),
  (
    '30000000-0000-4000-8000-000000000011',
    'Antique Gold Kundan Bangles Set',
    'antique-gold-kundan-bangles-set',
    'AF-JW-203',
    '20000000-0000-4000-8000-000000000002',
    '20000000-0000-4000-8000-000000000203',
    'Set of 2 intricately carved antique gold kadas inlaid with uncut Kundan stones and luminous pearl edging, complete with screw-lock clasp.',
    1499, 'flat', 300, 1199, 4, 5,
    ARRAY['2.4','2.6','2.8'], ARRAY['Gold'], true, false, true, false
  ),
  (
    '30000000-0000-4000-8000-000000000012',
    'Royal Pearl Choker Bridal Set',
    'royal-pearl-choker-bridal-set',
    'AF-JW-204',
    '20000000-0000-4000-8000-000000000002',
    '20000000-0000-4000-8000-000000000204',
    'Statement heirloom bridal choker set combining polki-style stones, ruby and emerald accents, matching jhumkas, and a delicate maang tikka.',
    2399, 'flat', 500, 1899, 12, 5,
    ARRAY['Free Size'], ARRAY['Gold','Maroon'], true, true, true, true
  )
ON CONFLICT (id) DO NOTHING;

-- 4. LINK PRODUCT IMAGES TO PLACEHOLDER MEDIA ROWS
INSERT INTO public.product_images (product_id, media_id, position, is_main)
VALUES
  ('30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000101', 0, true),
  ('30000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000102', 0, true),
  ('30000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000103', 0, true),
  ('30000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000104', 0, true),
  ('30000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000105', 0, true),
  ('30000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000106', 0, true),
  ('30000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000107', 0, true),
  ('30000000-0000-4000-8000-000000000008', '10000000-0000-4000-8000-000000000108', 0, true),
  ('30000000-0000-4000-8000-000000000009', '10000000-0000-4000-8000-000000000201', 0, true),
  ('30000000-0000-4000-8000-000000000010', '10000000-0000-4000-8000-000000000202', 0, true),
  ('30000000-0000-4000-8000-000000000011', '10000000-0000-4000-8000-000000000203', 0, true),
  ('30000000-0000-4000-8000-000000000012', '10000000-0000-4000-8000-000000000204', 0, true)
ON CONFLICT (product_id, media_id) DO NOTHING;

-- 5. 3 HERO SLIDES + JEWELLERY BANNER
INSERT INTO public.hero_slides (id, title, subtitle, button_text, button_link, media_id, sort_order, is_active)
VALUES
  (
    '40000000-0000-4000-8000-000000000001',
    'Festive Elegance',
    'Statement Dresses & Timeless Jewels for Every Special Occasion',
    'Shop the Collection',
    '/collections',
    '10000000-0000-4000-8000-000000000001',
    1,
    true
  ),
  (
    '40000000-0000-4000-8000-000000000002',
    'Heirloom Jewels',
    'Handcrafted Kundan Sets, Temple Jhumkas & Bridal Finishes',
    'Explore Jewellery',
    '/jewellery',
    '10000000-0000-4000-8000-000000000002',
    2,
    true
  ),
  (
    '40000000-0000-4000-8000-000000000003',
    'Graceful Silhouettes',
    'Embroidered Anarkalis, Sarees & Contemporary Co-ord Edits',
    'Shop Dresses',
    '/dresses',
    '10000000-0000-4000-8000-000000000003',
    3,
    true
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.banners (key, title, subtitle, button_text, button_link, media_id)
VALUES (
  'jewellery_feature',
  'Timeless Jewellery for Every Look',
  'From elegant everyday pieces to statement occasion sets',
  'Shop Jewellery',
  '/jewellery',
  '10000000-0000-4000-8000-000000000004'
)
ON CONFLICT (key) DO NOTHING;

-- 6. SAMPLE COUPONS
INSERT INTO public.coupons (code, type, value, min_order, is_active)
VALUES
  ('FESTIVE10', 'percent', 10, 999, true),
  ('AHRA200', 'flat', 200, 1499, true)
ON CONFLICT (code) DO NOTHING;
