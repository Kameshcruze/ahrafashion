import { isSupabaseConfigured, supabase } from './supabase';
import type { StorefrontProduct } from '../utils/catalogFilter';
import type {
  DbPolicy,
  DbShippingZone,
  PlaceOrderPayload,
  PlaceOrderResult,
  TrackOrderResult,
  ValidateCouponResult,
} from '../types/database';
import {
  SEED_CATEGORIES,
  SEED_DEMO_TRACK_ORDER,
  SEED_HERO_SLIDES,
  SEED_JEWELLERY_BANNER,
  SEED_POLICIES,
  SEED_PRODUCTS,
  SEED_PUBLIC_SETTINGS,
  SEED_SHIPPING_ZONES,
  type PublicStoreSettings,
  type StorefrontBanner,
  type StorefrontCategory,
  type StorefrontHeroSlide,
} from '../data/seedCatalog';
import { normalizeIndianPhone } from './adminUploadValidation';
import {
  CATEGORY_DELIVERY_BANNER_KEY,
  computeCategoryDeliveryShipping,
  formatWhatsAppPhone,
  normalizeDeliveryCharge,
  parseCategoryDeliveryMap,
} from '../utils/checkout';
import { getEffectivePrice } from '../utils/cart';
import {
  findPreviewOrderByCodeAndPhone,
  getPreviewCategories,
  getPreviewHeroSlideIntervalSeconds,
  getPreviewHeroSlides,
  getPreviewProducts,
  getPreviewStockOverride,
  recordPreviewCustomerOrder,
} from './adminApi';
import { toFriendlyErrorMessage } from '../utils/friendlyErrors';
import {
  HERO_CAROUSEL_BANNER_KEY,
  normalizeHeroSlideIntervalSeconds,
  parseHeroMobileMeta,
  resolveHeroSlideTitle,
  sanitizeSlideNavigationLink,
} from '../utils/heroCarousel';

type RawRelation<T> = T | T[] | null | undefined;

function unwrapOne<T>(rel: RawRelation<T>): T | null {
  if (!rel) return null;
  return Array.isArray(rel) ? (rel[0] ?? null) : rel;
}

export async function fetchHeroSlides(): Promise<StorefrontHeroSlide[]> {
  if (!isSupabaseConfigured || !supabase) {
    const previewSlides = getPreviewHeroSlides();
    if (previewSlides.length === 0) return SEED_HERO_SLIDES;
    return previewSlides.map((s, idx) => {
      const mobileMeta = parseHeroMobileMeta(s.subtitle);
      return {
        id: s.id,
        eyebrow: idx === 0 ? 'NEW COLLECTION' : idx === 1 ? 'AHRA JEWELS' : 'SIGNATURE SETS',
        title: resolveHeroSlideTitle(s.title, s.sort_order),
        subtitle: '',
        buttonText: s.button_text || 'Shop the Collection',
        buttonLink: sanitizeSlideNavigationLink(s.button_link),
        mediaPath: s.preview_url || s.storage_path || null,
        mobileMediaPath: s.mobile_preview_url || s.mobile_storage_path || mobileMeta.storagePath || null,
        sortOrder: s.sort_order,
      };
    });
  }

  const { data, error } = await supabase
    .from('hero_slides')
    .select('id, title, subtitle, button_text, button_link, sort_order, media:media_id(storage_path)')
    .eq('is_active', true)
    .order('sort_order', { ascending: true });

  if (error || !data || data.length === 0) {
    return SEED_HERO_SLIDES;
  }

  return data.map((row, idx) => {
    const media = unwrapOne<{ storage_path: string }>(row.media as RawRelation<{ storage_path: string }>);
    const sortOrder = Number(row.sort_order ?? idx + 1);
    const mobileMeta = parseHeroMobileMeta(row.subtitle as string | null | undefined);
    return {
      id: row.id as string,
      eyebrow: idx === 0 ? 'NEW COLLECTION' : idx === 1 ? 'AHRA JEWELS' : 'SIGNATURE SETS',
      title: resolveHeroSlideTitle(row.title as string | null | undefined, sortOrder),
      subtitle: '',
      buttonText: (row.button_text as string) || 'Shop the Collection',
      buttonLink: sanitizeSlideNavigationLink(row.button_link as string | null | undefined),
      mediaPath: media?.storage_path ?? null,
      mobileMediaPath: mobileMeta.storagePath,
      sortOrder,
    };
  });
}

