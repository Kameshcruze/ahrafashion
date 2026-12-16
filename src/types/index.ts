export type ProductCategory = string;

export interface Product {
  id: string;
  slug: string;
  name: string;
  sku: string;
  category: ProductCategory;
  subcategory: string;
  price: number;
  sale_price: number | null;
  discount_percent?: number | null;
  description: string;
  sizes: string[];
  colors?: string[];
  stock_quantity: number;
  low_stock_alert?: number;
  is_featured?: boolean;
  is_new_arrival?: boolean;
  is_best_seller?: boolean;
  status: 'active' | 'draft' | 'archived';
  image_paths: string[];
  rating?: number;
  review_count?: number;
  created_at?: string;
}

export interface CartItem {
  productId: string;
  slug: string;
  name: string;
  category: ProductCategory;
  categoryId?: string;
  subcategoryId?: string | null;
  price: number;
  salePrice: number | null;
  size: string | null;
  quantity: number;
  imagePath: string;
  sku?: string;
}

export interface WishlistItem {
  productId: string;
  slug: string;
  name: string;
  category: ProductCategory;
  price: number;
  salePrice: number | null;
  imagePath: string;
}

export type OrderStatus = 'Processing' | 'Shipped' | 'Delivered' | 'Cancelled';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}

export interface NavSubItem {
  label: string;
  to: string;
  description?: string;
}

export interface NavItem {
  label: string;
  to: string;
  children?: NavSubItem[];
}
