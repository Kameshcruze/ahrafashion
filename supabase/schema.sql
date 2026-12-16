-- ============================================================================
-- AHRA FASHION | JEWELS — Complete Supabase Backend Schema, RLS & RPCs
-- Domain: www.ahrafashion.in
-- Run this entire script once in the Supabase SQL Editor.
-- ============================================================================

-- 1. EXTENSIONS
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA extensions;

-- Ensure search path covers public and extensions for this migration session
SET search_path TO public, extensions;

-- ============================================================================
-- 2. TABLES
-- ============================================================================

-- 2.1 Admins (Custom auth table; do NOT use Supabase Auth)
CREATE TABLE IF NOT EXISTS public.admins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username text NOT NULL UNIQUE CHECK (length(trim(username)) >= 3),
  password_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2.2 Admin Sessions (12-hour bearer UUID tokens)
CREATE TABLE IF NOT EXISTS public.admin_sessions (
  token uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id uuid NOT NULL REFERENCES public.admins(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '12 hours')
);
CREATE INDEX IF NOT EXISTS idx_admin_sessions_admin_id ON public.admin_sessions(admin_id);
CREATE INDEX IF NOT EXISTS idx_admin_sessions_expires_at ON public.admin_sessions(expires_at);

-- 2.3 Login Attempts (Rate limit: block after 5 failed attempts in 15 minutes)
CREATE TABLE IF NOT EXISTS public.login_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username text NOT NULL,
  attempted_at timestamptz NOT NULL DEFAULT now(),
  success boolean NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS idx_login_attempts_user_time
  ON public.login_attempts(lower(username), attempted_at DESC);

-- 2.4 Media (Single source of truth for every uploaded image; referenced by media.id only)
CREATE TABLE IF NOT EXISTS public.media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  storage_path text NOT NULL UNIQUE,
  thumb_path text,
  width int CHECK (width IS NULL OR width > 0),
  height int CHECK (height IS NULL OR height > 0),
  size_bytes int CHECK (size_bytes IS NULL OR (size_bytes > 0 AND size_bytes <= 2097152)),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2.5 Categories (Self-referencing parent/subcategory hierarchy)
CREATE TABLE IF NOT EXISTS public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (length(trim(name)) > 0),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  parent_id uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  media_id uuid REFERENCES public.media(id) ON DELETE SET NULL,
  sort_order int NOT NULL DEFAULT 0,
  delivery_charge numeric(10, 2) NOT NULL DEFAULT 0 CHECK (delivery_charge >= 0),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.categories
  ADD COLUMN IF NOT EXISTS delivery_charge numeric(10, 2) NOT NULL DEFAULT 0 CHECK (delivery_charge >= 0);
CREATE INDEX IF NOT EXISTS idx_categories_parent ON public.categories(parent_id);
CREATE INDEX IF NOT EXISTS idx_categories_active_sort ON public.categories(is_active, sort_order);

-- 2.6 Products
CREATE TABLE IF NOT EXISTS public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (length(trim(name)) > 0),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  sku text NOT NULL UNIQUE CHECK (length(trim(sku)) > 0),
  category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  subcategory_id uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  description text NOT NULL DEFAULT '',
  price numeric(10, 2) NOT NULL CHECK (price >= 0),
  discount_type text CHECK (discount_type IS NULL OR discount_type IN ('percent', 'flat')),
  discount_value numeric(10, 2) CHECK (discount_value IS NULL OR discount_value >= 0),
  sale_price numeric(10, 2) CHECK (sale_price IS NULL OR sale_price >= 0),
  stock int NOT NULL DEFAULT 0 CHECK (stock >= 0),
  low_stock_alert int NOT NULL DEFAULT 5 CHECK (low_stock_alert >= 0),
  sizes text[] NOT NULL DEFAULT '{}',
  colors text[] NOT NULL DEFAULT '{}',
  is_active boolean NOT NULL DEFAULT true,
  is_featured boolean NOT NULL DEFAULT false,
  is_new_arrival boolean NOT NULL DEFAULT false,
  is_best_seller boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_products_category ON public.products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_subcategory ON public.products(subcategory_id);
CREATE INDEX IF NOT EXISTS idx_products_active_flags
  ON public.products(is_active, is_featured, is_new_arrival, is_best_seller);
CREATE INDEX IF NOT EXISTS idx_products_stock ON public.products(stock);

-- Auto-maintain products.updated_at and derived sale_price
CREATE OR REPLACE FUNCTION public.tg_products_before_write()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, extensions
AS $$
BEGIN
  NEW.updated_at := now();

  IF NEW.discount_type = 'percent' AND NEW.discount_value IS NOT NULL AND NEW.discount_value > 0 THEN
    NEW.sale_price := GREATEST(0, ROUND(NEW.price - (NEW.price * LEAST(NEW.discount_value, 100) / 100.0), 2));
  ELSIF NEW.discount_type = 'flat' AND NEW.discount_value IS NOT NULL AND NEW.discount_value > 0 THEN
    NEW.sale_price := GREATEST(0, ROUND(NEW.price - NEW.discount_value, 2));
  ELSIF NEW.discount_type IS NULL THEN
    -- Keep explicitly supplied sale_price if valid and lower than price, otherwise NULL
    IF NEW.sale_price IS NOT NULL AND NEW.sale_price >= NEW.price THEN
      NEW.sale_price := NULL;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_products_before_write ON public.products;
CREATE TRIGGER trg_products_before_write
  BEFORE INSERT OR UPDATE ON public.products
  FOR EACH ROW
  EXECUTE FUNCTION public.tg_products_before_write();

-- 2.7 Product Images
CREATE TABLE IF NOT EXISTS public.product_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  media_id uuid NOT NULL REFERENCES public.media(id) ON DELETE CASCADE,
  position int NOT NULL DEFAULT 0,
  is_main boolean NOT NULL DEFAULT false,
  UNIQUE (product_id, media_id)
);
CREATE INDEX IF NOT EXISTS idx_product_images_product ON public.product_images(product_id, position);

-- 2.8 Hero Slides & Promotional Banners
CREATE TABLE IF NOT EXISTS public.hero_slides (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  subtitle text NOT NULL DEFAULT '',
  button_text text NOT NULL DEFAULT 'Shop the Collection',
  button_link text NOT NULL DEFAULT '/collections',
  media_id uuid REFERENCES public.media(id) ON DELETE SET NULL,
  sort_order int NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.banners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL UNIQUE,
  title text NOT NULL,
  subtitle text NOT NULL DEFAULT '',
  button_text text NOT NULL DEFAULT 'Explore',
  button_link text NOT NULL DEFAULT '/collections',
  media_id uuid REFERENCES public.media(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2.9 Coupons
CREATE TABLE IF NOT EXISTS public.coupons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE CHECK (code = upper(trim(code)) AND length(code) >= 2),
  type text NOT NULL CHECK (type IN ('percent', 'flat')),
  value numeric(10, 2) NOT NULL CHECK (value > 0),
  min_order numeric(10, 2) NOT NULL DEFAULT 0 CHECK (min_order >= 0),
  expires_at timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  usage_count int NOT NULL DEFAULT 0 CHECK (usage_count >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2.10 Orders
CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_code text NOT NULL UNIQUE CHECK (order_code ~ '^AHRA[0-9]{6}$'),
  customer_name text NOT NULL CHECK (length(trim(customer_name)) > 0),
  phone text NOT NULL CHECK (phone ~ '^[0-9]{10}$'),
  email text NOT NULL CHECK (length(trim(email)) > 3),
  address text NOT NULL CHECK (length(trim(address)) > 0),
  city text NOT NULL CHECK (length(trim(city)) > 0),
  state text NOT NULL CHECK (length(trim(state)) > 0),
  pincode text NOT NULL CHECK (pincode ~ '^[0-9]{6}$'),
  subtotal numeric(10, 2) NOT NULL CHECK (subtotal >= 0),
  discount numeric(10, 2) NOT NULL DEFAULT 0 CHECK (discount >= 0),
  shipping numeric(10, 2) NOT NULL DEFAULT 0 CHECK (shipping >= 0),
  total numeric(10, 2) NOT NULL CHECK (total >= 0),
  coupon_code text,
  status text NOT NULL DEFAULT 'Pending Payment'
    CHECK (status IN ('Pending Payment', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled')),
  payment_method text NOT NULL DEFAULT 'UPI (via WhatsApp)',
  payment_status text NOT NULL DEFAULT 'Unpaid'
    CHECK (payment_status IN ('Unpaid', 'Paid')),
  upi_reference text,
  tracking_number text,
  notes text,
  stock_deducted boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON public.orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_phone ON public.orders(phone);

-- 2.11 Order Items
CREATE TABLE IF NOT EXISTS public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  name_snapshot text NOT NULL,
  sku_snapshot text NOT NULL,
  size text,
  qty int NOT NULL CHECK (qty > 0),
  unit_price numeric(10, 2) NOT NULL CHECK (unit_price >= 0),
  image_path_snapshot text
);
CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON public.order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_product_id ON public.order_items(product_id);

-- 2.12 Shipping Zones
CREATE TABLE IF NOT EXISTS public.shipping_zones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  states text[] NOT NULL DEFAULT '{}',
  charge numeric(10, 2) NOT NULL DEFAULT 0 CHECK (charge >= 0),
  est_days_min int NOT NULL DEFAULT 2 CHECK (est_days_min > 0),
  est_days_max int NOT NULL DEFAULT 7 CHECK (est_days_max >= est_days_min),
  is_active boolean NOT NULL DEFAULT true
);

-- 2.13 Settings (Key-Value JSONB)
CREATE TABLE IF NOT EXISTS public.settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL
);

-- 2.14 Policies
CREATE TABLE IF NOT EXISTS public.policies (
  slug text PRIMARY KEY,
  title text NOT NULL,
  body text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2.15 Contact Form Messages
CREATE TABLE IF NOT EXISTS public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (length(trim(name)) > 0),
  email text NOT NULL CHECK (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  message text NOT NULL CHECK (length(trim(message)) >= 3),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_messages_created_at ON public.messages(created_at DESC);

-- ============================================================================
-- 3. STORAGE BUCKET ("ahra-media") & STORAGE RLS
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'ahra-media',
  'ahra-media',
  true,
  10485760, -- 10 MB (supports uncompressed high-quality hero banners)
  ARRAY['image/webp']
)
ON CONFLICT (id) DO UPDATE
SET
  public = true,
  file_size_limit = 10485760,
  allowed_mime_types = ARRAY['image/webp'];

-- Allow public read ONLY on ahra-media; NO public insert/update/delete policies.
DROP POLICY IF EXISTS "Public read ahra-media" ON storage.objects;
CREATE POLICY "Public read ahra-media"
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'ahra-media');

-- ============================================================================
-- 4. ROW LEVEL SECURITY & PRIVILEGE HARDENING
-- ============================================================================

-- Enable RLS on EVERY table
ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.login_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hero_slides ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.banners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipping_zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

-- Ensure anon/authenticated can resolve public schema objects and RPCs (PostgREST returns 404 without USAGE)
GRANT USAGE ON SCHEMA public TO anon, authenticated;

-- Revoke ALL direct table privileges from anon and authenticated
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;

-- Grant ONLY minimal whitelisted privileges to anon (and authenticated if ever used)
GRANT SELECT ON
  public.media,
  public.categories,
  public.products,
  public.product_images,
  public.hero_slides,
  public.banners,
  public.shipping_zones,
  public.policies,
  public.settings
TO anon, authenticated;

GRANT INSERT ON public.messages TO anon, authenticated;

-- Public RLS SELECT Policies
DROP POLICY IF EXISTS "anon_select_media" ON public.media;
CREATE POLICY "anon_select_media" ON public.media
  FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "anon_select_active_categories" ON public.categories;
CREATE POLICY "anon_select_active_categories" ON public.categories
  FOR SELECT TO anon, authenticated
  USING (is_active = true);

DROP POLICY IF EXISTS "anon_select_active_products" ON public.products;
CREATE POLICY "anon_select_active_products" ON public.products
  FOR SELECT TO anon, authenticated
  USING (is_active = true);

DROP POLICY IF EXISTS "anon_select_product_images" ON public.product_images;
CREATE POLICY "anon_select_product_images" ON public.product_images
  FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_images.product_id AND p.is_active = true
    )
  );