export async function fetchJewelleryBanner(): Promise<StorefrontBanner> {
  if (!isSupabaseConfigured || !supabase) {
    return SEED_JEWELLERY_BANNER;
  }

  const { data, error } = await supabase
    .from('banners')
    .select('key, title, subtitle, button_text, button_link, media:media_id(storage_path)')
    .eq('key', 'jewellery_feature')
    .maybeSingle();

  if (error || !data) {
    return SEED_JEWELLERY_BANNER;
  }

  const media = unwrapOne<{ storage_path: string }>(data.media as RawRelation<{ storage_path: string }>);
  return {
    key: data.key as string,
    title: data.title as string,
    subtitle: (data.subtitle as string) || '',
    buttonText: (data.button_text as string) || 'Shop Jewellery',
    buttonLink: (data.button_link as string) || '/jewellery',
    mediaPath: media?.storage_path ?? null,
  };
}

export async function fetchCategories(): Promise<StorefrontCategory[]> {
  if (!isSupabaseConfigured || !supabase) {
    const previewCats = getPreviewCategories().filter((c) => c.is_active);
    if (previewCats.length === 0) return SEED_CATEGORIES;
    const byId = new Map<string, { slug: string }>();
    for (const c of previewCats) {
      byId.set(c.id, { slug: c.slug });
    }
    return previewCats.map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      parentId: c.parent_id,
      parentSlug: c.parent_id ? (byId.get(c.parent_id)?.slug.toLowerCase() ?? null) : null,
      mediaPath: c.preview_url || c.storage_path || null,
      sortOrder: c.sort_order,
      deliveryCharge: normalizeDeliveryCharge(c.delivery_charge),
    }));
  }

  const [{ data, error }, { data: chargeBanner }] = await Promise.all([
    supabase
      .from('categories')
      .select('*, media:media_id(storage_path)')
      .eq('is_active', true)
      .order('sort_order', { ascending: true }),
    supabase
      .from('banners')
      .select('subtitle')
      .eq('key', CATEGORY_DELIVERY_BANNER_KEY)
      .maybeSingle(),
  ]);

  if (error || !data || data.length === 0) {
    return SEED_CATEGORIES;
  }

  const chargeMap = parseCategoryDeliveryMap(chargeBanner?.subtitle as string | null | undefined);

  const byId = new Map<string, { slug: string }>();
  for (const row of data) {
    byId.set(row.id as string, { slug: row.slug as string });
  }

  return data.map((row) => {
    const media = unwrapOne<{ storage_path: string }>(row.media as RawRelation<{ storage_path: string }>);
    const id = row.id as string;
    const parentId = (row.parent_id as string | null) ?? null;
    const parentSlugRaw = parentId ? byId.get(parentId)?.slug : null;
    const parentSlug = parentSlugRaw ? parentSlugRaw.toLowerCase() : null;
    const rawDbCharge = (row as Record<string, unknown>).delivery_charge;
    const deliveryCharge = id in chargeMap ? chargeMap[id] : normalizeDeliveryCharge(rawDbCharge);

    return {
      id,
      name: row.name as string,
      slug: row.slug as string,
      parentId,
      parentSlug,
      mediaPath: media?.storage_path ?? null,
      sortOrder: Number(row.sort_order ?? 0),
      deliveryCharge,
    };
  });
}

