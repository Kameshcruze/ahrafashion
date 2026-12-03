import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, Loader2, Lock, ShieldCheck, User } from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { useToast } from '../../context/ToastContext';
import { isSupabaseConfigured } from '../../lib/supabase';
import { BrandLogo } from '../../components/ui/BrandLogo';

export function AdminLoginPage() {
  const { isAuthenticated, login } = useAdminAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/admin" replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!username.trim() || !password) {
      setError('Invalid username or password');
      return;
    }

    setSubmitting(true);
    try {
      await login(username.trim(), password);
      showToast({
        type: 'success',
        title: 'Welcome back',
        description: 'Signed in to AHRA Fashion Admin Console.',
      });
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid username or password');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-cream flex flex-col justify-between">
      {/* Top thin gold bar */}
      <div className="h-1 bg-admin-gold-gradient" aria-hidden="true" />

      <div className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-[440px]">
          {/* Luxury Dark Header Card */}
          <div className="bg-admin-sidebar text-cream rounded-t-[8px] px-8 pt-9 pb-7 text-center border border-black/40 border-b-0">
            <div className="inline-flex justify-center">
              <BrandLogo variant="admin" />
            </div>
            <p className="mt-4 text-[11px] uppercase tracking-[0.22em] text-gold-light font-bold">
              Admin Management Portal
            </p>
            <p className="mt-1.5 text-xs text-cream/65">
              Sign in with your administrator credentials to manage orders, catalog, and store settings.
            </p>
          </div>

          {/* Warm Ivory Form Card */}
          <form
            onSubmit={handleSubmit}
            noValidate
            className="bg-card border border-border rounded-b-[8px] px-7 sm:px-8 py-7 shadow-[var(--shadow-card)] space-y-5"
          >
            <div>
              <label
                htmlFor="admin-login-username"
                className="block text-xs font-bold uppercase tracking-[0.08em] text-espresso mb-1.5"
              >
                Username
              </label>
              <div className="relative">
                <User
                  className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  id="admin-login-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter admin username"
                  disabled={submitting}
                  className="w-full h-11 pl-10 pr-3.5 bg-cream/70 border border-border rounded-[4px] text-sm text-espresso placeholder:text-muted/60 focus:border-gold"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="admin-login-password"
                className="block text-xs font-bold uppercase tracking-[0.08em] text-espresso mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <Lock
                  className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  id="admin-login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter admin password"
                  disabled={submitting}
                  className="w-full h-11 pl-10 pr-10 bg-cream/70 border border-border rounded-[4px] text-sm text-espresso placeholder:text-muted/60 focus:border-gold"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-espresso p-1"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="p-3 rounded-[4px] bg-error/10 border border-error/30 text-xs font-bold text-error"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 bg-primary text-cream rounded-[4px] text-xs font-bold uppercase tracking-[0.14em] hover:bg-chocolate disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Signing In…</span>
                </>
              ) : (
                <span>Sign In to Admin Panel</span>
              )}
            </button>

            <div className="pt-3 border-t border-border/70 flex items-center justify-between text-xs text-muted">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-gold-dark shrink-0" aria-hidden="true" />
                <span>Session stored securely per tab</span>
              </span>
              <Link
                to="/"
                className="inline-flex items-center gap-1 text-primary font-bold hover:text-gold-dark"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Storefront</span>
              </Link>
            </div>

            {!isSupabaseConfigured && (
              <div className="p-3 rounded-[4px] bg-beige/70 border border-gold/40 text-[11px] text-espresso leading-relaxed">
                <span className="font-bold text-gold-dark uppercase tracking-wider">Preview Mode:</span>{' '}
                Use username <strong className="font-bold">admin</strong> and password{' '}
                <strong className="font-bold">ChangeMe@Ahra2026</strong>. When Supabase environment
                variables are configured, authentication runs against the server{' '}
                <code className="font-mono text-[10px]">admin_login</code> RPC.
              </div>
            )}
          </form>
        </div>
      </div>

      <footer className="py-4 text-center text-[11px] text-muted">
        © {new Date().getFullYear()} AHRA FASHION | JEWELS · Private Administration Console
      </footer>
    </div>
  );
}
