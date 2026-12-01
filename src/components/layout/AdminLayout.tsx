import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Home,
  ShoppingBag,
  Package,
  Users,
  CreditCard,
  Truck,
  Tag,
  Settings,
  BarChart3,
  LogOut,
  Menu,
  X,
  ChevronDown,
  Store,
} from 'lucide-react';
import { BrandLogo } from '../ui/BrandLogo';

const PRODUCT_SUB_LINKS = [
  { label: 'All Products', to: '/admin/products' },
  { label: 'Add Product', to: '/admin/products/new' },
  { label: 'Categories', to: '/admin/categories' },
  { label: 'Inventory', to: '/admin/inventory' },
];

export function AdminLayout() {
  const { pathname } = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [productsOpen, setProductsOpen] = useState(true);

  const navLinkClass = (isActive: boolean) =>
    `flex items-center justify-between gap-3 px-4 py-2.5 rounded-[6px] text-sm transition-all ${
      isActive
        ? 'bg-admin-gold-gradient text-admin-sidebar font-bold shadow-sm'
        : 'text-cream/80 hover:text-cream hover:bg-white/5 font-normal'
    }`;

  const sidebarContent = (
    <div className="flex flex-col h-full bg-admin-sidebar text-cream">
      {/* Admin Brand Logo */}
      <div className="px-6 pt-7 pb-6 flex items-center justify-center relative border-b border-white/10">
        <Link to="/admin" onClick={() => setMobileOpen(false)} aria-label="AHRA Admin Dashboard">
          <BrandLogo variant="admin" />
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close admin sidebar"
          className="lg:hidden absolute right-3 top-4 p-2 text-cream/70 hover:text-cream"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav aria-label="Admin Navigation" className="flex-1 overflow-y-auto px-3 py-5 space-y-1">
        <NavLink
          to="/admin"
          end
          onClick={() => setMobileOpen(false)}
          className={({ isActive }) => navLinkClass(isActive)}
        >
          <span className="flex items-center gap-3">
            <Home className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Dashboard</span>
          </span>
        </NavLink>

        <NavLink
          to="/admin/orders"
          onClick={() => setMobileOpen(false)}
          className={({ isActive }) => navLinkClass(isActive)}
        >
          <span className="flex items-center gap-3">
            <ShoppingBag className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Orders</span>
          </span>
        </NavLink>

        {/* Expandable Products Group */}
        <div>
          <button
            type="button"
            onClick={() => setProductsOpen((prev) => !prev)}
            aria-expanded={productsOpen}
            className="w-full flex items-center justify-between gap-3 px-4 py-2.5 rounded-[6px] text-sm text-cream/85 hover:text-cream hover:bg-white/5 transition-colors"
          >
            <span className="flex items-center gap-3">
              <Package className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Products</span>
            </span>
            <ChevronDown
              className={`w-4 h-4 text-cream/60 transition-transform ${
                productsOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          {productsOpen && (
            <div className="mt-1 pl-11 pr-2 space-y-1">
              {PRODUCT_SUB_LINKS.map((sub) => {
                const active = pathname === sub.to;
                return (
                  <Link
                    key={sub.to}
                    to={sub.to}
                    onClick={() => setMobileOpen(false)}
                    className={`block py-1.5 px-2.5 rounded-[4px] text-xs transition-colors ${
                      active
                        ? 'text-gold-light font-bold bg-white/5'
                        : 'text-cream/65 hover:text-cream'
                    }`}
                  >
                    {sub.label}
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        <NavLink
          to="/admin/customers"
          onClick={() => setMobileOpen(false)}
          className={({ isActive }) => navLinkClass(isActive)}
        >
          <span className="flex items-center gap-3">
            <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Customers</span>
          </span>
        </NavLink>

        <NavLink
          to="/admin/payments"
          onClick={() => setMobileOpen(false)}
          className={({ isActive }) => navLinkClass(isActive)}
        >
          <span className="flex items-center gap-3">
            <CreditCard className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Payments (UPI)</span>
          </span>
        </NavLink>

        <NavLink
          to="/admin/shipping"
          onClick={() => setMobileOpen(false)}
          className={({ isActive }) => navLinkClass(isActive)}
        >
          <span className="flex items-center gap-3">
            <Truck className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Delivery &amp; Shipping</span>
          </span>
        </NavLink>

        <NavLink
          to="/admin/discounts"
          onClick={() => setMobileOpen(false)}
          className={({ isActive }) => navLinkClass(isActive)}
        >
          <span className="flex items-center gap-3">
            <Tag className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Discounts &amp; Offers</span>
          </span>
        </NavLink>

        <NavLink
          to="/admin/settings"
          onClick={() => setMobileOpen(false)}
          className={({ isActive }) => navLinkClass(isActive)}
        >
          <span className="flex items-center gap-3">
            <Settings className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Policies &amp; Settings</span>
          </span>
        </NavLink>

        <NavLink
          to="/admin/reports"
          onClick={() => setMobileOpen(false)}
          className={({ isActive }) => navLinkClass(isActive)}
        >
          <span className="flex items-center gap-3">
            <BarChart3 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Reports</span>
          </span>
        </NavLink>
      </nav>

      {/* Bottom Actions */}
      <div className="p-3 border-t border-white/10 space-y-1">
        <Link
          to="/"
          className="flex items-center gap-3 px-4 py-2.5 rounded-[6px] text-sm text-cream/75 hover:text-gold-light hover:bg-white/5 transition-colors"
        >
          <Store className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>View Storefront</span>
        </Link>
        <Link
          to="/admin/login"
          className="flex items-center gap-3 px-4 py-2.5 rounded-[6px] text-sm text-cream/75 hover:text-error hover:bg-white/5 transition-colors"
        >
          <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Admin Login</span>
        </Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-cream text-espresso flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-black/20">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 bg-black/50"
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[82vw] h-full">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Admin Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-card border-b border-border px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open admin sidebar"
              className="lg:hidden p-2 -ml-2 text-espresso hover:text-gold-dark rounded-[4px]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h1 className="font-serif text-xl sm:text-2xl font-semibold text-espresso leading-tight">
                Admin Console
              </h1>
              <p className="text-xs text-muted">Ahra Fashion | Jewels Management</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-gold/20 border border-gold/40 text-primary font-serif font-semibold flex items-center justify-center">
              A
            </div>
            <div className="hidden sm:block text-right">
              <p className="text-xs font-bold text-espresso leading-tight">Admin</p>
              <p className="text-[11px] text-muted">Ahra Fashion</p>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