export async function fetchProducts(): Promise<StorefrontProduct[]> {
  if (!isSupabaseConfigured || !supabase) {
    const previewCats = getPreviewCategories();
    const catById = new Map(previewCats.map((c) => [c.id, c]));
    const previewProds = getPreviewProducts().filter((p) => p.is_active);
    if (previewProds.length === 0) {
      return SEED_PRODUCTS.map((p) => {
        const liveStock = getPreviewStockOverride(p.id);
        return liveStock !== null ? { ...p, stock: liveStock } : p;
      });
    }
    return previewProds.map((p) => {
      const cat = catById.get(p.category_id);
      const sub = p.subcategory_id ? catById.get(p.subcategory_id) : undefined;
      const catSlug = cat?.slug?.trim().toLowerCase() || 'uncategorized';
      const sizes = Array.isArray(p.sizes) ? p.sizes : [];
      const liveStock = getPreviewStockOverride(p.id);
      return {
        id: p.id,
        name: p.name,
        slug: p.slug,
        sku: p.sku,
        categoryId: p.category_id,
        categorySlug: catSlug,
        categoryName: p.category_name ?? cat?.name ?? 'Collection',
        subcategoryId: p.subcategory_id ?? null,
        subcategorySlug: sub?.slug?.trim().toLowerCase() || catSlug,
        subcategoryName: p.subcategory_name ?? sub?.name ?? cat?.name ?? 'Collection',
        description: p.description,
        price: p.price,
        discountType: p.discount_type,
        discountValue: p.discount_value,
        salePrice: p.sale_price,
        stock: liveStock !== null ? liveStock : p.stock,
        lowStockAlert: p.low_stock_alert,
        hasSizes: sizes.length > 0,
        sizes,
        colors: Array.isArray(p.colors) ? p.colors : [],
        isActive: p.is_active,
        isFeatured: p.is_featured,
        isNewArrival: p.is_new_arrival,
        isBestSeller: p.is_best_seller,
        createdAt: p.created_at,
        images: p.images.map((im) => ({
          id: im.id,
          mediaId: im.media_id,
          storagePath: im.preview_url || im.storage_path,
          thumbPath: im.thumb_path,
          position: im.position,
          isMain: im.is_main,
        })),
      };
    });
  }

  const { data, error } = await supabase
    .from('products')
    .select(
      `
      id, name, slug, sku, category_id, subcategory_id, description,
      price, discount_type, discount_value, sale_price, stock, low_stock_alert,
      sizes, colors, is_active, is_featured, is_new_arrival, is_best_seller, created_at,
      category:category_id(id, name, slug),
      subcategory:subcategory_id(id, name, slug),
      product_images(id, media_id, position, is_main, media:media_id(storage_path, thumb_path))
      `,
    )
    .eq('is_active', true)
    .order('created_at', { ascending: false });

  if (error || !data || data.length === 0) {
    return SEED_PRODUCTS;
  }

  return data.map((row) => {
    const category = unwrapOne<{ id: string; name: string; slug: string }>(
      row.category as RawRelation<{ id: string; name: string; slug: string }>,
    );
    const subcategory = unwrapOne<{ id: string; name: string; slug: string }>(
      row.subcategory as RawRelation<{ id: string; name: string; slug: string }>,
    );
    const rawImages = Array.isArray(row.product_images) ? row.product_images : [];

    const images = rawImages
      .map((img: Record<string, unknown>) => {
        const media = unwrapOne<{ storage_path: string; thumb_path: string | null }>(
          img.media as RawRelation<{ storage_path: string; thumb_path: string | null }>,
        );
        return {
          id: String(img.id ?? ''),
          mediaId: String(img.media_id ?? ''),
          storagePath: media?.storage_path ?? '',
          thumbPath: media?.thumb_path ?? null,
          position: Number(img.position ?? 0),
          isMain: Boolean(img.is_main),
        };
      })
      .sort((a, b) => Number(b.isMain) - Number(a.isMain) || a.position - b.position);

    const catSlug = category?.slug?.trim().toLowerCase() || 'uncategorized';
    const sizes = Array.isArray(row.sizes) ? (row.sizes as string[]) : [];

    return {
      id: row.id as string,
      name: row.name as string,
      slug: row.slug as string,
      sku: row.sku as string,
      categoryId: (row.category_id as string) || '',
      categorySlug: catSlug,
      categoryName: category?.name ?? (catSlug === 'jewellery' ? 'Jewellery' : 'Collection'),
      subcategoryId: (row.subcategory_id as string | null) ?? null,
      subcategorySlug: subcategory?.slug?.trim().toLowerCase() || catSlug,
      subcategoryName: subcategory?.name ?? (category?.name ?? 'Collection'),
      description: (row.description as string) || '',
      price: Number(row.price ?? 0),
      discountType: (row.discount_type as 'percent' | 'flat' | null) ?? null,
      discountValue: row.discount_value !== null ? Number(row.discount_value) : null,
      salePrice: row.sale_price !== null ? Number(row.sale_price) : null,
      stock: Number(row.stock ?? 0),
      lowStockAlert: Number(row.low_stock_alert ?? 5),
      hasSizes: sizes.length > 0,
      sizes,
      colors: Array.isArray(row.colors) ? (row.colors as string[]) : [],
      isActive: Boolean(row.is_active),
      isFeatured: Boolean(row.is_featured),
      isNewArrival: Boolean(row.is_new_arrival),
      isBestSeller: Boolean(row.is_best_seller),
      createdAt: (row.created_at as string) || new Date().toISOString(),
      images,
    };
  });
}

