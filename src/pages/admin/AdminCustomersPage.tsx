import { useCallback, useEffect, useState } from 'react';
import { Mail, MessageSquare, Phone, Search, Users } from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { useToast } from '../../context/ToastContext';
import { adminListCustomers, adminListMessages } from '../../lib/adminApi';
import type { AdminCustomerSummary, DbMessage } from '../../types/database';
import { formatINR } from '../../utils/cart';

export function AdminCustomersPage() {
  const { token } = useAdminAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<'customers' | 'messages'>('customers');
  const [search, setSearch] = useState('');
  const [customers, setCustomers] = useState<AdminCustomerSummary[]>([]);
  const [messages, setMessages] = useState<DbMessage[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [custList, msgList] = await Promise.all([
        adminListCustomers(token, search),
        adminListMessages(token),
      ]);
      setCustomers(custList);
      setMessages(msgList);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Failed to load customer records',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setLoading(false);
    }
  }, [token, search, showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl font-medium text-espresso">
          Customers &amp; Inquiries
        </h1>
        <p className="text-xs sm:text-sm text-muted">
          Buyer directory aggregated from orders alongside messages submitted from Contact Us.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-border">
        <button
          type="button"
          onClick={() => setActiveTab('customers')}
          className={`px-4 py-2.5 text-xs font-bold uppercase tracking-[0.08em] border-b-2 transition-colors inline-flex items-center gap-1.5 ${
            activeTab === 'customers'
              ? 'border-gold-dark text-espresso'
              : 'border-transparent text-muted hover:text-espresso'
          }`}
        >
          <Users className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Customers ({customers.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('messages')}
          className={`px-4 py-2.5 text-xs font-bold uppercase tracking-[0.08em] border-b-2 transition-colors inline-flex items-center gap-1.5 ${
            activeTab === 'messages'
              ? 'border-gold-dark text-espresso'
              : 'border-transparent text-muted hover:text-espresso'
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Contact Messages ({messages.length})</span>
        </button>
      </div>

      {activeTab === 'customers' ? (
        <div className="space-y-4">
          <div className="bg-card border border-border rounded-[6px] p-4 shadow-[var(--shadow-card)]">
            <div className="relative max-w-md">
              <Search
                className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search customer by name, phone, or email…"
                aria-label="Search customers"
                className="w-full h-10 pl-10 pr-4 bg-cream/70 border border-border rounded-[4px] text-xs sm:text-sm text-espresso focus:border-gold"
              />
            </div>
          </div>

          <div className="bg-card border border-border rounded-[6px] shadow-[var(--shadow-card)] overflow-hidden">
            {loading ? (
              <div className="p-8 space-y-3">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-12 bg-cream/80 rounded-[4px] animate-pulse" />
                ))}
              </div>
            ) : customers.length === 0 ? (
              <div className="p-10 text-center text-sm text-muted">
                No customers found matching your search.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-beige border-b border-border text-[11px] uppercase tracking-wider text-muted">
                      <th className="py-3 px-4 font-bold">Customer</th>
                      <th className="py-3 px-4 font-bold">Mobile</th>
                      <th className="py-3 px-4 font-bold">Location</th>
                      <th className="py-3 px-4 font-bold">Orders</th>
                      <th className="py-3 px-4 font-bold">Total Spent</th>
                      <th className="py-3 px-4 font-bold">Last Order</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {customers.map((c) => (
                      <tr key={c.phone} className="hover:bg-surface-soft">
                        <td className="py-3 px-4">
                          <p className="font-bold text-espresso">{c.customer_name}</p>
                          <p className="text-[11px] text-muted">{c.email}</p>
                        </td>
                        <td className="py-3 px-4 tabular-nums">
                          <a
                            href={`https://wa.me/91${c.phone.replace(/\D/g, '').slice(-10)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-primary font-bold hover:text-gold-dark"
                          >
                            <Phone className="w-3 h-3" aria-hidden="true" />
                            <span>+91 {c.phone}</span>
                          </a>
                        </td>
                        <td className="py-3 px-4 text-muted">
                          {c.city}, {c.state}
                        </td>
                        <td className="py-3 px-4 font-bold text-espresso tabular-nums">
                          {c.orders_count}
                        </td>
                        <td className="py-3 px-4 font-bold text-price tabular-nums">
                          {formatINR(c.total_spent)}
                        </td>
                        <td className="py-3 px-4 text-muted whitespace-nowrap">
                          {new Date(c.last_order_at).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {loading ? (
            <div className="p-8 bg-card border border-border rounded-[6px] animate-pulse h-36" />
          ) : messages.length === 0 ? (
            <div className="p-10 bg-card border border-border rounded-[6px] text-center text-sm text-muted">
              No contact messages received yet.
            </div>
          ) : (
            messages.map((m) => (
              <article
                key={m.id}
                className="bg-card border border-border rounded-[6px] p-5 shadow-[var(--shadow-card)] space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-espresso">{m.name}</h3>
                    <a
                      href={`mailto:${m.email}`}
                      className="text-xs text-gold-dark hover:underline inline-flex items-center gap-1"
                    >
                      <Mail className="w-3 h-3" aria-hidden="true" />
                      <span>{m.email}</span>
                    </a>
                  </div>
                  <span className="text-[11px] text-muted">
                    {new Date(m.created_at).toLocaleString('en-IN')}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-espresso/90 leading-relaxed bg-surface-soft p-3.5 rounded-[4px] border border-border/60">
                  {m.message}
                </p>
              </article>
            ))
          )}
        </div>
      )}
    </div>
  );
}
