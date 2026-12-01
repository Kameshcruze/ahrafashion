import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ToastProvider } from './context/ToastContext';
import { StoreProvider } from './context/StoreContext';
import { ToastContainer } from './components/ui/ToastContainer';
import { StorefrontLayout } from './components/layout/StorefrontLayout';
import { AdminLayout } from './components/layout/AdminLayout';
import { HomePage } from './pages/HomePage';
import { StorefrontPageScaffold } from './pages/StorefrontPageScaffold';
import { NotFoundPage } from './pages/NotFoundPage';
import { AdminSectionScaffold } from './pages/AdminSectionScaffold';

export default function App() {
  return (
    <ToastProvider>
      <StoreProvider>
        <BrowserRouter>
          <Routes>
            {/* Storefront Routes */}
            <Route element={<StorefrontLayout />}>
              <Route path="/" element={<HomePage />} />

              <Route
                path="/dresses"
                element={
                  <StorefrontPageScaffold
                    title="Women's Dresses"
                    breadcrumbLabel="Dresses"
                    description="Explore handcrafted Anarkalis, designer sarees, festive kurtis, and tailored co-ord sets curated for every celebration."
                    showTrustStrip
                  />
                }
              />
              <Route
                path="/dresses/:subcategory"
                element={
                  <StorefrontPageScaffold
                    title="Women's Dresses"
                    breadcrumbLabel="Dresses"
                    description="Curated silhouettes crafted with intricate embroidery and breathable elegance."
                    showTrustStrip
                  />
                }
              />

              <Route
                path="/jewellery"
                element={
                  <StorefrontPageScaffold
                    title="Jewellery"
                    breadcrumbLabel="Jewellery"
                    description="Discover Kundan necklace sets, temple jhumkas, heirloom bangles, and bridal pairings."
                    showTrustStrip
                  />
                }
              />
              <Route
                path="/jewellery/:subcategory"
                element={
                  <StorefrontPageScaffold
                    title="Jewellery"
                    breadcrumbLabel="Jewellery"
                    description="Timeless imitation and festive jewellery designed to elevate every look."
                    showTrustStrip
                  />
                }
              />

              <Route
                path="/collections"
                element={
                  <StorefrontPageScaffold
                    title="Collections"
                    breadcrumbLabel="Collections"
                    description="Browse seasonal edits pairing statement dresses with matching jewellery."
                    showTrustStrip
                  />
                }
              />
              <Route
                path="/new-arrivals"
                element={
                  <StorefrontPageScaffold
                    title="New Arrivals"
                    breadcrumbLabel="New Arrivals"
                    description="The latest additions to AHRA Fashion & Jewels."
                    showTrustStrip
                  />
                }
              />
              <Route
                path="/best-sellers"
                element={
                  <StorefrontPageScaffold
                    title="Best Sellers"
                    breadcrumbLabel="Best Sellers"
                    description="Most-loved dresses and statement jewels chosen by our customers across India."
                    showTrustStrip
                  />
                }
              />

              <Route
                path="/product/:slug"
                element={
                  <StorefrontPageScaffold
                    title="Product Details"
                    breadcrumbLabel="Product"
                    description="Detailed craftsmanship, sizing guide, and UPI checkout options."
                    mode="product"
                    showTrustStrip
                  />
                }
              />

              <Route
                path="/cart"
                element={
                  <StorefrontPageScaffold
                    title="Your Cart"
                    breadcrumbLabel="Cart"
                    description="Review your selected pieces before proceeding to secure UPI checkout."
                    mode="cart"
                  />
                }
              />
              <Route
                path="/checkout"
                element={
                  <StorefrontPageScaffold
                    title="Checkout"
                    breadcrumbLabel="Checkout"
                    description="Enter your delivery address and complete your order securely via UPI (No COD)."
                    mode="checkout"
                  />
                }
              />
              <Route
                path="/order-confirmation/:orderId"
                element={
                  <StorefrontPageScaffold
                    title="Thank You for Your Order"
                    breadcrumbLabel="Order Confirmation"
                    description="Your order has been received and is being processed by Ahra Fashion."
                    mode="track-order"
                  />
                }
              />
              <Route
                path="/track-order"
                element={
                  <StorefrontPageScaffold
                    title="Track Order"
                    breadcrumbLabel="Track Order"
                    description="Enter your AHRA Order ID and mobile number to check live dispatch status."
                    mode="track-order"
                    showTrustStrip
                  />
                }
              />
              <Route
                path="/wishlist"
                element={
                  <StorefrontPageScaffold
                    title="Your Wishlist"
                    breadcrumbLabel="Wishlist"
                    description="Your saved dresses and jewellery pieces, stored locally on this device."
                    mode="wishlist"
                  />
                }
              />

              <Route
                path="/contact"
                element={
                  <StorefrontPageScaffold
                    title="Contact Us"
                    breadcrumbLabel="Contact Us"
                    description="Reach us via Instagram @ahra_fashion or email ahrafancy@gmail.com for order and styling assistance."
                    mode="contact"
                    showTrustStrip
                  />
                }
              />
              <Route
                path="/policies/shipping"
                element={
                  <StorefrontPageScaffold
                    title="Shipping & Delivery Policy"
                    breadcrumbLabel="Shipping & Delivery"
                    description="All over India delivery available. Free delivery within Tamil Nadu; extra shipping charges apply for other states."
                    mode="policy"
                    showTrustStrip
                  />
                }
              />
              <Route
                path="/policies/payment"
                element={
                  <StorefrontPageScaffold
                    title="Payment Information"
                    breadcrumbLabel="Payment Information"
                    description="We accept UPI payments only (GPay, PhonePe, Paytm, BHIM). Cash on Delivery (COD) is not available."
                    mode="policy"
                    showTrustStrip
                  />
                }
              />
              <Route
                path="/policies/returns"
                element={
                  <StorefrontPageScaffold
                    title="Delivery & Return Policy"
                    breadcrumbLabel="Return & Refund Policy"
                    description="Strict No Return and No Refund policy once an order is placed."
                    mode="policy"
                    showTrustStrip
                  />
                }
              />
              <Route
                path="/faq"
                element={
                  <StorefrontPageScaffold
                    title="Frequently Asked Questions"
                    breadcrumbLabel="FAQ"
                    description="Answers regarding sizing, Tamil Nadu free shipping, UPI payments, and order dispatch timelines."
                    mode="policy"
                    showTrustStrip
                  />
                }
              />

              {/* 404 Catch-all */}
              <Route path="*" element={<NotFoundPage />} />
            </Route>

            {/* Admin Dashboard Routes */}
            <Route path="/admin" element={<AdminLayout />}>
              <Route
                index
                element={
                  <AdminSectionScaffold
                    title="Dashboard Overview"
                    subtitle="Admin analytics, recent orders, low stock alerts, and custom admins-table authentication will connect here."
                  />
                }
              />
              <Route
                path="login"
                element={
                  <AdminSectionScaffold
                    title="Admin Login"
                    subtitle="Custom admins-table authentication portal (no Supabase Auth)."
                  />
                }
              />
              <Route
                path="orders"
                element={
                  <AdminSectionScaffold
                    title="Orders Management"
                    subtitle="Search orders, verify UPI payments, and update Processing, Shipped, or Delivered statuses."
                  />
                }
              />
              <Route
                path="products"
                element={
                  <AdminSectionScaffold
                    title="All Products"
                    subtitle="Manage dresses and jewellery inventory, pricing, discounts, and Supabase Storage media."
                  />
                }
              />
              <Route
                path="products/new"
                element={
                  <AdminSectionScaffold
                    title="Add / Edit Product"
                    subtitle="Create products with SKU, sizes, pricing, discount calculation, and image uploads."
                  />
                }
              />
              <Route
                path="categories"
                element={
                  <AdminSectionScaffold
                    title="Categories"
                    subtitle="Organize Dresses and Jewellery categories and subcategories."
                  />
                }
              />
              <Route
                path="inventory"
                element={
                  <AdminSectionScaffold
                    title="Inventory & Low Stock Alerts"
                    subtitle="Monitor stock quantities and replenish low-stock pieces."
                  />
                }
              />
              <Route
                path="customers"
                element={
                  <AdminSectionScaffold
                    title="Customers"
                    subtitle="View customer directory and order histories."
                  />
                }
              />
              <Route
                path="payments"
                element={
                  <AdminSectionScaffold
                    title="Payments (UPI)"
                    subtitle="Track UPI transactions and configure UPI payment details."
                  />
                }
              />
              <Route
                path="shipping"
                element={
                  <AdminSectionScaffold
                    title="Delivery & Shipping"
                    subtitle="Configure Tamil Nadu free delivery and other-state shipping charges."
                  />
                }
              />
              <Route
                path="discounts"
                element={
                  <AdminSectionScaffold
                    title="Discounts & Offers"
                    subtitle="Manage promo codes and seasonal festival offers."
                  />
                }
              />
              <Route
                path="settings"
                element={
                  <AdminSectionScaffold
                    title="Policies & Settings"
                    subtitle="Maintain return, shipping, payment, and privacy policies."
                  />
                }
              />
              <Route
                path="reports"
                element={
                  <AdminSectionScaffold
                    title="Reports"
                    subtitle="Sales overview and category performance reports."
                  />
                }
              />
            </Route>
          </Routes>
        </BrowserRouter>
        <ToastContainer />
      </StoreProvider>
    </ToastProvider>
  );
}