DROP POLICY IF EXISTS "anon_select_active_hero_slides" ON public.hero_slides;
CREATE POLICY "anon_select_active_hero_slides" ON public.hero_slides
  FOR SELECT TO anon, authenticated
  USING (is_active = true);

DROP POLICY IF EXISTS "anon_select_banners" ON public.banners;
CREATE POLICY "anon_select_banners" ON public.banners
  FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "anon_select_active_shipping_zones" ON public.shipping_zones;
CREATE POLICY "anon_select_active_shipping_zones" ON public.shipping_zones
  FOR SELECT TO anon, authenticated
  USING (is_active = true);

DROP POLICY IF EXISTS "anon_select_policies" ON public.policies;
CREATE POLICY "anon_select_policies" ON public.policies
  FOR SELECT TO anon, authenticated
  USING (true);

-- Whitelisted public subset of settings ONLY (hides upi_id, upi_qr_media_id, or future secrets)
DROP POLICY IF EXISTS "anon_select_public_settings" ON public.settings;
CREATE POLICY "anon_select_public_settings" ON public.settings
  FOR SELECT TO anon, authenticated
  USING (
    key IN (
      'whatsapp_number',
      'email',
      'instagram',
      'upi_enabled',
      'cod_enabled',
      'free_delivery_enabled',
      'free_delivery_threshold',
      'hero_slide_interval_seconds'
    )
  );

-- Contact form insert policy
DROP POLICY IF EXISTS "anon_insert_messages" ON public.messages;
CREATE POLICY "anon_insert_messages" ON public.messages
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    length(trim(name)) > 0
    AND length(trim(email)) > 3
    AND length(trim(message)) >= 3
  );

-- NOTE: admins, admin_sessions, login_attempts, orders, order_items, and coupons
-- have ZERO RLS policies and ZERO table grants for anon/authenticated.

-- ============================================================================
-- 5. SECURITY DEFINER AUTH & HELPER FUNCTIONS
-- ============================================================================

