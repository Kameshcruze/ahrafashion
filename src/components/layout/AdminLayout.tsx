import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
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
  ChevronLeft,
  ChevronRight,
  Store,
  Bell,
  KeyRound,
  Clock,
} from 'lucide-react';
import { BrandLogo } from '../ui/BrandLogo';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { useToast } from '../../context/ToastContext';
import { adminListOrders, type AdminOrderListItem } from '../../lib/adminApi';
import { formatINR } from '../../utils/cart';
import { ChangePasswordModal } from '../admin/ChangePasswordModal';

const PRODUCT_SUB_LINKS = [
  { label: 'All Products', to: '/admin/products' },
  { label: 'Add Product', to: '/admin/products/new' },
  { label: 'Categories', to: '/admin/categories' },
  { label: 'Inventory', to: '/admin/inventory' },
];

export function AdminLayout() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated, token, username, logout } = useAdminAuth();
  const { showToast } = useToast();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [productsOpen, setProductsOpen] = useState(true);
  const [bellOpen, setBellOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [changePwOpen, setChangePwOpen] = useState(false);
  const [pendingOrders, setPendingOrders] = useState<AdminOrderListItem[]>([]);

  const bellRef = useRef<HTMLDivElement | null>(null);
  const profileRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isAuthenticated || !token) return;
    let active = true;
    adminListOrders(token, { status: 'Pending Payment', limit: 6, offset: 0 })
      .then((res) => {
        if (active) setPendingOrders(res.orders ?? []);
      })
      .catch(() => {
        // Session expiry is handled globally by AdminAuthContext
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated, token, pathname]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) {
        setBellOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  if (!isAuthenticated) {
    return <Navigate to="/admin/login" replace />;
  }

  const handleLogout = async () => {
    setProfileOpen(false);
    setMobileOpen(false);
    await logout();
    showToast({ type: 'info', title: 'Signed out', description: 'You have been logged out of Admin Console.' });
    navigate('/admin/login', { replace: true });
  };

  const navLinkClass = (isActive: boolean) =>
    `flex items-center ${
      sidebarCollapsed ? 'justify-center px-2' : 'justify-between px-4'
    } gap-3 py-2.5 rounded-[6px] text-sm transition-all ${
      isActive
        ? 'bg-admin-gold-gradient text-admin-sidebar font-bold shadow-sm'
        : 'text-cream/80 hover:text-cream hover:bg-white/5 font-normal'
    }`;

  const renderSidebar = (isMobileDrawer = false) => {
    const collapsed = !isMobileDrawer && sidebarCollapsed;

    return (
      <div className="flex flex-col h-full bg-admin-sidebar text-cream">
        {/* Admin Brand Logo */}
        <div
          className={`pt-6 pb-5 flex items-center justify-center relative border-b border-white/10 ${
            collapsed ? 'px-2' : 'px-6'
          }`}
        >
          <Link
            to="/admin"
            onClick={() => setMobileOpen(false)}
            aria-label="AHRA Admin Dashboard"
            className="flex items-center justify-center"
          >
            {collapsed ? (
              <span className="w-10 h-10 rounded-[6px] bg-admin-gold-gradient text-admin-sidebar font-serif font-bold text-xl flex items-center justify-center">
                A
              </span>
            ) : (
              <BrandLogo variant="admin" />
            )}
          </Link>

          {isMobileDrawer && (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close admin sidebar"
              className="absolute right-3 top-4 p-2 text-cream/70 hover:text-cream"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Navigation */}
        <nav aria-label="Admin Navigation" className="flex-1 overflow-y-auto px-3 py-5 space-y-1">
          <NavLink
            to="/admin"
            end
            title="Dashboard"
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) => navLinkClass(isActive)}
          >
            <span className="flex items-center gap-3">
              <Home className="w-4 h-4 shrink-0" aria-hidden="true" />
              {!collapsed && <span>Dashboard</span>}
            </span>
          </NavLink>

          <NavLink
            to="/admin/orders"
            title="Orders"
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) => navLinkClass(isActive)}
          >
            <span className="flex items-center gap-3">
              <ShoppingBag className="w-4 h-4 shrink-0" aria-hidden="true" />
              {!collapsed && <span>Orders</span>}
            </span>
            {!collapsed && pendingOrders.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-[4px] text-[10px] font-bold bg-gold/25 text-gold-light">
                {pendingOrders.length}
              </span>
            )}
          </NavLink>

          {/* Expandable Products Group */}
          <div>
            {collapsed ? (
              <NavLink
                to="/admin/products"
                title="Products"
                className={({ isActive }) => navLinkClass(isActive)}
              >
                <Package className="w-4 h-4 shrink-0" aria-hidden="true" />
              </NavLink>
            ) : (
              <>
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
                              ? 'text-gold-light font-bold bg-white/8'
                              : 'text-cream/65 hover:text-cream'
                          }`}
                        >
                          {sub.label}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>

          <NavLink
            to="/admin/customers"
            title="Customers"
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) => navLinkClass(isActive)}
          >
            <span className="flex items-center gap-3">
              <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
              {!collapsed && <span>Customers</span>}
            </span>
          </NavLink>

          <NavLink
            to="/admin/payments"
            title="Payments (UPI)"
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) => navLinkClass(isActive)}
          >
            <span className="flex items-center gap-3">
              <CreditCard className="w-4 h-4 shrink-0" aria-hidden="true" />
              {!collapsed && <span>Payments (UPI)</span>}
            </span>
          </NavLink>

          <NavLink
            to="/admin/shipping"
            title="Delivery & Shipping"
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) => navLinkClass(isActive)}
          >
            <span className="flex items-center gap-3">
              <Truck className="w-4 h-4 shrink-0" aria-hidden="true" />
              {!collapsed && <span>Delivery &amp; Shipping</span>}
            </span>
          </NavLink>

          <NavLink
            to="/admin/discounts"
            title="Discounts & Offers"
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) => navLinkClass(isActive)}
          >
            <span className="flex items-center gap-3">
              <Tag className="w-4 h-4 shrink-0" aria-hidden="true" />
              {!collapsed && <span>Discounts &amp; Offers</span>}
            </span>
          </NavLink>

          <NavLink
            to="/admin/settings"
            title="Policies & Settings"
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) => navLinkClass(isActive)}
          >
            <span className="flex items-center gap-3">
              <Settings className="w-4 h-4 shrink-0" aria-hidden="true" />
              {!collapsed && <span>Policies &amp; Settings</span>}
            </span>
          </NavLink>

          <NavLink
            to="/admin/reports"
            title="Reports"
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) => navLinkClass(isActive)}
          >
            <span className="flex items-center gap-3">
              <BarChart3 className="w-4 h-4 shrink-0" aria-hidden="true" />
              {!collapsed && <span>Reports</span>}
            </span>
          </NavLink>
        </nav>

        {/* Bottom Actions */}
        <div className="p-3 border-t border-white/10 space-y-1">
          <Link
            to="/"
            title="View Storefront"
            className={`flex items-center ${
              collapsed ? 'justify-center px-2' : 'px-4'
            } gap-3 py-2.5 rounded-[6px] text-sm text-cream/75 hover:text-gold-light hover:bg-white/5 transition-colors`}
          >
            <Store className="w-4 h-4 shrink-0" aria-hidden="true" />
            {!collapsed && <span>View Storefront</span>}
          </Link>

          <button
            type="button"
            onClick={handleLogout}
            title="Logout"
            className={`w-full flex items-center ${
              collapsed ? 'justify-center px-2' : 'px-4'
            } gap-3 py-2.5 rounded-[6px] text-sm text-cream/75 hover:text-error hover:bg-white/5 transition-colors`}
          >
            <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
            {!collapsed && <span>Logout</span>}
          </button>

          {!isMobileDrawer && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed((prev) => !prev)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className={`w-full flex items-center ${
                collapsed ? 'justify-center px-2' : 'px-4'
              } gap-2 py-2 rounded-[6px] text-xs text-cream/50 hover:text-cream hover:bg-white/5 transition-colors`}
            >
              {collapsed ? (
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              ) : (
                <>
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                  <span>Collapse Sidebar</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    );
  };

  const displayName = username ? username.charAt(0).toUpperCase() + username.slice(1) : 'Admin';

  return (
    <div className="min-h-screen bg-cream text-espresso flex">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 border-r border-black/20 transition-all duration-200 ${
          sidebarCollapsed ? 'w-20' : 'w-64'
        }`}
      >
        <div className="sticky top-0 h-screen">{renderSidebar(false)}</div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 bg-black/50"
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[82vw] h-full">{renderSidebar(true)}</aside>
        </div>
      )}

      {/* Main Admin Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-card border-b border-border px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open admin sidebar"
              className="lg:hidden p-2 -ml-2 text-espresso hover:text-gold-dark rounded-[4px]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="font-serif text-lg sm:text-xl font-semibold text-espresso leading-tight truncate">
                Welcome back, {displayName}
              </p>
              <p className="text-[11px] text-muted hidden sm:block truncate">
                AHRA FASHION | JEWELS · Store Administration
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Notification Bell for New / Pending Payment Orders */}
            <div ref={bellRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setBellOpen((prev) => !prev);
                  setProfileOpen(false);
                }}
                aria-label="Pending order notifications"
                aria-expanded={bellOpen}
                className="relative p-2 rounded-[6px] border border-border bg-cream/60 text-espresso hover:border-gold transition-colors"
              >
                <Bell className="w-4 h-4" aria-hidden="true" />
                {pendingOrders.length > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-gold-dark text-cream text-[10px] font-bold flex items-center justify-center">
                    {pendingOrders.length}
                  </span>
                )}
              </button>

              {bellOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] bg-card border border-border rounded-[6px] shadow-[var(--shadow-dropdown)] overflow-hidden z-40">
                  <div className="px-4 py-3 border-b border-border flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-[0.08em] text-espresso">
                      New &amp; Pending UPI Orders
                    </span>
                    <span className="text-[11px] font-bold text-gold-dark">
                      {pendingOrders.length} awaiting
                    </span>
                  </div>

                  {pendingOrders.length === 0 ? (
                    <div className="p-5 text-center text-xs text-muted">
                      All orders are verified. No pending UPI orders right now.
                    </div>
                  ) : (
                    <ul className="divide-y divide-border/70 max-h-72 overflow-y-auto">
                      {pendingOrders.map((ord) => (
                        <li key={ord.id}>
                          <Link
                            to={`/admin/orders?order=${ord.order_code}`}
                            onClick={() => setBellOpen(false)}
                            className="block px-4 py-3 hover:bg-cream/70 transition-colors"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-espresso">{ord.order_code}</span>
                              <span className="text-xs font-bold text-gold-dark tabular-nums">
                                {formatINR(ord.total)}
                              </span>
                            </div>
                            <p className="text-xs text-muted mt-0.5 truncate">
                              {ord.customer_name} · {ord.city}, {ord.state}
                            </p>
                            <p className="text-[10px] text-muted mt-1 inline-flex items-center gap-1">
                              <Clock className="w-3 h-3" aria-hidden="true" />
                              <span>{new Date(ord.created_at).toLocaleDateString('en-IN')}</span>
                            </p>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="px-4 py-2.5 bg-cream/60 border-t border-border text-center">
                    <Link
                      to="/admin/orders"
                      onClick={() => setBellOpen(false)}
                      className="text-xs font-bold text-primary hover:text-gold-dark"
                    >
                      View All Orders →
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* Profile Dropdown */}
            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((prev) => !prev);
                  setBellOpen(false);
                }}
                aria-expanded={profileOpen}
                aria-label="Admin profile menu"
                className="flex items-center gap-2.5 pl-1.5 pr-2.5 py-1 rounded-[6px] border border-border bg-cream/60 hover:border-gold transition-colors"
              >
                <div className="w-8 h-8 rounded-full bg-admin-gold-gradient text-admin-sidebar font-serif font-bold text-sm flex items-center justify-center shrink-0">
                  {displayName.charAt(0)}
                </div>
                <div className="hidden sm:block text-left">
                  <p className="text-xs font-bold text-espresso leading-tight">{displayName}</p>
                  <p className="text-[10px] text-muted">Administrator</p>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-muted hidden sm:block" aria-hidden="true" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-52 bg-card border border-border rounded-[6px] shadow-[var(--shadow-dropdown)] py-1.5 z-40">
                  <div className="px-3.5 py-2 border-b border-border/70">
                    <p className="text-xs font-bold text-espresso truncate">{displayName}</p>
                    <p className="text-[11px] text-muted">Ahra Fashion Admin</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      setChangePwOpen(true);
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs font-bold text-espresso hover:bg-cream flex items-center gap-2"
                  >
                    <KeyRound className="w-3.5 h-3.5 text-gold-dark" aria-hidden="true" />
                    <span>Change Password</span>
                  </button>

                  <Link
                    to="/admin/settings"
                    onClick={() => setProfileOpen(false)}
                    className="w-full px-3.5 py-2 text-left text-xs font-bold text-espresso hover:bg-cream flex items-center gap-2"
                  >
                    <Settings className="w-3.5 h-3.5 text-gold-dark" aria-hidden="true" />
                    <span>Store Settings</span>
                  </Link>

                  <div className="my-1 border-t border-border/70" />

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full px-3.5 py-2 text-left text-xs font-bold text-error hover:bg-error/5 flex items-center gap-2"
                  >
                    <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Logout</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>

      <ChangePasswordModal open={changePwOpen} onClose={() => setChangePwOpen(false)} />
    </div>
  );
}
