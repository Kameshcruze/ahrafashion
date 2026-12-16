// Auto-aligned TypeScript schema types for AHRA FASHION | JEWELS Supabase backend

export type DiscountType = 'percent' | 'flat';

export type OrderStatus =
  | 'Pending Payment'
  | 'Confirmed'
  | 'Processing'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled';

export type PaymentStatus = 'Unpaid' | 'Paid';

export type UploadFolder = 'products' | 'categories' | 'hero' | 'banners' | 'settings';

export type PublicSettingKey =
  | 'whatsapp_number'
  | 'email'
  | 'instagram'
  | 'upi_enabled'
  | 'cod_enabled'
  | 'free_delivery_enabled'
  | 'free_delivery_threshold'
  | 'hero_slide_interval_seconds';

export type AllSettingKey = PublicSettingKey | 'upi_id' | 'upi_qr_media_id';

export type PolicySlug =
  | 'return-refund'
  | 'shipping-delivery'
  | 'payment'
  | 'privacy'
  | 'terms'
  | 'faq';

// ============================================================================
// TABLE ROW TYPES
// ============================================================================

export interface DbAdmin {
  id: string;
  username: string;
  password_hash: string;
  created_at: string;
}

export interface DbAdminSession {
  token: string;
  admin_id: string;
  created_at: string;
  expires_at: string;
}

export interface DbLoginAttempt {
  id: string;
  username: string;
  attempted_at: string;
  success: boolean;
}

export interface DbMedia {
  id: string;
  storage_path: string;
  thumb_path: string | null;
  width: number | null;
  height: number | null;
  size_bytes: number | null;
  created_at: string;
}

export interface DbCategory {
  id: string;
  name: string;
  slug: string;
  parent_id: string | null;
  media_id: string | null;
  sort_order: number;
  delivery_charge?: number;
  is_active: boolean;
  created_at: string;
}

export interface DbProduct {
  id: string;
  name: string;
  slug: string;
  sku: string;
  category_id: string;
  subcategory_id: string | null;
  description: string;
  price: number;
  discount_type: DiscountType | null;
  discount_value: number | null;
  sale_price: number | null;
  stock: number;
  low_stock_alert: number;
  hasSizes?: boolean;
  sizes: string[];
  colors: string[];
  is_active: boolean;
  is_featured: boolean;
  is_new_arrival: boolean;
  is_best_seller: boolean;
  created_at: string;
  updated_at: string;
}

export interface DbProductImage {
  id: string;
  product_id: string;
  media_id: string;
  position: number;
  is_main: boolean;
}

export interface DbHeroSlide {
  id: string;
  title: string;
  subtitle: string;
  button_text: string;
  button_link: string;
  media_id: string | null;
  sort_order: number;
  is_active: boolean;
  created_at: string;
}

export interface DbBanner {
  id: string;
  key: string;
  title: string;
  subtitle: string;
  button_text: string;
  button_link: string;
  media_id: string | null;
  updated_at: string;
}

export interface DbOrder {
  id: string;
  order_code: string;
  customer_name: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  coupon_code: string | null;
  status: OrderStatus;
  payment_method: string;
  payment_status: PaymentStatus;
  upi_reference: string | null;
  tracking_number: string | null;
  notes: string | null;
  stock_deducted: boolean;
  created_at: string;
}

export interface DbOrderItem {
  id: string;
  order_id: string;
  product_id: string | null;
  name_snapshot: string;
  sku_snapshot: string;
  size: string | null;
  qty: number;
  unit_price: number;
  image_path_snapshot: string | null;
}

export interface DbCoupon {
  id: string;
  code: string;
  type: DiscountType;
  value: number;
  min_order: number;
  expires_at: string | null;
  is_active: boolean;
  usage_count: number;
  created_at: string;
}

export interface DbShippingZone {
  id: string;
  name: string;
  states: string[];
  charge: number;
  est_days_min: number;
  est_days_max: number;
  is_active: boolean;
}

export interface DbSetting {
  key: AllSettingKey | string;
  value: unknown;
}

export interface DbPolicy {
  slug: PolicySlug | string;
  title: string;
  body: string;
  updated_at: string;
}

export interface DbMessage {
  id: string;
  name: string;
  email: string;
  message: string;
  created_at: string;
}

// ============================================================================
// RPC REQUEST & RESPONSE TYPES
// ============================================================================

export interface AdminLoginResult {
  token: string;
  expires_at: string;
  username: string;
}

export interface ValidateCouponResult {
  valid: boolean;
  discount: number;
  coupon_code?: string;
  type?: DiscountType;
  value?: number;
  message: string;
}

export interface PlaceOrderItemPayload {
  product_id: string;
  qty: number;
  size?: string | null;
}

export interface PlaceOrderPayload {
  customer_name: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  coupon_code?: string | null;
  notes?: string | null;
  items: PlaceOrderItemPayload[];
}

export interface PlaceOrderResult {
  order_id: string;
  order_code: string;
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
}

export interface TrackOrderResult {
  order_code: string;
  customer_name: string;
  city: string;
  state: string;
  pincode: string;
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  coupon_code: string | null;
  status: OrderStatus;
  payment_method: string;
  payment_status: PaymentStatus;
  tracking_number: string | null;
  created_at: string;
  items: DbOrderItem[];
}

export interface AdminDashboardStats {
  total_orders: number;
  pending_orders: number;
  total_revenue: number;
  total_products: number;
  total_customers: number;
  low_stock_products: Array<{
    id: string;
    name: string;
    sku: string;
    stock: number;
    low_stock_alert: number;
    image_path: string | null;
  }>;
  recent_orders: Array<{
    id: string;
    order_code: string;
    customer_name: string;
    total: number;
    payment_status: PaymentStatus;
    status: OrderStatus;
    created_at: string;
    item_count: number;
  }>;
  category_sales: Array<{
    category: string;
    revenue: number;
  }>;
}

export interface AdminCustomerSummary {
  phone: string;
  customer_name: string;
  email: string;
  city: string;
  state: string;
  orders_count: number;
  total_spent: number;
  last_order_at: string;
}

export interface AdminReportsResult {
  sales_by_day: Array<{ date: string; orders: number; revenue: number }>;
  sales_by_month: Array<{ month: string; orders: number; revenue: number }>;
  sales_by_category: Array<{ category: string; units: number; revenue: number }>;
  top_products: Array<{
    product_id: string | null;
    name: string;
    sku: string;
    units_sold: number;
    revenue: number;
  }>;
}

// ============================================================================
// EDGE FUNCTION (admin-upload) TYPES
// ============================================================================

export interface SignUploadRequest {
  action: 'sign-upload';
  token: string;
  folder: UploadFolder;
  contentType: 'image/webp';
  sizeBytes: number;
  includeThumb?: boolean;
  thumbSizeBytes?: number;
}

export interface SignUploadResponse {
  bucket: string;
  storage_path: string;
  signed_url: string;
  upload_token: string;
  thumb: {
    thumb_path: string;
    signed_url: string;
    upload_token: string;
  } | null;
}

export interface DeleteMediaRequest {
  action: 'delete-media';
  token: string;
  mediaId: string;
}

export interface DeleteMediaResponse {
  deleted: boolean;
  media_id: string;
  removed_paths?: string[];
  storage_warning?: string;
}