-- 5.1 assert_admin(p_token uuid) -> returns admin_id or raises exception
DROP FUNCTION IF EXISTS public.assert_admin(uuid);
CREATE OR REPLACE FUNCTION public.assert_admin(p_token uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_admin_id uuid;
BEGIN
  IF p_token IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: missing admin session token'
      USING ERRCODE = '42501';
  END IF;

  SELECT s.admin_id
  INTO v_admin_id
  FROM public.admin_sessions s
  JOIN public.admins a ON a.id = s.admin_id
  WHERE s.token = p_token
    AND s.expires_at > now();

  IF v_admin_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: invalid or expired admin session'
      USING ERRCODE = '42501';
  END IF;

  RETURN v_admin_id;
END;
$$;

-- 5.2 admin_login(p_username, p_password) -> { token, expires_at, username }
-- Drop ALL existing overloads of public.admin_login (even if parameter names/types differed, e.g. p_login_id or varchar)
DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT oid::regprocedure AS sig
    FROM pg_proc
    WHERE pronamespace = 'public'::regnamespace
      AND proname = 'admin_login'
  LOOP
    EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END
$$;
CREATE OR REPLACE FUNCTION public.admin_login(
  p_username text,
  p_password text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_username text := lower(trim(coalesce(p_username, '')));
  v_failed_count int;
  v_admin record;
  v_session record;
BEGIN
  IF v_username = '' OR coalesce(p_password, '') = '' THEN
    RAISE EXCEPTION 'Username and password are required' USING ERRCODE = '22023';
  END IF;

  -- Clean up expired sessions opportunistically
  DELETE FROM public.admin_sessions WHERE expires_at <= now();

  -- Rate limiting: block after 5 failed attempts in the last 15 minutes
  SELECT count(*)
  INTO v_failed_count
  FROM public.login_attempts
  WHERE lower(trim(username)) = v_username
    AND success = false
    AND attempted_at > (now() - interval '15 minutes');

  IF v_failed_count >= 5 THEN
    RAISE EXCEPTION 'Too many failed login attempts. Please try again in 15 minutes.'
      USING ERRCODE = '42501';
  END IF;

  SELECT id, username, password_hash
  INTO v_admin
  FROM public.admins
  WHERE lower(trim(username)) = v_username;

  IF v_admin.id IS NULL OR v_admin.password_hash <> crypt(p_password, v_admin.password_hash) THEN
    INSERT INTO public.login_attempts (username, success)
    VALUES (v_username, false);

    RAISE EXCEPTION 'Invalid username or password' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.login_attempts (username, success)
  VALUES (v_username, true);

  INSERT INTO public.admin_sessions (admin_id)
  VALUES (v_admin.id)
  RETURNING token, expires_at INTO v_session;

  RETURN jsonb_build_object(
    'token', v_session.token,
    'expires_at', v_session.expires_at,
    'username', v_admin.username
  );
END;
$$;

-- 5.3 admin_logout(p_token)
DROP FUNCTION IF EXISTS public.admin_logout(uuid);
CREATE OR REPLACE FUNCTION public.admin_logout(p_token uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  IF p_token IS NOT NULL THEN
    DELETE FROM public.admin_sessions WHERE token = p_token;
  END IF;
  RETURN jsonb_build_object('success', true);
END;
$$;

-- 5.4 admin_change_password(p_token, p_old_password, p_new_password)
DROP FUNCTION IF EXISTS public.admin_change_password(uuid, text, text);
CREATE OR REPLACE FUNCTION public.admin_change_password(
  p_token uuid,
  p_old_password text,
  p_new_password text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_admin_id uuid;
  v_hash text;
BEGIN
  v_admin_id := public.assert_admin(p_token);

  IF length(coalesce(p_new_password, '')) < 8 THEN
    RAISE EXCEPTION 'New password must be at least 8 characters long' USING ERRCODE = '22023';
  END IF;

  SELECT password_hash INTO v_hash FROM public.admins WHERE id = v_admin_id;

  IF v_hash <> crypt(coalesce(p_old_password, ''), v_hash) THEN
    RAISE EXCEPTION 'Current password is incorrect' USING ERRCODE = '42501';
  END IF;

  UPDATE public.admins
  SET password_hash = crypt(p_new_password, gen_salt('bf', 10))
  WHERE id = v_admin_id;

  -- Revoke all other active sessions for this admin
  DELETE FROM public.admin_sessions
  WHERE admin_id = v_admin_id AND token <> p_token;

  RETURN jsonb_build_object('success', true);
END;
$$;

-- ============================================================================
-- 6. PUBLIC STOREFRONT RPCs (SERVER-SIDE INTEGRITY)
-- ============================================================================

-- 6.1 validate_coupon(p_code, p_subtotal) -> { valid, discount, coupon_code, type, value, message }
CREATE OR REPLACE FUNCTION public.validate_coupon(
  p_code text,
  p_subtotal numeric
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_code text := upper(trim(coalesce(p_code, '')));
  v_coupon record;
  v_discount numeric(10, 2) := 0;
BEGIN
  IF v_code = '' THEN
    RETURN jsonb_build_object('valid', false, 'discount', 0, 'message', 'Coupon code is required.');
  END IF;

  IF coalesce(p_subtotal, 0) <= 0 THEN
    RETURN jsonb_build_object('valid', false, 'discount', 0, 'message', 'Cart subtotal must be greater than zero.');
  END IF;

  SELECT *
  INTO v_coupon
  FROM public.coupons
  WHERE code = v_code AND is_active = true;

  IF v_coupon.id IS NULL THEN
    RETURN jsonb_build_object('valid', false, 'discount', 0, 'message', 'Invalid or inactive coupon code.');
  END IF;

  IF v_coupon.expires_at IS NOT NULL AND v_coupon.expires_at < now() THEN
    RETURN jsonb_build_object('valid', false, 'discount', 0, 'message', 'This coupon has expired.');
  END IF;

  IF p_subtotal < v_coupon.min_order THEN
    RETURN jsonb_build_object(
      'valid', false,
      'discount', 0,
      'message', format('Minimum order of ₹%s required for this coupon.', v_coupon.min_order)
    );
  END IF;

  IF v_coupon.type = 'percent' THEN
    v_discount := ROUND(p_subtotal * LEAST(v_coupon.value, 100) / 100.0, 2);
  ELSE
    v_discount := LEAST(p_subtotal, ROUND(v_coupon.value, 2));
  END IF;

  RETURN jsonb_build_object(
    'valid', true,
    'coupon_code', v_coupon.code,
    'type', v_coupon.type,
    'value', v_coupon.value,
    'discount', v_discount,
    'message', 'Coupon applied successfully.'
  );
END;
$$;

-- 6.2 place_order(payload jsonb) -> { order_code, order_id, subtotal, discount, shipping, total }
-- Server-side recalculation ONLY: ignores any client-submitted prices, totals, or shipping.
CREATE OR REPLACE FUNCTION public.place_order(payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_customer_name text := trim(coalesce(payload->>'customer_name', ''));
  v_phone text := regexp_replace(coalesce(payload->>'phone', ''), '[^0-9]', '', 'g');
  v_email text := trim(coalesce(payload->>'email', ''));
  v_address text := trim(coalesce(payload->>'address', ''));
  v_city text := trim(coalesce(payload->>'city', ''));
  v_state text := trim(coalesce(payload->>'state', ''));
  v_pincode text := trim(coalesce(payload->>'pincode', ''));
  v_coupon_code text := nullif(upper(trim(coalesce(payload->>'coupon_code', ''))), '');
  v_notes text := nullif(trim(coalesce(payload->>'notes', '')), '');
  v_items jsonb := payload->'items';

  v_item jsonb;
  v_product record;
  v_qty int;
  v_size text;
  v_unit_price numeric(10, 2);
  v_image_path text;

  v_subtotal numeric(10, 2) := 0;
  v_discount numeric(10, 2) := 0;
  v_shipping numeric(10, 2) := 0;
  v_total numeric(10, 2) := 0;
  v_coupon_result jsonb;
  v_charge_map jsonb := '{}'::jsonb;
  v_cat_charge numeric(10, 2) := 0;
  v_sub_charge numeric(10, 2) := 0;
  v_unit_delivery numeric(10, 2) := 0;

  v_order_code text;
  v_order_id uuid;
  v_attempt int := 0;
BEGIN
  -- Normalize Indian +91 prefix if user typed 12 digits starting with 91
  IF length(v_phone) = 12 AND left(v_phone, 2) = '91' THEN
    v_phone := right(v_phone, 10);
  END IF;

  -- Validate required fields
  IF v_customer_name = '' THEN
    RAISE EXCEPTION 'Full name is required.' USING ERRCODE = '22023';
  END IF;
  IF v_phone !~ '^[0-9]{10}$' THEN
    RAISE EXCEPTION 'Please enter a valid 10-digit mobile number.' USING ERRCODE = '22023';
  END IF;
  IF v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN
    RAISE EXCEPTION 'Please enter a valid email address.' USING ERRCODE = '22023';
  END IF;
  IF v_address = '' OR v_city = '' OR v_state = '' THEN
    RAISE EXCEPTION 'Complete delivery address, city, and state are required.' USING ERRCODE = '22023';
  END IF;
  IF v_pincode !~ '^[0-9]{6}$' THEN
    RAISE EXCEPTION 'Please enter a valid 6-digit Indian pincode.' USING ERRCODE = '22023';
  END IF;
  IF v_items IS NULL OR jsonb_typeof(v_items) <> 'array' OR jsonb_array_length(v_items) = 0 THEN
    RAISE EXCEPTION 'Order must contain at least one item.' USING ERRCODE = '22023';
  END IF;

  -- Load mirrored category delivery charges JSON map if present
  BEGIN
    SELECT coalesce(trim(b.subtitle)::jsonb, '{}'::jsonb)
    INTO v_charge_map
    FROM public.banners b
    WHERE b.key = 'category_delivery_charges'
    LIMIT 1;
  EXCEPTION WHEN OTHERS THEN
    v_charge_map := '{}'::jsonb;
  END;
  v_charge_map := coalesce(v_charge_map, '{}'::jsonb);

  -- Pass 1: Validate every item, enforce aggregated stock across sizes, and recalculate subtotal + category delivery charges from DB
  FOR v_product IN
    SELECT
      p.id,
      p.name,
      p.price,
      p.sale_price,
      p.stock,
      p.is_active,
      p.category_id,
      p.subcategory_id,
      cat.delivery_charge AS cat_delivery_charge,
      sub.delivery_charge AS sub_delivery_charge,
      sum((elem->>'qty')::int) AS total_qty,
      min((elem->>'qty')::int) AS min_qty
    FROM jsonb_array_elements(v_items) elem
    LEFT JOIN public.products p ON p.id = (elem->>'product_id')::uuid
    LEFT JOIN public.categories cat ON cat.id = p.category_id
    LEFT JOIN public.categories sub ON sub.id = p.subcategory_id
    GROUP BY
      p.id, p.name, p.price, p.sale_price, p.stock, p.is_active,
      p.category_id, p.subcategory_id, cat.delivery_charge, sub.delivery_charge
  LOOP
    IF coalesce(v_product.min_qty, 0) <= 0 THEN
      RAISE EXCEPTION 'Item quantity must be at least 1.' USING ERRCODE = '22023';
    END IF;

    IF v_product.id IS NULL OR NOT v_product.is_active THEN
      RAISE EXCEPTION 'One or more products in your cart are no longer available.' USING ERRCODE = '22023';
    END IF;

    IF v_product.stock < v_product.total_qty THEN
      RAISE EXCEPTION 'Insufficient stock for "%". Available: %.', v_product.name, v_product.stock
        USING ERRCODE = '22023';
    END IF;

    v_unit_price := CASE
      WHEN v_product.sale_price IS NOT NULL AND v_product.sale_price < v_product.price THEN v_product.sale_price
      ELSE v_product.price
    END;

    v_subtotal := v_subtotal + (v_unit_price * v_product.total_qty);

    v_sub_charge := 0;
    IF v_product.subcategory_id IS NOT NULL THEN
      IF v_charge_map ? (v_product.subcategory_id::text) THEN
        v_sub_charge := GREATEST(0, coalesce((v_charge_map->>(v_product.subcategory_id::text))::numeric, 0));
      ELSE
        v_sub_charge := GREATEST(0, coalesce(v_product.sub_delivery_charge, 0));
      END IF;
    END IF;

    v_cat_charge := 0;
    IF v_product.category_id IS NOT NULL THEN
      IF v_charge_map ? (v_product.category_id::text) THEN
        v_cat_charge := GREATEST(0, coalesce((v_charge_map->>(v_product.category_id::text))::numeric, 0));
      ELSE
        v_cat_charge := GREATEST(0, coalesce(v_product.cat_delivery_charge, 0));
      END IF;
    END IF;

    v_unit_delivery := CASE WHEN v_sub_charge > 0 THEN v_sub_charge ELSE v_cat_charge END;
    v_shipping := v_shipping + ROUND(v_unit_delivery * v_product.total_qty, 2);
  END LOOP;

  -- Validate coupon server-side
  IF v_coupon_code IS NOT NULL THEN
    v_coupon_result := public.validate_coupon(v_coupon_code, v_subtotal);
    IF coalesce((v_coupon_result->>'valid')::boolean, false) = false THEN
      RAISE EXCEPTION '%', coalesce(v_coupon_result->>'message', 'Invalid coupon code.')
        USING ERRCODE = '22023';
    END IF;
    v_discount := coalesce((v_coupon_result->>'discount')::numeric, 0);
  END IF;

  v_total := GREATEST(0, v_subtotal - v_discount) + v_shipping;

  -- Generate unique order_code ('AHRA' + 6 digits)
  LOOP
    v_attempt := v_attempt + 1;
    v_order_code := 'AHRA' || lpad((floor(random() * 900000) + 100000)::int::text, 6, '0');
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.orders WHERE order_code = v_order_code);
    IF v_attempt > 25 THEN
      RAISE EXCEPTION 'Could not generate unique order code. Please retry.' USING ERRCODE = 'P0001';
    END IF;
  END LOOP;

  -- Insert Order (stock_deducted remains false until Confirmed + Paid)
  INSERT INTO public.orders (
    order_code, customer_name, phone, email, address, city, state, pincode,
    subtotal, discount, shipping, total, coupon_code,
    status, payment_method, payment_status, notes, stock_deducted
  )
  VALUES (
    v_order_code, v_customer_name, v_phone, v_email, v_address, v_city, v_state, v_pincode,
    v_subtotal, v_discount, v_shipping, v_total, v_coupon_code,
    'Pending Payment', 'UPI (via WhatsApp)', 'Unpaid', v_notes, false
  )
  RETURNING id INTO v_order_id;

  -- Pass 2: Insert immutable order_items snapshots
  FOR v_item IN SELECT * FROM jsonb_array_elements(v_items)
  LOOP
    v_qty := (v_item->>'qty')::int;
    v_size := nullif(trim(coalesce(v_item->>'size', '')), '');

    SELECT p.id, p.name, p.sku, p.price, p.sale_price
    INTO v_product
    FROM public.products p
    WHERE p.id = (v_item->>'product_id')::uuid;

    v_unit_price := CASE
      WHEN v_product.sale_price IS NOT NULL AND v_product.sale_price < v_product.price THEN v_product.sale_price
      ELSE v_product.price
    END;

    SELECT m.storage_path
    INTO v_image_path
    FROM public.product_images pi
    JOIN public.media m ON m.id = pi.media_id
    WHERE pi.product_id = v_product.id
    ORDER BY pi.is_main DESC, pi.position ASC
    LIMIT 1;

    INSERT INTO public.order_items (
      order_id, product_id, name_snapshot, sku_snapshot, size, qty, unit_price, image_path_snapshot
    )
    VALUES (
      v_order_id, v_product.id, v_product.name, v_product.sku, v_size, v_qty, v_unit_price, v_image_path
    );
  END LOOP;

  -- Increment coupon usage_count if used
  IF v_coupon_code IS NOT NULL THEN
    UPDATE public.coupons
    SET usage_count = usage_count + 1
    WHERE code = v_coupon_code;
  END IF;

  RETURN jsonb_build_object(
    'order_id', v_order_id,
    'order_code', v_order_code,
    'subtotal', v_subtotal,
    'discount', v_discount,
    'shipping', v_shipping,
    'total', v_total
  );
END;
$$;

-- 6.3 track_order(p_code, p_phone) -> order + items ONLY if both match
CREATE OR REPLACE FUNCTION public.track_order(
  p_code text,
  p_phone text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_code text := upper(trim(coalesce(p_code, '')));
  v_phone text := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  v_order record;
  v_items jsonb;
BEGIN
  IF length(v_phone) = 12 AND left(v_phone, 2) = '91' THEN
    v_phone := right(v_phone, 10);
  END IF;

  SELECT
    o.order_code, o.customer_name, o.city, o.state, o.pincode,
    o.subtotal, o.discount, o.shipping, o.total, o.coupon_code,
    o.status, o.payment_method, o.payment_status, o.tracking_number, o.created_at, o.id
  INTO v_order
  FROM public.orders o
  WHERE o.order_code = v_code
    AND o.phone = v_phone;

  IF v_order.id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', oi.id,
        'product_id', oi.product_id,
        'name_snapshot', oi.name_snapshot,
        'sku_snapshot', oi.sku_snapshot,
        'size', oi.size,
        'qty', oi.qty,
        'unit_price', oi.unit_price,
        'image_path_snapshot', oi.image_path_snapshot
      )
    ),
    '[]'::jsonb
  )
  INTO v_items
  FROM public.order_items oi
  WHERE oi.order_id = v_order.id;

  RETURN jsonb_build_object(
    'order_code', v_order.order_code,
    'customer_name', v_order.customer_name,
    'city', v_order.city,
    'state', v_order.state,
    'pincode', v_order.pincode,
    'subtotal', v_order.subtotal,
    'discount', v_order.discount,
    'shipping', v_order.shipping,
    'total', v_order.total,
    'coupon_code', v_order.coupon_code,
    'status', v_order.status,
    'payment_method', v_order.payment_method,
    'payment_status', v_order.payment_status,
    'tracking_number', v_order.tracking_number,
    'created_at', v_order.created_at,
    'items', v_items
  );
END;
$$;

-- ============================================================================
-- 7. ADMIN RPCs (EVERY FUNCTION STARTS WITH assert_admin(p_token))
-- ============================================================================

-- 7.1 admin_dashboard_stats
CREATE OR REPLACE FUNCTION public.admin_dashboard_stats(p_token uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_total_orders bigint;
  v_pending_orders bigint;
  v_total_revenue numeric(12, 2);
  v_total_products bigint;
  v_total_customers bigint;
  v_low_stock jsonb;
  v_recent_orders jsonb;
  v_category_sales jsonb;
BEGIN
  PERFORM public.assert_admin(p_token);

  SELECT count(*) INTO v_total_orders FROM public.orders;
  SELECT count(*) INTO v_pending_orders FROM public.orders WHERE status IN ('Pending Payment', 'Confirmed', 'Processing');
  SELECT coalesce(sum(total), 0) INTO v_total_revenue FROM public.orders WHERE status <> 'Cancelled' AND payment_status = 'Paid';
  SELECT count(*) INTO v_total_products FROM public.products;
  SELECT count(DISTINCT phone) INTO v_total_customers FROM public.orders;

  SELECT coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', p.id,
        'name', p.name,
        'sku', p.sku,
        'stock', p.stock,
        'low_stock_alert', p.low_stock_alert,
        'image_path', (
          SELECT m.storage_path
          FROM public.product_images pi
          JOIN public.media m ON m.id = pi.media_id
          WHERE pi.product_id = p.id
          ORDER BY pi.is_main DESC, pi.position ASC
          LIMIT 1
        )
      ) ORDER BY p.stock ASC
    ),
    '[]'::jsonb
  )
  INTO v_low_stock
  FROM (
    SELECT * FROM public.products
    WHERE is_active = true AND stock <= low_stock_alert
    ORDER BY stock ASC
    LIMIT 6
  ) p;

  SELECT coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', o.id,
        'order_code', o.order_code,
        'customer_name', o.customer_name,
        'total', o.total,
        'payment_status', o.payment_status,
        'status', o.status,
        'created_at', o.created_at,
        'item_count', (SELECT coalesce(sum(qty), 0) FROM public.order_items oi WHERE oi.order_id = o.id)
      ) ORDER BY o.created_at DESC
    ),
    '[]'::jsonb
  )
  INTO v_recent_orders
  FROM (
    SELECT * FROM public.orders ORDER BY created_at DESC LIMIT 8
  ) o;

  SELECT coalesce(
    jsonb_agg(
      jsonb_build_object(
        'category', cs.category_name,
        'revenue', cs.revenue
      ) ORDER BY cs.revenue DESC
    ),
    '[]'::jsonb
  )
  INTO v_category_sales
  FROM (
    SELECT coalesce(c.name, 'Others') AS category_name, coalesce(sum(oi.qty * oi.unit_price), 0) AS revenue
    FROM public.order_items oi
    JOIN public.orders o ON o.id = oi.order_id
    LEFT JOIN public.products p ON p.id = oi.product_id
    LEFT JOIN public.categories c ON c.id = p.category_id
    WHERE o.status <> 'Cancelled' AND o.payment_status = 'Paid'
    GROUP BY coalesce(c.name, 'Others')
  ) cs;

  RETURN jsonb_build_object(
    'total_orders', v_total_orders,
    'pending_orders', v_pending_orders,
    'total_revenue', v_total_revenue,
    'total_products', v_total_products,
    'total_customers', v_total_customers,
    'low_stock_products', v_low_stock,
    'recent_orders', v_recent_orders,
    'category_sales', v_category_sales
  );