export async function fetchProductBySlug(slug: string): Promise<{
  product: StorefrontProduct | null;
  related: StorefrontProduct[];
}> {
  const all = await fetchProducts();
  const product = all.find((p) => p.slug === slug) ?? null;
  if (!product) {
    return { product: null, related: [] };
  }

  const related = all
    .filter((p) => p.id !== product.id && p.categorySlug === product.categorySlug)
    .slice(0, 4);

  return { product, related };
}

export async function fetchPolicies(): Promise<DbPolicy[]> {
  if (!isSupabaseConfigured || !supabase) {
    return SEED_POLICIES;
  }

  const { data, error } = await supabase
    .from('policies')
    .select('slug, title, body, updated_at');

  if (error || !data || data.length === 0) {
    return SEED_POLICIES;
  }

  return data as DbPolicy[];
}

export async function fetchPublicSettings(): Promise<PublicStoreSettings> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      ...SEED_PUBLIC_SETTINGS,
      hero_slide_interval_seconds: getPreviewHeroSlideIntervalSeconds(),
    };
  }

  const [{ data, error }, { data: heroTimingBanner }] = await Promise.all([
    supabase.from('settings').select('key, value'),
    supabase
      .from('banners')
      .select('subtitle, button_text')
      .eq('key', HERO_CAROUSEL_BANNER_KEY)
      .maybeSingle(),
  ]);

  const map = new Map<string, unknown>(
    !error && Array.isArray(data) ? data.map((r) => [r.key as string, r.value]) : [],
  );

  const rawInterval =
    map.get('hero_slide_interval_seconds') ??
    heroTimingBanner?.subtitle ??
    heroTimingBanner?.button_text;

  if (error && !heroTimingBanner) {
    return SEED_PUBLIC_SETTINGS;
  }

  return {
    whatsapp_number: formatWhatsAppPhone(
      String(map.get('whatsapp_number') ?? SEED_PUBLIC_SETTINGS.whatsapp_number),
    ),
    email: String(map.get('email') ?? SEED_PUBLIC_SETTINGS.email),
    instagram: String(map.get('instagram') ?? SEED_PUBLIC_SETTINGS.instagram),
    upi_enabled: Boolean(map.get('upi_enabled') ?? true),
    cod_enabled: false,
    free_delivery_enabled: Boolean(map.get('free_delivery_enabled') ?? false),
    free_delivery_threshold: Number(map.get('free_delivery_threshold') ?? 1999),
    hero_slide_interval_seconds: normalizeHeroSlideIntervalSeconds(rawInterval),
  };
}

export async function fetchShippingZones(): Promise<DbShippingZone[]> {
  if (!isSupabaseConfigured || !supabase) {
    return SEED_SHIPPING_ZONES;
  }

  const { data, error } = await supabase
    .from('shipping_zones')
    .select('id, name, states, charge, est_days_min, est_days_max, is_active')
    .eq('is_active', true)
    .order('charge', { ascending: true });

  if (error || !data || data.length === 0) {
    return SEED_SHIPPING_ZONES;
  }

  return data.map((row) => ({
    id: String(row.id),
    name: String(row.name),
    states: Array.isArray(row.states) ? (row.states as string[]) : [],
    charge: Number(row.charge ?? 100),
    est_days_min: Number(row.est_days_min ?? 3),
    est_days_max: Number(row.est_days_max ?? 7),
    is_active: Boolean(row.is_active),
  }));
}

