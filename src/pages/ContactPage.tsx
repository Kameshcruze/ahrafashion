import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronRight,
  Instagram,
  Mail,
  Globe,
  ExternalLink,
  MessageCircle,
  CheckCircle2,
  Send,
  Loader2,
} from 'lucide-react';
import { fetchPublicSettings, submitContactMessage } from '../lib/storefrontApi';
import { BRAND_CONTACT } from '../utils/navigation';
import { useToast } from '../context/ToastContext';
import { TrustStrip } from '../components/layout/TrustStrip';

export function ContactPage() {
  const { showToast } = useToast();
  const [whatsappNumber, setWhatsappNumber] = useState('919585262522');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchPublicSettings()
      .then((settings) => {
        if (settings.whatsapp_number) {
          setWhatsappNumber(settings.whatsapp_number.replace(/\D/g, '') || '919585262522');
        }
      })
      .catch(() => {
        // Keep default fallback
      });
  }, []);

  const whatsappUrl = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
    'Hello AHRA FASHION | JEWELS, I have a query about your collection.',
  )}`;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');

    if (!name.trim()) {
      setError('Please enter your name.');
      return;
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (message.trim().length < 3) {
      setError('Please write a short message so we can assist you.');
      return;
    }

    setSubmitting(true);
    try {
      await submitContactMessage({ name, email, message });
      setSubmitted(true);
      setName('');
      setEmail('');
      setMessage('');
      showToast({
        type: 'success',
        title: 'Message Sent',
        description: 'Thank you for reaching out. Our team will respond shortly.',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-cream min-h-[70vh]">
      <div className="max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-10">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-muted mb-5">
          <Link to="/" className="hover:text-gold-dark transition-colors">
            Home
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-gold/70" aria-hidden="true" />
          <span className="text-espresso font-bold">Contact Us</span>
        </nav>

        <div className="max-w-xl">
          <h1 className="font-serif text-[34px] sm:text-[42px] font-medium text-espresso leading-tight">
            Contact Us
          </h1>
          <p className="mt-2 text-sm text-muted leading-relaxed">
            We&apos;re here to help you with your queries, orders, sizing assistance, and product
            details.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Direct Channels + Chat on WhatsApp */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-card border border-border rounded-[6px] divide-y divide-border shadow-[var(--shadow-card)]">
              <a
                href={BRAND_CONTACT.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-3 p-4 hover:bg-cream/60 transition-colors"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-[6px] bg-cream border border-border flex items-center justify-center text-gold-dark shrink-0">
                    <Instagram className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-espresso">Instagram</p>
                    <p className="text-sm text-muted">{BRAND_CONTACT.instagramHandle}</p>
                  </div>
                </div>
                <ExternalLink className="w-4 h-4 text-muted shrink-0" aria-hidden="true" />
              </a>

              <a
                href={`mailto:${BRAND_CONTACT.email}`}
                className="flex items-center justify-between gap-3 p-4 hover:bg-cream/60 transition-colors"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-[6px] bg-cream border border-border flex items-center justify-center text-gold-dark shrink-0">
                    <Mail className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-espresso">Email</p>
                    <p className="text-sm text-muted">{BRAND_CONTACT.email}</p>
                  </div>
                </div>
              </a>

              <a
                href={BRAND_CONTACT.websiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-3 p-4 hover:bg-cream/60 transition-colors"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-[6px] bg-cream border border-border flex items-center justify-center text-gold-dark shrink-0">
                    <Globe className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-espresso">Website</p>
                    <p className="text-sm text-muted">{BRAND_CONTACT.websiteDisplay}</p>
                  </div>
                </div>
              </a>
            </div>

            {/* Chat on WhatsApp CTA */}
            <div className="bg-card border border-gold/50 rounded-[6px] p-5 shadow-[var(--shadow-card)] space-y-3">
              <p className="font-serif text-xl font-medium text-espresso">
                Need Quick Styling or UPI Order Help?
              </p>
              <p className="text-xs text-muted leading-relaxed">
                Message us directly on WhatsApp for sizing help, fabric close-ups, or instant UPI
                order confirmation.
              </p>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full h-11 inline-flex items-center justify-center gap-2 bg-success text-white text-sm font-bold rounded-[4px] hover:opacity-95 transition-opacity"
              >
                <MessageCircle className="w-4 h-4" aria-hidden="true" />
                <span>Chat on WhatsApp</span>
              </a>
            </div>
          </div>

          {/* Right: Send us a Message Form */}
          <div className="lg:col-span-7 bg-card border border-border rounded-[6px] p-6 sm:p-8 shadow-[var(--shadow-card)]">
            <h2 className="font-serif text-2xl sm:text-[28px] font-medium text-espresso">
              Send us a Message
            </h2>
            <p className="mt-1 text-xs text-muted">
              Fill out the form below and we&apos;ll reply to your email within 1 working day.
            </p>

            {submitted ? (
              <div className="mt-6 p-6 rounded-[6px] bg-cream border border-success/40 text-center space-y-2.5">
                <CheckCircle2 className="w-9 h-9 text-success mx-auto" aria-hidden="true" />
                <h3 className="font-serif text-2xl font-medium text-espresso">
                  Message Received
                </h3>
                <p className="text-sm text-muted max-w-md mx-auto">
                  Thank you for contacting AHRA FASHION | JEWELS. We have saved your message and
                  will get back to you soon.
                </p>
                <button
                  type="button"
                  onClick={() => setSubmitted(false)}
                  className="mt-2 px-5 py-2 border border-gold text-xs font-bold text-espresso rounded-[4px] hover:bg-beige transition-colors"
                >
                  Send Another Message
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="contact-name" className="block text-xs font-bold text-espresso mb-1.5">
                    Your Name *
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your Name"
                    className="w-full h-11 px-3.5 bg-cream/70 border border-border rounded-[4px] text-sm text-espresso placeholder:text-muted focus:border-gold"
                  />
                </div>

                <div>
                  <label htmlFor="contact-email" className="block text-xs font-bold text-espresso mb-1.5">
                    Your Email *
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Your Email"
                    className="w-full h-11 px-3.5 bg-cream/70 border border-border rounded-[4px] text-sm text-espresso placeholder:text-muted focus:border-gold"
                  />
                </div>

                <div>
                  <label htmlFor="contact-message" className="block text-xs font-bold text-espresso mb-1.5">
                    Your Message *
                  </label>
                  <textarea
                    id="contact-message"
                    rows={5}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Tell us about your order, sizing question, or product inquiry…"
                    className="w-full p-3.5 bg-cream/70 border border-border rounded-[4px] text-sm text-espresso placeholder:text-muted focus:border-gold resize-y"
                  />
                </div>

                {error && (
                  <p role="alert" className="text-xs font-bold text-error">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full sm:w-auto px-8 h-11 bg-primary text-cream text-sm font-bold rounded-[4px] hover:bg-chocolate disabled:opacity-60 inline-flex items-center justify-center gap-2 transition-colors"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Send className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>{submitting ? 'Sending…' : 'Send Message'}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </div>

      <TrustStrip className="mt-10" />
    </div>
  );
}