END;
$$;

-- 7.2 admin_list_orders
CREATE OR REPLACE FUNCTION public.admin_list_orders(
  p_token uuid,
  p_search text DEFAULT NULL,
  p_status text DEFAULT NULL,
  p_limit int DEFAULT 50,
  p_offset int DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_search text := nullif(trim(coalesce(p_search, '')), '');
  v_status text := nullif(trim(coalesce(p_status, '')), '');
  v_rows jsonb;
  v_total bigint;
BEGIN
  PERFORM public.assert_admin(p_token);

  SELECT count(*)
  INTO v_total
  FROM public.orders o
  WHERE (v_status IS NULL OR o.status = v_status)
    AND (
      v_search IS NULL
      OR o.order_code ILIKE '%' || v_search || '%'
      OR o.customer_name ILIKE '%' || v_search || '%'
      OR o.phone ILIKE '%' || v_search || '%'
    );

  SELECT coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', sub.id,
        'order_code', sub.order_code,
        'customer_name', sub.customer_name,
        'phone', sub.phone,
        'email', sub.email,
        'city', sub.city,
        'state', sub.state,
        'subtotal', sub.subtotal,
        'discount', sub.discount,
        'shipping', sub.shipping,
        'total', sub.total,
        'status', sub.status,
        'payment_method', sub.payment_method,
        'payment_status', sub.payment_status,
        'upi_reference', sub.upi_reference,
        'tracking_number', sub.tracking_number,
        'stock_deducted', sub.stock_deducted,
        'created_at', sub.created_at,
        'item_count', (SELECT coalesce(sum(qty), 0) FROM public.order_items oi WHERE oi.order_id = sub.id)
      )
    ),
    '[]'::jsonb
  )
  INTO v_rows
  FROM (
    SELECT *
    FROM public.orders o
    WHERE (v_status IS NULL OR o.status = v_status)
      AND (
        v_search IS NULL
        OR o.order_code ILIKE '%' || v_search || '%'
        OR o.customer_name ILIKE '%' || v_search || '%'
        OR o.phone ILIKE '%' || v_search || '%'
      )
    ORDER BY o.created_at DESC
    LIMIT LEAST(GREATEST(coalesce(p_limit, 50), 1), 200)
    OFFSET GREATEST(coalesce(p_offset, 0), 0)
  ) sub;

  RETURN jsonb_build_object('orders', v_rows, 'total', v_total);
