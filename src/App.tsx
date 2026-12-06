import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ToastProvider } from './context/ToastContext';
import { StoreProvider } from './context/StoreContext';
import { AdminAuthProvider } from './context/AdminAuthContext';
import { ToastContainer } from './components/ui/ToastContainer';
import { StorefrontLayout } from './components/layout/StorefrontLayout';
import { AdminLayout } from './components/layout/AdminLayout';
import { HomePage } from './pages/HomePage';
import { ListingPage } from './pages/ListingPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { CartPage } from './pages/CartPage';
import { WishlistPage } from './pages/WishlistPage';
import { TrackOrderPage } from './pages/TrackOrderPage';
import { ContactPage } from './pages/ContactPage';
import { AboutPage } from './pages/AboutPage';
import { PolicyPage } from './pages/PolicyPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { OrderConfirmationPage } from './pages/OrderConfirmationPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { AdminLoginPage } from './pages/admin/AdminLoginPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminOrdersPage } from './pages/admin/AdminOrdersPage';
import { AdminProductsPage } from './pages/admin/AdminProductsPage';
import { AdminProductFormPage } from './pages/admin/AdminProductFormPage';
import { AdminCategoriesPage } from './pages/admin/AdminCategoriesPage';
import { AdminInventoryPage } from './pages/admin/AdminInventoryPage';
import { AdminCustomersPage } from './pages/admin/AdminCustomersPage';
import { AdminPaymentsPage } from './pages/admin/AdminPaymentsPage';
import { AdminShippingPage } from './pages/admin/AdminShippingPage';
import { AdminDiscountsPage } from './pages/admin/AdminDiscountsPage';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage';
import { AdminReportsPage } from './pages/admin/AdminReportsPage';
import { RouteSeo } from './components/seo/RouteSeo';

export default function App() {
  return (
    <ToastProvider>
      <AdminAuthProvider>
        <StoreProvider>
          <BrowserRouter>
            <RouteSeo />
            <Routes>
              {/* Storefront Routes */}
              <Route element={<StorefrontLayout />}>
                <Route path="/" element={<HomePage />} />

                {/* Listings */}
                <Route path="/dresses" element={<Navigate to="/collections" replace />} />
                <Route path="/dresses/:subcategory" element={<Navigate to="/collections" replace />} />
                <Route path="/jewellery" element={<ListingPage mode="jewellery" />} />
                <Route path="/jewellery/:subcategory" element={<ListingPage mode="jewellery" />} />
                <Route path="/category/:categorySlug" element={<ListingPage mode="category" />} />
                <Route path="/category/:categorySlug/:subcategory" element={<ListingPage mode="category" />} />
                <Route path="/collections" element={<ListingPage mode="collections" />} />
                <Route path="/new-arrivals" element={<ListingPage mode="new-arrivals" />} />
                <Route path="/best-sellers" element={<ListingPage mode="best-sellers" />} />

                {/* Product Detail */}
                <Route path="/product/:slug" element={<ProductDetailPage />} />

                {/* Cart, Wishlist & Track Order */}
                <Route path="/cart" element={<CartPage />} />
                <Route path="/wishlist" element={<WishlistPage />} />
                <Route path="/track-order" element={<TrackOrderPage />} />

                {/* Checkout & Order Confirmation (WhatsApp UPI Flow) */}
                <Route path="/checkout" element={<CheckoutPage />} />
                <Route path="/order-confirmation/:orderId" element={<OrderConfirmationPage />} />

                {/* Informational & Policy Pages */}
                <Route path="/contact" element={<ContactPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/policies" element={<PolicyPage activeSlug="return-refund" />} />
                <Route path="/policies/returns" element={<PolicyPage activeSlug="return-refund" />} />
                <Route path="/policies/shipping" element={<PolicyPage activeSlug="shipping-delivery" />} />
                <Route path="/policies/payment" element={<PolicyPage activeSlug="payment" />} />
                <Route path="/policies/privacy" element={<PolicyPage activeSlug="privacy" />} />
                <Route path="/policies/terms" element={<PolicyPage activeSlug="terms" />} />
                <Route path="/faq" element={<PolicyPage activeSlug="faq" />} />

                {/* 404 Catch-all */}
                <Route path="*" element={<NotFoundPage />} />
              </Route>

              {/* Admin Login (Public, standalone outside AdminLayout) */}
              <Route path="/admin/login" element={<AdminLoginPage />} />

              {/* Protected Admin Dashboard Routes */}
              <Route path="/admin" element={<AdminLayout />}>
                <Route index element={<AdminDashboardPage />} />
                <Route path="orders" element={<AdminOrdersPage />} />
                <Route path="products" element={<AdminProductsPage />} />
                <Route path="products/new" element={<AdminProductFormPage />} />
                <Route path="products/:id/edit" element={<AdminProductFormPage />} />
                <Route path="categories" element={<AdminCategoriesPage />} />
                <Route path="inventory" element={<AdminInventoryPage />} />
                <Route path="customers" element={<AdminCustomersPage />} />
                <Route path="payments" element={<AdminPaymentsPage />} />
                <Route path="shipping" element={<AdminShippingPage />} />
                <Route path="discounts" element={<AdminDiscountsPage />} />
                <Route path="settings" element={<AdminSettingsPage />} />
                <Route path="reports" element={<AdminReportsPage />} />
              </Route>
            </Routes>
          </BrowserRouter>
          <ToastContainer />
        </StoreProvider>
      </AdminAuthProvider>
    </ToastProvider>
  );
}