export async function placeCustomerOrder(
  payload: PlaceOrderPayload,
): Promise<PlaceOrderResult> {
  // Never pass client prices or totals; only customer info, coupon_code, and item ids/sizes/qtys.
  const sanitizedPayload: PlaceOrderPayload = {
    customer_name: payload.customer_name.trim(),
    phone: normalizeIndianPhone(payload.phone),
    email: payload.email.trim(),
    address: payload.address.trim(),
    city: payload.city.trim(),
    state: payload.state.trim(),
    pincode: payload.pincode.trim(),
    coupon_code: payload.coupon_code ? payload.coupon_code.trim().toUpperCase() : null,
    notes: payload.notes?.trim() || null,
    items: payload.items.map((item) => ({
      product_id: item.product_id,
      qty: Math.max(1, Math.floor(item.qty)),
      size: item.size ?? null,
    })),
  };

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc('place_order', {
      payload: sanitizedPayload,
    });
    if (error) {
      throw new Error(
        toFriendlyErrorMessage(error.message, 'Unable to place your order. Please try again.'),
      );
    }
    const result = data as PlaceOrderResult;
    return {
      order_id: String(result.order_id),
      order_code: String(result.order_code),
      subtotal: Number(result.subtotal),
      discount: Number(result.discount),
      shipping: Number(result.shipping),
      total: Number(result.total),
    };
  }

  // Deterministic preview fallback matching Postgres place_order RPC logic
  if (sanitizedPayload.items.length === 0) {
    throw new Error('Order must contain at least one item.');
  }

  const previewProducts = getPreviewProducts();
  const previewCategories = getPreviewCategories();

  // Aggregate quantities per product to check stock accurately across sizes
  const qtyByProduct = new Map<string, number>();
  for (const item of sanitizedPayload.items) {
    qtyByProduct.set(item.product_id, (qtyByProduct.get(item.product_id) ?? 0) + item.qty);
  }

  let subtotal = 0;
  for (const [productId, totalQty] of qtyByProduct.entries()) {
    const product = previewProducts.find((p) => p.id === productId && p.is_active);
    if (!product) {
      throw new Error('One or more products in your cart are no longer available.');
    }
    if (product.stock < totalQty) {
      throw new Error(`Insufficient stock for "${product.name}". Available: ${product.stock}.`);
    }
    const unitPrice = getEffectivePrice(product.price, product.sale_price);
    subtotal += unitPrice * totalQty;
  }

  let discount = 0;
  if (sanitizedPayload.coupon_code) {
    const couponCheck = await validateCouponCode(sanitizedPayload.coupon_code, subtotal);
    if (!couponCheck.valid) {
      throw new Error(couponCheck.message || 'Invalid coupon code.');
    }
    discount = couponCheck.discount;
  }

  const deliveryQuote = computeCategoryDeliveryShipping({
    items: sanitizedPayload.items.map((item) => ({
      productId: item.product_id,
      quantity: item.qty,
    })),
    categories: previewCategories.map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      parentId: c.parent_id,
      deliveryCharge: c.delivery_charge ?? 0,
    })),
    products: previewProducts.map((p) => ({
      id: p.id,
      categoryId: p.category_id,
      subcategoryId: p.subcategory_id,
    })),
  });

  const shipping = deliveryQuote.totalCharge;
  const total = Math.max(0, subtotal - discount) + shipping;
  const orderCode = `AHRA${Math.floor(100000 + Math.random() * 900000)}`;
  const orderId = crypto.randomUUID ? crypto.randomUUID() : `preview-${Date.now()}`;

  // Sync newly placed preview order into shared admin + Track Order preview store
  const orderItems = sanitizedPayload.items.map((item, idx) => {
    const product = previewProducts.find((p) => p.id === item.product_id)!;
    return {
      id: `${orderId}-item-${idx + 1}`,
      order_id: orderId,
      product_id: product.id,
      name_snapshot: product.name,
      sku_snapshot: product.sku,
      size: item.size ?? null,
      qty: item.qty,
      unit_price: getEffectivePrice(product.price, product.sale_price),
      image_path_snapshot: product.images[0]?.storage_path ?? null,
    };
  });

  recordPreviewCustomerOrder({
    id: orderId,
    order_code: orderCode,
    customer_name: sanitizedPayload.customer_name,
    phone: sanitizedPayload.phone,
    email: sanitizedPayload.email,
    address: sanitizedPayload.address,
    city: sanitizedPayload.city,
    state: sanitizedPayload.state,
    pincode: sanitizedPayload.pincode,
    subtotal,
    discount,
    shipping,
    total,
    coupon_code: sanitizedPayload.coupon_code ?? null,
    status: 'Pending Payment',
    payment_method: 'UPI (via WhatsApp)',
    payment_status: 'Unpaid',
    upi_reference: null,
    tracking_number: null,
    notes: sanitizedPayload.notes ?? null,
    stock_deducted: false,
    created_at: new Date().toISOString(),
    items: orderItems,
  });

  return {
    order_id: orderId,
    order_code: orderCode,
    subtotal,
    discount,
    shipping,
    total,
  };
}