END;
$$;

-- 7.3 admin_get_order
CREATE OR REPLACE FUNCTION public.admin_get_order(
  p_token uuid,
  p_order_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_order jsonb;
  v_items jsonb;
BEGIN
  PERFORM public.assert_admin(p_token);

  SELECT to_jsonb(o.*)
  INTO v_order
  FROM public.orders o
  WHERE o.id = p_order_id;

  IF v_order IS NULL THEN
    RAISE EXCEPTION 'Order not found' USING ERRCODE = 'P0002';
  END IF;

  SELECT coalesce(jsonb_agg(to_jsonb(oi.*)), '[]'::jsonb)
  INTO v_items
  FROM public.order_items oi
  WHERE oi.order_id = p_order_id;

  RETURN v_order || jsonb_build_object('items', v_items);
END;
$$;

-- 7.4 admin_update_order_status
-- Atomically deducts stock ONCE when Confirmed + Paid; restores stock ONCE on Cancelled if deducted.
CREATE OR REPLACE FUNCTION public.admin_update_order_status(
  p_token uuid,
  p_order_id uuid,
  p_status text,
  p_payment_status text DEFAULT NULL,
  p_upi_reference text DEFAULT NULL,
  p_tracking_number text DEFAULT NULL,
  p_notes text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_order record;
  v_next_status text;
  v_next_payment_status text;
  v_item record;
  v_stock_deducted boolean;
BEGIN
  PERFORM public.assert_admin(p_token);

  SELECT *
  INTO v_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF v_order.id IS NULL THEN
    RAISE EXCEPTION 'Order not found' USING ERRCODE = 'P0002';
  END IF;

  v_next_status := coalesce(nullif(trim(p_status), ''), v_order.status);
  v_next_payment_status := coalesce(nullif(trim(p_payment_status), ''), v_order.payment_status);
  v_stock_deducted := v_order.stock_deducted;

  -- Deduct stock ONCE when order becomes Confirmed with payment_status = Paid
  IF v_next_status = 'Confirmed' AND v_next_payment_status = 'Paid' AND NOT v_stock_deducted THEN
    FOR v_item IN
      SELECT oi.product_id, sum(oi.qty)::int AS qty, min(oi.name_snapshot) AS name_snapshot
      FROM public.order_items oi
      WHERE oi.order_id = v_order.id AND oi.product_id IS NOT NULL
      GROUP BY oi.product_id
      ORDER BY oi.product_id
    LOOP
      UPDATE public.products
      SET stock = stock - v_item.qty
      WHERE id = v_item.product_id AND stock >= v_item.qty;

      IF NOT FOUND THEN
        RAISE EXCEPTION 'Insufficient stock to confirm order for "%".', v_item.name_snapshot
          USING ERRCODE = '22023';
      END IF;
    END LOOP;
    v_stock_deducted := true;
  END IF;

  -- Restore stock ONCE when cancelled if stock was previously deducted
  IF v_next_status = 'Cancelled' AND v_stock_deducted THEN
    FOR v_item IN
      SELECT oi.product_id, sum(oi.qty)::int AS qty
      FROM public.order_items oi
      WHERE oi.order_id = v_order.id AND oi.product_id IS NOT NULL
      GROUP BY oi.product_id
      ORDER BY oi.product_id
    LOOP
      UPDATE public.products
      SET stock = stock + v_item.qty
      WHERE id = v_item.product_id;
    END LOOP;
    v_stock_deducted := false;
  END IF;

  UPDATE public.orders
  SET
    status = v_next_status,
    payment_status = v_next_payment_status,
    upi_reference = coalesce(p_upi_reference, upi_reference),
    tracking_number = coalesce(p_tracking_number, tracking_number),
    notes = coalesce(p_notes, notes),
    stock_deducted = v_stock_deducted
  WHERE id = p_order_id;

  RETURN public.admin_get_order(p_token, p_order_id);
END;
$$;

-- 7.5 admin_list_products (includes inactive products for admin)
CREATE OR REPLACE FUNCTION public.admin_list_products(
  p_token uuid,
  p_search text DEFAULT NULL,
  p_category_id uuid DEFAULT NULL,
  p_only_active boolean DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_search text := nullif(trim(coalesce(p_search, '')), '');
  v_result jsonb;
BEGIN
  PERFORM public.assert_admin(p_token);

  SELECT coalesce(
    jsonb_agg(
      to_jsonb(p.*) || jsonb_build_object(
        'category_name', c.name,
        'subcategory_name', sc.name,
        'images', coalesce((
          SELECT jsonb_agg(
            jsonb_build_object(
              'id', pi.id,
              'media_id', pi.media_id,
              'position', pi.position,
              'is_main', pi.is_main,
              'storage_path', m.storage_path,
              'thumb_path', m.thumb_path
            ) ORDER BY pi.is_main DESC, pi.position ASC
          )
          FROM public.product_images pi
          JOIN public.media m ON m.id = pi.media_id
          WHERE pi.product_id = p.id
        ), '[]'::jsonb)
      ) ORDER BY p.created_at DESC
    ),
    '[]'::jsonb
  )
  INTO v_result
  FROM public.products p
  LEFT JOIN public.categories c ON c.id = p.category_id
  LEFT JOIN public.categories sc ON sc.id = p.subcategory_id
  WHERE (p_category_id IS NULL OR p.category_id = p_category_id OR p.subcategory_id = p_category_id)
    AND (p_only_active IS NULL OR p.is_active = p_only_active)
    AND (
      v_search IS NULL
      OR p.name ILIKE '%' || v_search || '%'
      OR p.sku ILIKE '%' || v_search || '%'
    );

  RETURN v_result;
END;
$$;

-- 7.6 admin_upsert_product
CREATE OR REPLACE FUNCTION public.admin_upsert_product(
  p_token uuid,
  p_payload jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_id uuid := nullif(p_payload->>'id', '')::uuid;
  v_sizes text[] := ARRAY(SELECT jsonb_array_elements_text(coalesce(p_payload->'sizes', '[]'::jsonb)));
  v_colors text[] := ARRAY(SELECT jsonb_array_elements_text(coalesce(p_payload->'colors', '[]'::jsonb)));
  v_row public.products%ROWTYPE;
BEGIN
  PERFORM public.assert_admin(p_token);

  IF v_id IS NULL THEN
    INSERT INTO public.products (
      name, slug, sku, category_id, subcategory_id, description,
      price, discount_type, discount_value, sale_price,
      stock, low_stock_alert, sizes, colors,
      is_active, is_featured, is_new_arrival, is_best_seller
    )
    VALUES (
      trim(p_payload->>'name'),
      lower(trim(p_payload->>'slug')),
      upper(trim(p_payload->>'sku')),
      (p_payload->>'category_id')::uuid,
      nullif(p_payload->>'subcategory_id', '')::uuid,
      coalesce(p_payload->>'description', ''),
      (p_payload->>'price')::numeric,
      nullif(p_payload->>'discount_type', ''),
      nullif(p_payload->>'discount_value', '')::numeric,
      nullif(p_payload->>'sale_price', '')::numeric,
      coalesce((p_payload->>'stock')::int, 0),
      coalesce((p_payload->>'low_stock_alert')::int, 5),
      v_sizes,
      v_colors,
      coalesce((p_payload->>'is_active')::boolean, true),
      coalesce((p_payload->>'is_featured')::boolean, false),
      coalesce((p_payload->>'is_new_arrival')::boolean, false),
      coalesce((p_payload->>'is_best_seller')::boolean, false)
    )
    RETURNING * INTO v_row;
  ELSE
    UPDATE public.products
    SET
      name = trim(p_payload->>'name'),
      slug = lower(trim(p_payload->>'slug')),
      sku = upper(trim(p_payload->>'sku')),
      category_id = (p_payload->>'category_id')::uuid,
      subcategory_id = nullif(p_payload->>'subcategory_id', '')::uuid,
      description = coalesce(p_payload->>'description', ''),
      price = (p_payload->>'price')::numeric,
      discount_type = nullif(p_payload->>'discount_type', ''),
      discount_value = nullif(p_payload->>'discount_value', '')::numeric,
      sale_price = nullif(p_payload->>'sale_price', '')::numeric,
      stock = coalesce((p_payload->>'stock')::int, stock),
      low_stock_alert = coalesce((p_payload->>'low_stock_alert')::int, low_stock_alert),
      sizes = v_sizes,
      colors = v_colors,
      is_active = coalesce((p_payload->>'is_active')::boolean, is_active),
      is_featured = coalesce((p_payload->>'is_featured')::boolean, is_featured),
      is_new_arrival = coalesce((p_payload->>'is_new_arrival')::boolean, is_new_arrival),
      is_best_seller = coalesce((p_payload->>'is_best_seller')::boolean, is_best_seller)
    WHERE id = v_id
    RETURNING * INTO v_row;

    IF v_row.id IS NULL THEN
      RAISE EXCEPTION 'Product not found' USING ERRCODE = 'P0002';
    END IF;
  END IF;

  RETURN to_jsonb(v_row);
END;
$$;

-- 7.7 admin_delete_product
CREATE OR REPLACE FUNCTION public.admin_delete_product(
  p_token uuid,
  p_product_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  PERFORM public.assert_admin(p_token);
  DELETE FROM public.products WHERE id = p_product_id;
  RETURN jsonb_build_object('deleted', true, 'id', p_product_id);
END;
$$;

-- 7.8 admin_set_product_images(p_token, p_product_id, p_media_ids[], p_main_media_id)
CREATE OR REPLACE FUNCTION public.admin_set_product_images(
  p_token uuid,
  p_product_id uuid,
  p_media_ids uuid[],
  p_main_media_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_idx int := 0;
  v_mid uuid;
  v_main uuid := p_main_media_id;
BEGIN
  PERFORM public.assert_admin(p_token);

  IF NOT EXISTS (SELECT 1 FROM public.products WHERE id = p_product_id) THEN
    RAISE EXCEPTION 'Product not found' USING ERRCODE = 'P0002';
  END IF;

  DELETE FROM public.product_images WHERE product_id = p_product_id;

  IF p_media_ids IS NOT NULL AND array_length(p_media_ids, 1) > 0 THEN
    IF v_main IS NULL OR NOT (v_main = ANY(p_media_ids)) THEN
      v_main := p_media_ids[1];
    END IF;

    FOREACH v_mid IN ARRAY p_media_ids
    LOOP
      INSERT INTO public.product_images (product_id, media_id, position, is_main)
      VALUES (p_product_id, v_mid, v_idx, (v_mid = v_main))
      ON CONFLICT (product_id, media_id) DO UPDATE
      SET position = EXCLUDED.position, is_main = EXCLUDED.is_main;
      v_idx := v_idx + 1;
    END LOOP;
  END IF;

  RETURN jsonb_build_object('success', true, 'product_id', p_product_id, 'count', v_idx);
END;
$$;

-- 7.9 admin_upsert_category & admin_delete_category
CREATE OR REPLACE FUNCTION public.admin_upsert_category(
  p_token uuid,
  p_payload jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_id uuid := nullif(p_payload->>'id', '')::uuid;
  v_delivery_charge numeric(10, 2) := GREATEST(0, ROUND(coalesce(nullif(p_payload->>'delivery_charge', '')::numeric, 0), 2));
  v_row public.categories%ROWTYPE;
BEGIN
  PERFORM public.assert_admin(p_token);

  IF v_id IS NULL THEN
    INSERT INTO public.categories (name, slug, parent_id, media_id, sort_order, delivery_charge, is_active)
    VALUES (
      trim(p_payload->>'name'),
      lower(trim(p_payload->>'slug')),
      nullif(p_payload->>'parent_id', '')::uuid,
      nullif(p_payload->>'media_id', '')::uuid,
      coalesce((p_payload->>'sort_order')::int, 0),
      v_delivery_charge,
      coalesce((p_payload->>'is_active')::boolean, true)
    )
    RETURNING * INTO v_row;
  ELSE
    UPDATE public.categories
    SET
      name = trim(p_payload->>'name'),
      slug = lower(trim(p_payload->>'slug')),
      parent_id = nullif(p_payload->>'parent_id', '')::uuid,
      media_id = nullif(p_payload->>'media_id', '')::uuid,
      sort_order = coalesce((p_payload->>'sort_order')::int, sort_order),
      delivery_charge = CASE
        WHEN p_payload ? 'delivery_charge' THEN v_delivery_charge
        ELSE delivery_charge
      END,
      is_active = coalesce((p_payload->>'is_active')::boolean, is_active)
    WHERE id = v_id
    RETURNING * INTO v_row;
  END IF;

  RETURN to_jsonb(v_row);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_delete_category(
  p_token uuid,
  p_category_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  PERFORM public.assert_admin(p_token);
  DELETE FROM public.categories WHERE id = p_category_id;
  RETURN jsonb_build_object('deleted', true, 'id', p_category_id);
END;
$$;

-- 7.10 admin_update_stock
CREATE OR REPLACE FUNCTION public.admin_update_stock(
  p_token uuid,
  p_product_id uuid,
  p_stock int,
  p_low_stock_alert int DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_row public.products%ROWTYPE;
BEGIN
  PERFORM public.assert_admin(p_token);

  IF p_stock < 0 THEN
    RAISE EXCEPTION 'Stock cannot be negative' USING ERRCODE = '22023';
  END IF;

  UPDATE public.products
  SET
    stock = p_stock,
    low_stock_alert = coalesce(p_low_stock_alert, low_stock_alert)
  WHERE id = p_product_id
  RETURNING * INTO v_row;

  IF v_row.id IS NULL THEN
    RAISE EXCEPTION 'Product not found' USING ERRCODE = 'P0002';
  END IF;

  RETURN to_jsonb(v_row);
END;
$$;

-- 7.11 Coupons: admin_list_coupons, admin_upsert_coupon, admin_delete_coupon
CREATE OR REPLACE FUNCTION public.admin_list_coupons(p_token uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  PERFORM public.assert_admin(p_token);
  RETURN coalesce(
    (SELECT jsonb_agg(to_jsonb(c.*) ORDER BY c.created_at DESC) FROM public.coupons c),
    '[]'::jsonb
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_upsert_coupon(
  p_token uuid,
  p_payload jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_id uuid := nullif(p_payload->>'id', '')::uuid;
  v_row public.coupons%ROWTYPE;
BEGIN
  PERFORM public.assert_admin(p_token);

  IF v_id IS NULL THEN
    INSERT INTO public.coupons (code, type, value, min_order, expires_at, is_active)
    VALUES (
      upper(trim(p_payload->>'code')),
      p_payload->>'type',
      (p_payload->>'value')::numeric,
      coalesce((p_payload->>'min_order')::numeric, 0),
      nullif(p_payload->>'expires_at', '')::timestamptz,
      coalesce((p_payload->>'is_active')::boolean, true)
    )
    RETURNING * INTO v_row;
  ELSE
    UPDATE public.coupons
    SET
      code = upper(trim(p_payload->>'code')),
      type = p_payload->>'type',
      value = (p_payload->>'value')::numeric,
      min_order = coalesce((p_payload->>'min_order')::numeric, min_order),
      expires_at = nullif(p_payload->>'expires_at', '')::timestamptz,
      is_active = coalesce((p_payload->>'is_active')::boolean, is_active)
    WHERE id = v_id
    RETURNING * INTO v_row;
  END IF;

  RETURN to_jsonb(v_row);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_delete_coupon(
  p_token uuid,
  p_coupon_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  PERFORM public.assert_admin(p_token);
  DELETE FROM public.coupons WHERE id = p_coupon_id;
  RETURN jsonb_build_object('deleted', true, 'id', p_coupon_id);
END;
$$;

-- 7.12 Shipping Zones: admin_upsert_shipping_zone, admin_delete_shipping_zone
CREATE OR REPLACE FUNCTION public.admin_upsert_shipping_zone(
  p_token uuid,
  p_payload jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_id uuid := nullif(p_payload->>'id', '')::uuid;
  v_states text[] := ARRAY(SELECT jsonb_array_elements_text(coalesce(p_payload->'states', '[]'::jsonb)));
  v_row public.shipping_zones%ROWTYPE;
BEGIN
  PERFORM public.assert_admin(p_token);

  IF v_id IS NULL THEN
    INSERT INTO public.shipping_zones (name, states, charge, est_days_min, est_days_max, is_active)
    VALUES (
      trim(p_payload->>'name'),
      v_states,
      coalesce((p_payload->>'charge')::numeric, 0),
      coalesce((p_payload->>'est_days_min')::int, 2),
      coalesce((p_payload->>'est_days_max')::int, 7),
      coalesce((p_payload->>'is_active')::boolean, true)
    )
    RETURNING * INTO v_row;
  ELSE
    UPDATE public.shipping_zones
    SET
      name = trim(p_payload->>'name'),
      states = v_states,
      charge = coalesce((p_payload->>'charge')::numeric, charge),
      est_days_min = coalesce((p_payload->>'est_days_min')::int, est_days_min),
      est_days_max = coalesce((p_payload->>'est_days_max')::int, est_days_max),
      is_active = coalesce((p_payload->>'is_active')::boolean, is_active)
    WHERE id = v_id
    RETURNING * INTO v_row;
  END IF;

  RETURN to_jsonb(v_row);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_delete_shipping_zone(
  p_token uuid,
  p_zone_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  PERFORM public.assert_admin(p_token);
  DELETE FROM public.shipping_zones WHERE id = p_zone_id;
  RETURN jsonb_build_object('deleted', true, 'id', p_zone_id);
END;
$$;

-- 7.13 Settings & Policies: admin_get_all_settings, admin_update_setting, admin_update_policy
CREATE OR REPLACE FUNCTION public.admin_get_all_settings(p_token uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  PERFORM public.assert_admin(p_token);
  RETURN coalesce(
    (SELECT jsonb_object_agg(key, value) FROM public.settings),
    '{}'::jsonb
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_update_setting(
  p_token uuid,
  p_key text,
  p_value jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_key text := trim(coalesce(p_key, ''));
  v_val jsonb := p_value;
BEGIN
  PERFORM public.assert_admin(p_token);

  IF v_key = '' THEN
    RAISE EXCEPTION 'Setting key is required' USING ERRCODE = '22023';
  END IF;

  -- Policy invariant: COD is always disabled
  IF v_key = 'cod_enabled' THEN
    v_val := 'false'::jsonb;
  END IF;

  INSERT INTO public.settings (key, value)
  VALUES (v_key, v_val)
  ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;

  RETURN jsonb_build_object('key', v_key, 'value', v_val);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_update_policy(
  p_token uuid,
  p_slug text,
  p_title text,
  p_body text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_row public.policies%ROWTYPE;
BEGIN
  PERFORM public.assert_admin(p_token);

  INSERT INTO public.policies (slug, title, body, updated_at)
  VALUES (lower(trim(p_slug)), trim(p_title), p_body, now())
  ON CONFLICT (slug) DO UPDATE
  SET title = EXCLUDED.title, body = EXCLUDED.body, updated_at = now()
  RETURNING * INTO v_row;

  RETURN to_jsonb(v_row);
END;
$$;

-- 7.14 Hero Slides & Banners
CREATE OR REPLACE FUNCTION public.admin_upsert_hero_slide(
  p_token uuid,
  p_payload jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_id uuid := nullif(p_payload->>'id', '')::uuid;
  v_row public.hero_slides%ROWTYPE;
BEGIN
  PERFORM public.assert_admin(p_token);

  IF v_id IS NULL THEN
    INSERT INTO public.hero_slides (title, subtitle, button_text, button_link, media_id, sort_order, is_active)
    VALUES (
      trim(p_payload->>'title'),
      coalesce(p_payload->>'subtitle', ''),
      coalesce(nullif(trim(p_payload->>'button_text'), ''), 'Shop the Collection'),
      coalesce(nullif(trim(p_payload->>'button_link'), ''), '/collections'),
      nullif(p_payload->>'media_id', '')::uuid,
      coalesce((p_payload->>'sort_order')::int, 0),
      coalesce((p_payload->>'is_active')::boolean, true)
    )
    RETURNING * INTO v_row;
  ELSE
    UPDATE public.hero_slides
    SET
      title = trim(p_payload->>'title'),
      subtitle = coalesce(p_payload->>'subtitle', ''),
      button_text = coalesce(nullif(trim(p_payload->>'button_text'), ''), button_text),
      button_link = coalesce(nullif(trim(p_payload->>'button_link'), ''), button_link),
      media_id = nullif(p_payload->>'media_id', '')::uuid,
      sort_order = coalesce((p_payload->>'sort_order')::int, sort_order),
      is_active = coalesce((p_payload->>'is_active')::boolean, is_active)
    WHERE id = v_id
    RETURNING * INTO v_row;
  END IF;

  RETURN to_jsonb(v_row);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_delete_hero_slide(
  p_token uuid,
  p_slide_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  PERFORM public.assert_admin(p_token);
  DELETE FROM public.hero_slides WHERE id = p_slide_id;
  RETURN jsonb_build_object('deleted', true, 'id', p_slide_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_upsert_banner(
  p_token uuid,
  p_payload jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_row public.banners%ROWTYPE;
BEGIN
  PERFORM public.assert_admin(p_token);

  INSERT INTO public.banners (key, title, subtitle, button_text, button_link, media_id, updated_at)
  VALUES (
    lower(trim(p_payload->>'key')),
    trim(p_payload->>'title'),
    coalesce(p_payload->>'subtitle', ''),
    coalesce(nullif(trim(p_payload->>'button_text'), ''), 'Explore'),
    coalesce(nullif(trim(p_payload->>'button_link'), ''), '/collections'),
    nullif(p_payload->>'media_id', '')::uuid,
    now()
  )
  ON CONFLICT (key) DO UPDATE
  SET
    title = EXCLUDED.title,
    subtitle = EXCLUDED.subtitle,
    button_text = EXCLUDED.button_text,
    button_link = EXCLUDED.button_link,
    media_id = EXCLUDED.media_id,
    updated_at = now()
  RETURNING * INTO v_row;

  RETURN to_jsonb(v_row);
END;
$$;

-- 7.15 admin_list_customers (aggregated from orders) & admin_list_messages
CREATE OR REPLACE FUNCTION public.admin_list_customers(
  p_token uuid,
  p_search text DEFAULT NULL,
  p_limit int DEFAULT 50,
  p_offset int DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_search text := nullif(trim(coalesce(p_search, '')), '');
  v_rows jsonb;
BEGIN
  PERFORM public.assert_admin(p_token);

  SELECT coalesce(
    jsonb_agg(
      jsonb_build_object(
        'phone', c.phone,
        'customer_name', c.customer_name,
        'email', c.email,
        'city', c.city,
        'state', c.state,
        'orders_count', c.orders_count,
        'total_spent', c.total_spent,
        'last_order_at', c.last_order_at
      )
    ),
    '[]'::jsonb
  )
  INTO v_rows
  FROM (
    SELECT
      o.phone,
      (array_agg(o.customer_name ORDER BY o.created_at DESC))[1] AS customer_name,
      (array_agg(o.email ORDER BY o.created_at DESC))[1] AS email,
      (array_agg(o.city ORDER BY o.created_at DESC))[1] AS city,
      (array_agg(o.state ORDER BY o.created_at DESC))[1] AS state,
      count(*) AS orders_count,
      coalesce(sum(CASE WHEN o.status <> 'Cancelled' THEN o.total ELSE 0 END), 0) AS total_spent,
      max(o.created_at) AS last_order_at
    FROM public.orders o
    WHERE v_search IS NULL
      OR o.customer_name ILIKE '%' || v_search || '%'
      OR o.phone ILIKE '%' || v_search || '%'
      OR o.email ILIKE '%' || v_search || '%'
    GROUP BY o.phone
    ORDER BY max(o.created_at) DESC
    LIMIT LEAST(GREATEST(coalesce(p_limit, 50), 1), 200)
    OFFSET GREATEST(coalesce(p_offset, 0), 0)
  ) c;

  RETURN v_rows;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_list_messages(
  p_token uuid,
  p_limit int DEFAULT 50,
  p_offset int DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  PERFORM public.assert_admin(p_token);
  RETURN coalesce(
    (
      SELECT jsonb_agg(to_jsonb(m.*))
      FROM (
        SELECT * FROM public.messages
        ORDER BY created_at DESC
        LIMIT LEAST(GREATEST(coalesce(p_limit, 50), 1), 200)
        OFFSET GREATEST(coalesce(p_offset, 0), 0)
      ) m
    ),
    '[]'::jsonb
  );
END;
$$;

-- 7.16 admin_reports (sales by day, by month, by category, top products)
CREATE OR REPLACE FUNCTION public.admin_reports(
  p_token uuid,
  p_days int DEFAULT 30
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_days int := LEAST(GREATEST(coalesce(p_days, 30), 7), 365);
  v_by_day jsonb;
  v_by_month jsonb;
  v_by_category jsonb;
  v_top_products jsonb;
BEGIN
  PERFORM public.assert_admin(p_token);

  SELECT coalesce(
    jsonb_agg(
      jsonb_build_object('date', d.day, 'orders', d.order_count, 'revenue', d.revenue)
      ORDER BY d.day ASC
    ),
    '[]'::jsonb
  )
  INTO v_by_day
  FROM (
    SELECT
      to_char(date_trunc('day', o.created_at), 'YYYY-MM-DD') AS day,
      count(*) AS order_count,
      coalesce(sum(o.total), 0) AS revenue
    FROM public.orders o
    WHERE o.status <> 'Cancelled'
      AND o.payment_status = 'Paid'
      AND o.created_at >= (now() - make_interval(days => v_days))
    GROUP BY 1
  ) d;

  SELECT coalesce(
    jsonb_agg(
      jsonb_build_object('month', m.month_key, 'orders', m.order_count, 'revenue', m.revenue)
      ORDER BY m.month_key ASC
    ),
    '[]'::jsonb
  )
  INTO v_by_month
  FROM (
    SELECT
      to_char(date_trunc('month', o.created_at), 'YYYY-MM') AS month_key,
      count(*) AS order_count,
      coalesce(sum(o.total), 0) AS revenue
    FROM public.orders o
    WHERE o.status <> 'Cancelled'
      AND o.payment_status = 'Paid'
      AND o.created_at >= (now() - interval '12 months')
    GROUP BY 1
  ) m;

  SELECT coalesce(
    jsonb_agg(
      jsonb_build_object('category', c.category_name, 'units', c.units, 'revenue', c.revenue)
      ORDER BY c.revenue DESC
    ),
    '[]'::jsonb
  )
  INTO v_by_category
  FROM (
    SELECT
      coalesce(cat.name, 'Others') AS category_name,
      coalesce(sum(oi.qty), 0) AS units,
      coalesce(sum(oi.qty * oi.unit_price), 0) AS revenue
    FROM public.order_items oi
    JOIN public.orders o ON o.id = oi.order_id
    LEFT JOIN public.products p ON p.id = oi.product_id
    LEFT JOIN public.categories cat ON cat.id = p.category_id
    WHERE o.status <> 'Cancelled' AND o.payment_status = 'Paid'
    GROUP BY 1
  ) c;

  SELECT coalesce(
    jsonb_agg(
      jsonb_build_object(
        'product_id', tp.product_id,
        'name', tp.name_snapshot,
        'sku', tp.sku_snapshot,
        'units_sold', tp.units_sold,
        'revenue', tp.revenue
      )
      ORDER BY tp.revenue DESC
    ),
    '[]'::jsonb
  )
  INTO v_top_products
  FROM (
    SELECT
      oi.product_id,
      (array_agg(oi.name_snapshot ORDER BY o.created_at DESC))[1] AS name_snapshot,
      (array_agg(oi.sku_snapshot ORDER BY o.created_at DESC))[1] AS sku_snapshot,
      sum(oi.qty) AS units_sold,
      sum(oi.qty * oi.unit_price) AS revenue
    FROM public.order_items oi
    JOIN public.orders o ON o.id = oi.order_id
    WHERE o.status <> 'Cancelled' AND o.payment_status = 'Paid'
    GROUP BY oi.product_id
    ORDER BY sum(oi.qty * oi.unit_price) DESC
    LIMIT 10
  ) tp;

  RETURN jsonb_build_object(
    'sales_by_day', v_by_day,
    'sales_by_month', v_by_month,
    'sales_by_category', v_by_category,
    'top_products', v_top_products
  );
END;
$$;

-- 7.17 Media: admin_register_media & admin_delete_media
DROP FUNCTION IF EXISTS public.admin_register_media(uuid, text, text, int, int, int);
CREATE OR REPLACE FUNCTION public.admin_register_media(
  p_token uuid,
  p_storage_path text,
  p_thumb_path text DEFAULT NULL,
  p_width int DEFAULT NULL,
  p_height int DEFAULT NULL,
  p_size_bytes int DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_media_id uuid;
  v_path text := trim(coalesce(p_storage_path, ''));
BEGIN
  PERFORM public.assert_admin(p_token);

  IF v_path = '' OR position('..' in v_path) > 0 THEN
    RAISE EXCEPTION 'Invalid storage path' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.media (storage_path, thumb_path, width, height, size_bytes)
  VALUES (v_path, nullif(trim(coalesce(p_thumb_path, '')), ''), p_width, p_height, p_size_bytes)
  RETURNING id INTO v_media_id;

  RETURN v_media_id;
END;
$$;

DROP FUNCTION IF EXISTS public.admin_delete_media(uuid, uuid);
CREATE OR REPLACE FUNCTION public.admin_delete_media(
  p_token uuid,
  p_media_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_media record;
BEGIN
  PERFORM public.assert_admin(p_token);

  SELECT id, storage_path, thumb_path
  INTO v_media
  FROM public.media
  WHERE id = p_media_id;

  IF v_media.id IS NULL THEN
    RAISE EXCEPTION 'Media record not found' USING ERRCODE = 'P0002';
  END IF;

  DELETE FROM public.media WHERE id = p_media_id;

  -- Returned paths allow the admin-upload Edge Function to remove files from ahra-media bucket
  RETURN jsonb_build_object(
    'id', v_media.id,
    'storage_path', v_media.storage_path,
    'thumb_path', v_media.thumb_path
  );
END;
$$;

-- Grant schema USAGE and EXECUTE on public & admin RPCs to anon/authenticated
-- (PostgREST returns 404 when anon lacks USAGE on schema or EXECUTE on the RPC;
--  all admin_* functions enforce assert_admin(p_token) internally.)
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_login(text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_logout(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_change_password(uuid, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.validate_coupon(text, numeric) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.place_order(jsonb) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.track_order(text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_dashboard_stats(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_list_orders(uuid, text, text, int, int) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_get_order(uuid, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_update_order_status(uuid, uuid, text, text, text, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_list_products(uuid, text, uuid, boolean) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_upsert_product(uuid, jsonb) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_product(uuid, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_product_images(uuid, uuid, uuid[], uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_upsert_category(uuid, jsonb) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_category(uuid, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_update_stock(uuid, uuid, int, int) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_list_coupons(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_upsert_coupon(uuid, jsonb) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_coupon(uuid, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_upsert_shipping_zone(uuid, jsonb) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_shipping_zone(uuid, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_get_all_settings(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_update_setting(uuid, text, jsonb) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_update_policy(uuid, text, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_upsert_hero_slide(uuid, jsonb) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_hero_slide(uuid, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_upsert_banner(uuid, jsonb) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_list_customers(uuid, text, int, int) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_list_messages(uuid, int, int) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_reports(uuid, int) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_register_media(uuid, text, text, int, int, int) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_media(uuid, uuid) TO anon, authenticated;
-- assert_admin is intended for internal & service-role validation only
REVOKE ALL ON FUNCTION public.assert_admin(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.assert_admin(uuid) TO service_role;

-- ============================================================================
-- 8. INITIAL SEED DATA
-- ============================================================================

-- 8.1 Seed Admin Account (Temporary password: ChangeMe@Ahra2026 — CHANGE IMMEDIATELY)
INSERT INTO public.admins (username, password_hash)
VALUES ('admin', crypt('ChangeMe@Ahra2026', gen_salt('bf', 10)))
ON CONFLICT (username) DO NOTHING;

-- 8.2 Seed Shipping Zones
INSERT INTO public.shipping_zones (name, states, charge, est_days_min, est_days_max, is_active)
VALUES
  ('Tamil Nadu', ARRAY['Tamil Nadu'], 0, 2, 4, true),
  ('Other Indian States', ARRAY[]::text[], 100, 4, 7, true)
ON CONFLICT (name) DO NOTHING;

-- 8.3 Seed Store Settings
INSERT INTO public.settings (key, value)
VALUES
  ('whatsapp_number', '"919585262522"'::jsonb),
  ('email', '"ahrafancy@gmail.com"'::jsonb),
  ('instagram', '"ahra_fashion"'::jsonb),
  ('upi_id', '""'::jsonb),
  ('upi_qr_media_id', 'null'::jsonb),
  ('free_delivery_enabled', 'false'::jsonb),
  ('free_delivery_threshold', '1999'::jsonb),
  ('cod_enabled', 'false'::jsonb),
  ('upi_enabled', 'true'::jsonb),
  ('hero_slide_interval_seconds', '3'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- 8.4 Seed Policies
INSERT INTO public.policies (slug, title, body)
VALUES
  (
    'return-refund',
    'Return & Refund Policy',
    E'No Return and No Refund.\n\nOnce an order is placed with AHRA FASHION | JEWELS, it cannot be cancelled, returned, exchanged, or refunded. Please verify sizes, measurements, and product details carefully before completing your UPI payment. For any pre-purchase sizing or styling assistance, reach out to us at ahrafancy@gmail.com or DM @ahra_fashion on Instagram.'
  ),
  (
    'shipping-delivery',
    'Shipping & Delivery Policy',
    E'All over India Delivery Available.\n\n• Tamil Nadu: Free Delivery (Estimated 2–4 business days).\n• Other Indian States: Extra shipping charges apply as calculated at checkout (Estimated 4–7 business days).\n• Orders are processed within 1–2 working days after UPI payment confirmation.\n• Tracking details are shared once your parcel is dispatched.'
  ),
  (
    'payment',
    'Payment Information',
    E'UPI Only & No COD.\n\nWe accept prepaid UPI payments only via GPay, PhonePe, Paytm, BHIM, or any UPI app (confirmed via WhatsApp / UPI reference). Cash on Delivery (COD) is strictly not available.'
  ),
  (
    'privacy',
    'Privacy Policy',
    E'AHRA FASHION | JEWELS collects only the information needed to fulfill your order—such as your name, mobile number, email address, and shipping address. We never sell or share your personal details with third parties outside our courier partners.'
  ),
  (
    'terms',
    'Terms & Conditions',
    E'By placing an order on www.ahrafashion.in, you agree to our UPI-only payment policy, state-wise shipping charges, and strict No Return and No Refund policy. Minor colour variations may occur due to photography lighting and screen calibration.'
  ),
  (
    'faq',
    'Frequently Asked Questions',
    E'Q: Do you deliver across India?\nA: Yes, all over India delivery is available. Delivery is free within Tamil Nadu, with extra shipping charges for other states.\n\nQ: Is Cash on Delivery (COD) available?\nA: No, we accept UPI payments only (No COD).\n\nQ: Can I return or cancel my order?\nA: No. We follow a strict No Return and No Refund policy once an order is placed.\n\nQ: How do I track my order?\nA: Visit the Track Order page and enter your AHRA Order ID along with your 10-digit mobile number.'
  )
ON CONFLICT (slug) DO NOTHING;

-- Refresh Supabase PostgREST schema cache so all tables and RPCs work immediately
NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- HOW TO CHANGE AN ADMIN PASSWORD LATER (Run in Supabase SQL Editor)
-- ============================================================================
-- SET search_path TO public, extensions;
-- UPDATE public.admins
-- SET password_hash = crypt('YOUR_STRONG_NEW_PASSWORD', gen_salt('bf', 10))
-- WHERE lower(username) = 'admin';
-- DELETE FROM public.admin_sessions
-- WHERE admin_id = (SELECT id FROM public.admins WHERE lower(username) = 'admin');
-- DELETE FROM public.login_attempts
-- WHERE lower(username) = 'admin';