export async function validateCouponCode(
  code: string,
  subtotal: number,
): Promise<ValidateCouponResult> {
  const cleanCode = code.trim().toUpperCase();
  if (!cleanCode) {
    return { valid: false, discount: 0, message: 'Please enter a coupon code.' };
  }

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc('validate_coupon', {
      p_code: cleanCode,
      p_subtotal: subtotal,
    });
    if (error) {
      return {
        valid: false,
        discount: 0,
        message: toFriendlyErrorMessage(error.message, 'Could not apply coupon. Please try again.'),
      };
    }
    return data as ValidateCouponResult;
  }

  // Deterministic preview fallback matching supabase/seed.sql coupons
  if (cleanCode === 'FESTIVE10') {
    if (subtotal < 999) {
      return { valid: false, discount: 0, message: 'Minimum order of ₹999 required for FESTIVE10.' };
    }
    return {
      valid: true,
      coupon_code: 'FESTIVE10',
      type: 'percent',
      value: 10,
      discount: Math.round(subtotal * 0.1),
      message: '10% festive discount applied.',
    };
  }

  if (cleanCode === 'AHRA200') {
    if (subtotal < 1499) {
      return { valid: false, discount: 0, message: 'Minimum order of ₹1,499 required for AHRA200.' };
    }
    return {
      valid: true,
      coupon_code: 'AHRA200',
      type: 'flat',
      value: 200,
      discount: Math.min(200, subtotal),
      message: '₹200 flat discount applied.',
    };
  }

  return { valid: false, discount: 0, message: 'Invalid or expired coupon code.' };
}

export async function trackCustomerOrder(
  orderCode: string,
  phone: string,
): Promise<TrackOrderResult | null> {
  const cleanCode = orderCode.trim().toUpperCase();
  const cleanPhone = normalizeIndianPhone(phone);

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc('track_order', {
      p_code: cleanCode,
      p_phone: cleanPhone,
    });
    if (error) {
      throw new Error(
        toFriendlyErrorMessage(
          error.message,
          'Unable to look up your order right now. Please try again.',
        ),
      );
    }
    return (data as TrackOrderResult | null) ?? null;
  }

  // Live lookup against shared preview store (reflects admin status/payment updates immediately)
  const matched = findPreviewOrderByCodeAndPhone(cleanCode, cleanPhone);
  if (matched) {
    return {
      order_code: matched.order_code,
      customer_name: matched.customer_name,
      city: matched.city,
      state: matched.state,
      pincode: matched.pincode,
      subtotal: matched.subtotal,
      discount: matched.discount,
      shipping: matched.shipping,
      total: matched.total,
      coupon_code: matched.coupon_code,
      status: matched.status,
      payment_method: matched.payment_method,
      payment_status: matched.payment_status,
      tracking_number: matched.tracking_number,
      created_at: matched.created_at,
      items: matched.items,
    };
  }

  if (cleanCode === SEED_DEMO_TRACK_ORDER.order_code && cleanPhone === '9585262522') {
    return SEED_DEMO_TRACK_ORDER;
  }

  return null;
}

export async function submitContactMessage(payload: {
  name: string;
  email: string;
  message: string;
}): Promise<{ ok: true }> {
  const name = payload.name.trim();
  const email = payload.email.trim();
  const message = payload.message.trim();

  if (!name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || message.length < 3) {
    throw new Error('Please fill in your name, a valid email address, and your message.');
  }

  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('messages').insert([{ name, email, message }]);
    if (error) {
      throw new Error(
        toFriendlyErrorMessage(error.message, 'Could not send your message. Please try again.'),
      );
    }
  }

  return { ok: true };
}
