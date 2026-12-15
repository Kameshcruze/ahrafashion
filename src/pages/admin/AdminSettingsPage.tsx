import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Activity,
  CheckCircle2,
  Clock,
  Edit3,
  FileText,
  Image as ImageIcon,
  KeyRound,
  Link2,
  Loader2,
  Monitor,
  Plus,
  Save,
  Smartphone,
  Store,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { useToast } from '../../context/ToastContext';
import {
  adminDeleteHeroSlide,
  adminDeleteMedia,
  adminGetAllSettings,
  adminListBanners,
  adminListCategories,
  adminListHeroSlides,
  adminListPolicies,
  adminUpdatePolicy,
  adminUpdateSetting,
  adminUpsertBanner,
  adminUpsertHeroSlide,
  uploadWebpMediaPipeline,
  type AdminBannerRow,
  type AdminCategoryRow,
  type AdminHeroSlideRow,
} from '../../lib/adminApi';
import {
  generateDiagnosticTestImageFile,
  prepareAndConvertImageStages,
  UPLOAD_STAGE_LABELS,
  type UploadStageId,
  type UploadStageResult,
} from '../../lib/imageUploadPipeline';
import { getImageUrl } from '../../lib/storage';
import type { DbPolicy } from '../../types/database';
import { ImageUploader, type UploadedImageItem } from '../../components/admin/ImageUploader';
import { StorageImage } from '../../components/ui/StorageImage';
import { ConfirmDeleteModal } from '../../components/admin/ConfirmDeleteModal';
import { ChangePasswordModal } from '../../components/admin/ChangePasswordModal';
import {
  buildSlideNavigationPresets,
  DEFAULT_HERO_SLIDE_INTERVAL_SECONDS,
  MAX_HERO_SLIDE_INTERVAL_SECONDS,
  MIN_HERO_SLIDE_INTERVAL_SECONDS,
  normalizeHeroSlideIntervalSeconds,
  resolveHeroSlideTitle,
  sanitizeSlideNavigationLink,
} from '../../utils/heroCarousel';

const POLICY_SLUGS: Array<{ slug: string; defaultTitle: string; defaultBody: string }> = [
  {
    slug: 'return-refund',
    defaultTitle: 'Return & Refund Policy',
    defaultBody:
      'No Return and No Refund.\n\nPlease review product dimensions, finish, and colour details carefully before placing your order. Because our handcrafted jewellery is inspected and dispatched fresh from our atelier, all confirmed orders are final.',
  },
  {
    slug: 'shipping-delivery',
    defaultTitle: 'Shipping & Delivery Policy',
    defaultBody:
      'All over India delivery available.\n\n• Tamil Nadu: FREE delivery (2–4 business days).\n• Other Indian States: Standard flat shipping charge applies (4–7 business days).',
  },
  {
    slug: 'payment',
    defaultTitle: 'Payment Policy',
    defaultBody:
      'UPI Only and No COD.\n\nOrders are confirmed over WhatsApp once your UPI payment is received and verified.',
  },
  {
    slug: 'privacy',
    defaultTitle: 'Privacy Policy',
    defaultBody:
      'We collect only the name, phone, email, and delivery address needed to dispatch your order and share courier tracking updates.',
  },
  {
    slug: 'terms',
    defaultTitle: 'Terms & Conditions',
    defaultBody:
      'By placing an order on www.ahrafashion.in, you agree to our UPI-only payment workflow and strict No Return and No Refund policy.',
  },
  {
    slug: 'faq',
    defaultTitle: 'Frequently Asked Questions',
    defaultBody:
      'Q: Do you offer Cash on Delivery?\nA: No, we accept UPI Only.\n\nQ: Do you ship across India?\nA: Yes! Tamil Nadu enjoys Free Delivery and all other states are shipped with standard courier charges.',
  },
];

export function AdminSettingsPage() {
  const { token } = useAdminAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<'store' | 'policies' | 'media'>('store');
  const [loading, setLoading] = useState(true);
  const [changePwOpen, setChangePwOpen] = useState(false);

  // Store info
  const [whatsappNumber, setWhatsappNumber] = useState('919585262522');
  const [email, setEmail] = useState('hello@ahrafashion.in');
  const [instagram, setInstagram] = useState('https://instagram.com/ahra_fashion');
  const [savingStore, setSavingStore] = useState(false);

  // Policies
  const [policies, setPolicies] = useState<DbPolicy[]>([]);
  const [selectedSlug, setSelectedSlug] = useState('return-refund');
  const [policyTitle, setPolicyTitle] = useState('');
  const [policyBody, setPolicyBody] = useState('');
  const [savingPolicy, setSavingPolicy] = useState(false);

  // Hero Slides & Timing
  const [slides, setSlides] = useState<AdminHeroSlideRow[]>([]);
  const [categories, setCategories] = useState<AdminCategoryRow[]>([]);
  const [heroIntervalSeconds, setHeroIntervalSeconds] = useState<string>(
    String(DEFAULT_HERO_SLIDE_INTERVAL_SECONDS),
  );
  const [savingHeroInterval, setSavingHeroInterval] = useState(false);
  const [editingSlideId, setEditingSlideId] = useState<string | null>(null);
  const [slideTitle, setSlideTitle] = useState('');
  const [slideSubtitle, setSlideSubtitle] = useState('');
  const [slideBtnText, setSlideBtnText] = useState('Shop the Collection');
  const [slideBtnLink, setSlideBtnLink] = useState('/collections');
  const [slideOrder, setSlideOrder] = useState('1');
  const [slideActive, setSlideActive] = useState(true);
  const [slideImage, setSlideImage] = useState<UploadedImageItem[]>([]);
  const [slideMobileImage, setSlideMobileImage] = useState<UploadedImageItem[]>([]);
  const [savingSlide, setSavingSlide] = useState(false);
  const [deleteSlideTarget, setDeleteSlideTarget] = useState<AdminHeroSlideRow | null>(null);
  const [deletingSlide, setDeletingSlide] = useState(false);

  // Promotional Banner (Plum Jewellery Banner)
  const [banners, setBanners] = useState<AdminBannerRow[]>([]);
  const [bannerTitle, setBannerTitle] = useState('Timeless Jewellery for Every Look');
  const [bannerSubtitle, setBannerSubtitle] = useState('Handcrafted Heritage');
  const [bannerBtnText, setBannerBtnText] = useState('Shop Jewellery');
  const [bannerBtnLink, setBannerBtnLink] = useState('/jewellery');
  const [bannerImage, setBannerImage] = useState<UploadedImageItem[]>([]);
  const [savingBanner, setSavingBanner] = useState(false);

  // Upload Pipeline Diagnostics
  const [runningDiag, setRunningDiag] = useState(false);
  const [diagResults, setDiagResults] = useState<UploadStageResult[]>([]);
  const [diagPreviewUrl, setDiagPreviewUrl] = useState<string | null>(null);
  const [diagSummary, setDiagSummary] = useState<string | null>(null);

  const slideNavPresets = useMemo(
    () => buildSlideNavigationPresets(categories),
    [categories],
  );

  const matchedNavPreset = useMemo(() => {
    const normalized = sanitizeSlideNavigationLink(slideBtnLink);
    return slideNavPresets.some((p) => p.value === normalized) ? normalized : '__custom__';
  }, [slideBtnLink, slideNavPresets]);

  const hydratePolicyEditor = useCallback((slug: string, list: DbPolicy[]) => {
    const existing = list.find((p) => p.slug === slug);
    const fallback = POLICY_SLUGS.find((p) => p.slug === slug);
    setPolicyTitle(existing?.title ?? fallback?.defaultTitle ?? '');
    setPolicyBody(existing?.body ?? fallback?.defaultBody ?? '');
  }, []);

  const loadAll = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [settings, polList, slideList, bannerList, categoryList] = await Promise.all([
        adminGetAllSettings(token),
        adminListPolicies(token),
        adminListHeroSlides(token),
        adminListBanners(token),
        adminListCategories(token).catch(() => []),
      ]);

      setWhatsappNumber(settings.whatsapp_number || '919585262522');
      setEmail(settings.email || '');
      setInstagram(settings.instagram || '');
      setHeroIntervalSeconds(
        String(normalizeHeroSlideIntervalSeconds(settings.hero_slide_interval_seconds)),
      );

      setPolicies(polList);
      hydratePolicyEditor(selectedSlug, polList);

      setSlides(slideList);
      setSlideOrder(String(slideList.length + 1));
      setCategories(categoryList);
      setBanners(bannerList);
      const jwBanner =
        bannerList.find((b) => b.key === 'jewellery_feature' || b.key === 'jewellery_banner') ??
        bannerList[0];
      if (jwBanner) {
        setBannerTitle(jwBanner.title);
        setBannerSubtitle(jwBanner.subtitle);
        setBannerBtnText(jwBanner.button_text);
        setBannerBtnLink(jwBanner.button_link);
        setBannerImage(
          jwBanner.media_id && (jwBanner.storage_path || jwBanner.preview_url)
            ? [
                {
                  media_id: jwBanner.media_id,
                  storage_path: jwBanner.storage_path || 'banners/jewellery.webp',
                  thumb_path: null,
                  is_main: true,
                  preview_url: jwBanner.preview_url ?? null,
                },
              ]
            : [],
        );
      }
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Failed to load settings',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setLoading(false);
    }
  }, [token, selectedSlug, hydratePolicyEditor, showToast]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSelectPolicy = (slug: string) => {
    setSelectedSlug(slug);
    hydratePolicyEditor(slug, policies);
  };

  const handleSaveStoreInfo = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSavingStore(true);
    try {
      await Promise.all([
        adminUpdateSetting(token, 'whatsapp_number', whatsappNumber.trim()),
        adminUpdateSetting(token, 'email', email.trim()),
        adminUpdateSetting(token, 'instagram', instagram.trim()),
      ]);
      showToast({
        type: 'success',
        title: 'Store info updated',
        description: 'WhatsApp number, support email, and Instagram link saved.',
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Unable to save store settings.',
      });
    } finally {
      setSavingStore(false);
    }
  };

  const handleSavePolicy = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !policyTitle.trim()) return;
    setSavingPolicy(true);
    try {
      const updated = await adminUpdatePolicy(
        token,
        selectedSlug,
        policyTitle.trim(),
        policyBody.trim(),
      );
      setPolicies((prev) => {
        const exists = prev.some((p) => p.slug === updated.slug);
        return exists ? prev.map((p) => (p.slug === updated.slug ? updated : p)) : [...prev, updated];
      });
      showToast({
        type: 'success',
        title: 'Policy published',
        description: `${updated.title} is now live on the storefront.`,
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Unable to update policy.',
      });
    } finally {
      setSavingPolicy(false);
    }
  };

  const handleSaveHeroInterval = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    const normalized = normalizeHeroSlideIntervalSeconds(heroIntervalSeconds);
    setHeroIntervalSeconds(String(normalized));
    setSavingHeroInterval(true);
    try {
      await adminUpdateSetting(token, 'hero_slide_interval_seconds', normalized);
      showToast({
        type: 'success',
        title: 'Slide interval saved',
        description: `Homepage slides will advance every ${normalized} ${normalized === 1 ? 'second' : 'seconds'} when multiple slides are active.`,
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Unable to save slide timing.',
      });
    } finally {
      setSavingHeroInterval(false);
    }
  };

  const resetSlideForm = (nextOrder?: number) => {
    setEditingSlideId(null);
    setSlideTitle('');
    setSlideSubtitle('');
    setSlideBtnText('Shop the Collection');
    setSlideBtnLink('/collections');
    setSlideOrder(String(nextOrder ?? slides.length + 1));
    setSlideActive(true);
    setSlideImage([]);
    setSlideMobileImage([]);
  };

  const startEditSlide = (s: AdminHeroSlideRow) => {
    setEditingSlideId(s.id);
    setSlideTitle(s.title);
    setSlideSubtitle(s.subtitle);
    setSlideBtnText(s.button_text);
    setSlideBtnLink(sanitizeSlideNavigationLink(s.button_link));
    setSlideOrder(String(s.sort_order));
    setSlideActive(s.is_active);
    setSlideImage(
      s.media_id && (s.storage_path || s.preview_url)
        ? [
            {
              media_id: s.media_id,
              storage_path: s.storage_path || 'hero/slide.webp',
              thumb_path: null,
              is_main: true,
              preview_url: s.preview_url ?? null,
            },
          ]
        : [],
    );
    setSlideMobileImage(
      s.mobile_storage_path || s.mobile_preview_url
        ? [
            {
              media_id: s.mobile_media_id || `mobile-${s.id}`,
              storage_path: s.mobile_storage_path || 'hero/slide-mobile.webp',
              thumb_path: null,
              is_main: true,
              preview_url: s.mobile_preview_url ?? null,
            },
          ]
        : [],
    );
  };

  const handleSaveSlide = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    if (!slideImage[0]?.media_id) {
      showToast({
        type: 'error',
        title: 'Desktop & tablet banner required',
        description: 'Please upload a Desktop & Tablet banner image before saving this slide.',
      });
      return;
    }

    const parsedOrder = Math.max(1, Number(slideOrder) || slides.length + 1);
    const resolvedTitle = resolveHeroSlideTitle(slideTitle, parsedOrder);
    const sanitizedLink = sanitizeSlideNavigationLink(slideBtnLink);
    const mobileItem = slideMobileImage[0] ?? null;

    setSavingSlide(true);
    try {
      await adminUpsertHeroSlide(token, {
        id: editingSlideId,
        title: resolvedTitle,
        subtitle: slideSubtitle.trim(),
        button_text: slideBtnText.trim() || 'Shop the Collection',
        button_link: sanitizedLink,
        media_id: slideImage[0].media_id,
        mobile_media_id: mobileItem?.media_id ?? null,
        mobile_storage_path: mobileItem?.storage_path ?? null,
        sort_order: parsedOrder,
        is_active: slideActive,
      });
      showToast({
        type: 'success',
        title: editingSlideId ? 'Hero slide updated' : 'Hero slide added',
        description: `Clicking this banner navigates to ${sanitizedLink}.`,
      });
      const refreshed = await adminListHeroSlides(token);
      setSlides(refreshed);
      resetSlideForm(refreshed.length + 1);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Unable to save hero slide.',
      });
    } finally {
      setSavingSlide(false);
    }
  };

  const confirmDeleteSlide = async () => {
    if (!token || !deleteSlideTarget) return;
    setDeletingSlide(true);
    try {
      await adminDeleteHeroSlide(token, deleteSlideTarget.id);
      showToast({ type: 'success', title: 'Hero slide deleted' });
      setDeleteSlideTarget(null);
      const refreshed = await adminListHeroSlides(token);
      setSlides(refreshed);
      if (editingSlideId === deleteSlideTarget.id) resetSlideForm(refreshed.length + 1);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Delete failed',
        description: err instanceof Error ? err.message : 'Unable to delete slide.',
      });
    } finally {
      setDeletingSlide(false);
    }
  };

  const handleSaveBanner = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSavingBanner(true);
    try {
      const targetKey =
        banners.find((b) => b.key === 'jewellery_feature' || b.key === 'jewellery_banner')?.key ||
        'jewellery_feature';
      await adminUpsertBanner(token, {
        key: targetKey,
        title: bannerTitle.trim(),
        subtitle: bannerSubtitle.trim(),
        button_text: bannerBtnText.trim() || 'Shop Jewellery',
        button_link: sanitizeSlideNavigationLink(bannerBtnLink),
        media_id: bannerImage[0]?.media_id ?? null,
      });
      showToast({
        type: 'success',
        title: 'Jewellery banner updated',
        description: 'Changes are live on the storefront homepage.',
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Unable to save banner.',
      });
    } finally {
      setSavingBanner(false);
    }
  };

  const handleRunUploadDiagnostics = async () => {
    if (!token) {
      showToast({ type: 'error', title: 'Session required', description: 'Please sign in again.' });
      return;
    }

    const orderedStages: UploadStageId[] = [
      'validation',
      'webp-main',
      'webp-thumb',
      'edge-function',
      'upload-main',
      'upload-thumb',
      'register-media',
    ];

    setRunningDiag(true);
    setDiagResults([]);
    setDiagPreviewUrl(null);
    setDiagSummary(null);

    const collected: UploadStageResult[] = [];
    const recordStage = (res: UploadStageResult) => {
      collected.push(res);
      setDiagResults([...collected]);
    };

    let createdMediaId: string | null = null;
    try {
      const testFile = await generateDiagnosticTestImageFile();
      const converted = await prepareAndConvertImageStages({
        file: testFile,
        onStageResult: recordStage,
      });

      const registered = await uploadWebpMediaPipeline({
        token,
        folder: 'products',
        mainBlob: converted.mainBlob,
        thumbBlob: converted.thumbBlob,
        width: converted.width,
        height: converted.height,
        onStageResult: recordStage,
      });

      createdMediaId = registered.media_id;
      const publicUrl = registered.preview_url || getImageUrl(registered.storage_path);
      const localPreview = URL.createObjectURL(converted.mainBlob);
      setDiagPreviewUrl(localPreview);
      setDiagSummary(
        `ALL 7 STAGES PASSED · Stored ${registered.storage_path} & ${registered.thumb_path ?? 'n/a'} (media_id: ${registered.media_id})${publicUrl ? ` · Public URL: ${publicUrl}` : ''}`,
      );
      showToast({
        type: 'success',
        title: 'Test upload passed',
        description: 'All 7 upload stages completed successfully.',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      // Mark remaining unreached stages as skipped so the full 7-stage table is visible
      const reached = new Set(collected.map((r) => r.stage));
      for (const stage of orderedStages) {
        if (!reached.has(stage)) {
          collected.push({
            stage,
            label: UPLOAD_STAGE_LABELS[stage],
            status: 'skipped',
            durationMs: 0,
            detail: 'Not reached because an earlier stage failed.',
          });
        }
      }
      setDiagResults([...collected]);
      setDiagSummary(msg);
      showToast({
        type: 'error',
        title: 'Test upload failed',
        description: msg,
      });
    } finally {
      // Clean up temporary test image after a short delay if it succeeded
      if (createdMediaId) {
        void adminDeleteMedia(token, createdMediaId).catch(() => {});
      }
      setRunningDiag(false);
    }
  };

  if (loading) {
    return (
      <div className="p-10 flex items-center justify-center">
        <Loader2 className="w-6 h-6 text-gold-dark animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl font-medium text-espresso">
          Policies &amp; Settings
        </h1>
        <p className="text-xs sm:text-sm text-muted">
          Manage store contact info, admin security, legal policies, homepage hero slides, and promotional banners.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border">
        <button
          type="button"
          onClick={() => setTab('store')}
          className={`px-4 py-2.5 text-xs font-bold uppercase tracking-[0.08em] border-b-2 transition-colors inline-flex items-center gap-1.5 ${
            tab === 'store'
              ? 'border-gold-dark text-espresso'
              : 'border-transparent text-muted hover:text-espresso'
          }`}
        >
          <Store className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Store Info &amp; Security</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('policies')}
          className={`px-4 py-2.5 text-xs font-bold uppercase tracking-[0.08em] border-b-2 transition-colors inline-flex items-center gap-1.5 ${
            tab === 'policies'
              ? 'border-gold-dark text-espresso'
              : 'border-transparent text-muted hover:text-espresso'
          }`}
        >
          <FileText className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Store Policies</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('media')}
          className={`px-4 py-2.5 text-xs font-bold uppercase tracking-[0.08em] border-b-2 transition-colors inline-flex items-center gap-1.5 ${
            tab === 'media'
              ? 'border-gold-dark text-espresso'
              : 'border-transparent text-muted hover:text-espresso'
          }`}
        >
          <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Hero Slides &amp; Banners</span>
        </button>
      </div>

      {/* TAB 1: STORE INFO & SECURITY */}
      {tab === 'store' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={handleSaveStoreInfo}
            className="bg-card border border-border rounded-[6px] p-6 shadow-[var(--shadow-card)] space-y-4"
          >
            <h2 className="font-serif text-xl font-semibold text-espresso">Store Contact Details</h2>

            <div>
              <label htmlFor="set-whatsapp" className="block text-xs font-bold text-espresso mb-1">
                WhatsApp Order Number (with 91 prefix)
              </label>
              <input
                id="set-whatsapp"
                type="text"
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                placeholder="919585262522"
                className="w-full h-10 px-3 bg-cream/70 border border-border rounded-[4px] text-sm font-mono text-espresso focus:border-gold"
              />
              <p className="mt-1 text-[11px] text-muted">
                Used for checkout WhatsApp order redirect (`wa.me/&lt;number&gt;`).
              </p>
            </div>

            <div>
              <label htmlFor="set-email" className="block text-xs font-bold text-espresso mb-1">
                Support Email
              </label>
              <input
                id="set-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="hello@ahrafashion.in"
                className="w-full h-10 px-3 bg-cream/70 border border-border rounded-[4px] text-sm text-espresso focus:border-gold"
              />
            </div>

            <div>
              <label htmlFor="set-instagram" className="block text-xs font-bold text-espresso mb-1">
                Instagram Profile URL
              </label>
              <input
                id="set-instagram"
                type="url"
                value={instagram}
                onChange={(e) => setInstagram(e.target.value)}
                placeholder="https://instagram.com/ahra_fashion"
                className="w-full h-10 px-3 bg-cream/70 border border-border rounded-[4px] text-sm text-espresso focus:border-gold"
              />
            </div>

            <button
              type="submit"
              disabled={savingStore}
              className="px-5 py-2.5 bg-primary text-cream rounded-[4px] text-xs font-bold uppercase tracking-[0.1em] hover:bg-chocolate disabled:opacity-60 inline-flex items-center gap-1.5"
            >
              {savingStore ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>Save Store Info</span>
            </button>
          </form>

          <section className="bg-card border border-border rounded-[6px] p-6 shadow-[var(--shadow-card)] space-y-4 h-fit">
            <div className="flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-gold-dark" aria-hidden="true" />
              <h2 className="font-serif text-xl font-semibold text-espresso">Admin Account Security</h2>
            </div>
            <p className="text-xs text-muted leading-relaxed">
              For your security, your sign-in session expires automatically when you close the
              browser. Updating your password signs out all other active sessions immediately.
            </p>
            <button
              type="button"
              onClick={() => setChangePwOpen(true)}
              className="px-5 py-2.5 bg-cream border border-border rounded-[4px] text-xs font-bold uppercase tracking-[0.1em] text-espresso hover:border-gold inline-flex items-center gap-2"
            >
              <KeyRound className="w-4 h-4 text-gold-dark" aria-hidden="true" />
              <span>Change Admin Password</span>
            </button>
          </section>

          {/* Upload Pipeline Diagnostics */}
          <section className="lg:col-span-2 bg-card border border-border rounded-[6px] p-6 shadow-[var(--shadow-card)] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Activity className="w-5 h-5 text-gold-dark" aria-hidden="true" />
                  <h2 className="font-serif text-xl font-semibold text-espresso">
                    Image Upload Diagnostics
                  </h2>
                </div>
                <p className="mt-1 text-xs text-muted">
                  Generates a 100×100 test photo (&ldquo;Artboard 1.jpg.jpeg&rdquo;) and tests every stage through signed upload and media registration.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleRunUploadDiagnostics()}
                disabled={runningDiag}
                className="px-5 py-2.5 bg-primary text-cream rounded-[4px] text-xs font-bold uppercase tracking-[0.1em] hover:bg-chocolate disabled:opacity-60 inline-flex items-center justify-center gap-2 shrink-0"
              >
                {runningDiag ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Running Test…</span>
                  </>
                ) : (
                  <>
                    <Activity className="w-4 h-4" aria-hidden="true" />
                    <span>Test upload</span>
                  </>
                )}
              </button>
            </div>

            {diagSummary && (
              <div
                role="status"
                className={`p-3 rounded-[4px] border text-xs font-bold break-words ${
                  diagResults.some((r) => r.status === 'fail')
                    ? 'bg-error-bg border-error/25 text-error'
                    : 'bg-beige border-border-strong text-[#333333]'
                }`}
              >
                {diagSummary}
              </div>
            )}

            {diagResults.length > 0 && (
              <div className="overflow-x-auto border border-border rounded-[4px]">
                <table className="w-full text-left text-xs">
                  <thead className="bg-beige text-muted uppercase tracking-wider text-[10px]">
                    <tr>
                      <th className="py-2 px-3">Stage</th>
                      <th className="py-2 px-3">Result</th>
                      <th className="py-2 px-3">Time</th>
                      <th className="py-2 px-3">Details / Error</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {diagResults.map((row) => (
                      <tr key={row.stage} className="bg-card">
                        <td className="py-2.5 px-3 font-bold text-espresso whitespace-nowrap">
                          {row.label}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          {row.status === 'pass' ? (
                            <span className="inline-flex items-center gap-1 text-success font-bold">
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              PASS
                            </span>
                          ) : row.status === 'fail' ? (
                            <span className="inline-flex items-center gap-1 text-error font-bold">
                              <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                              FAIL
                            </span>
                          ) : (
                            <span className="text-muted font-bold">SKIPPED</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-muted tabular-nums whitespace-nowrap">
                          {row.durationMs > 0 ? `${row.durationMs} ms` : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-espresso break-words max-w-xl">
                          {row.detail}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {diagPreviewUrl && (
              <div className="flex items-center gap-3 pt-1">
                <img
                  src={diagPreviewUrl}
                  alt="Diagnostic uploaded test preview"
                  className="w-16 h-16 rounded-[4px] border border-border object-cover bg-cream"
                />
                <p className="text-xs text-muted">
                  Uploaded preview verified and temporary test record automatically cleaned up.
                </p>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: POLICIES */}
      {tab === 'policies' && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          <aside className="bg-card border border-border rounded-[6px] p-3 shadow-[var(--shadow-card)] space-y-1 h-fit">
            {POLICY_SLUGS.map((item) => {
              const active = selectedSlug === item.slug;
              return (
                <button
                  key={item.slug}
                  type="button"
                  onClick={() => handleSelectPolicy(item.slug)}
                  className={`w-full text-left px-3.5 py-2.5 rounded-[4px] text-xs font-bold transition-colors ${
                    active
                      ? 'bg-primary text-cream'
                      : 'text-espresso hover:bg-beige'
                  }`}
                >
                  {item.defaultTitle}
                </button>
              );
            })}
          </aside>

          <form
            onSubmit={handleSavePolicy}
            className="lg:col-span-3 bg-card border border-border rounded-[6px] p-6 shadow-[var(--shadow-card)] space-y-4"
          >
            <div>
              <label htmlFor="pol-title" className="block text-xs font-bold text-espresso mb-1">
                Policy Title
              </label>
              <input
                id="pol-title"
                type="text"
                required
                value={policyTitle}
                onChange={(e) => setPolicyTitle(e.target.value)}
                className="w-full h-10 px-3 bg-cream/70 border border-border rounded-[4px] text-sm font-bold text-espresso focus:border-gold"
              />
            </div>

            <div>
              <label htmlFor="pol-body" className="block text-xs font-bold text-espresso mb-1">
                Policy Content (displayed on storefront Delivery &amp; Return Policy pages)
              </label>
              <textarea
                id="pol-body"
                rows={10}
                required
                value={policyBody}
                onChange={(e) => setPolicyBody(e.target.value)}
                className="w-full p-3.5 bg-cream/70 border border-border rounded-[4px] text-sm text-espresso leading-relaxed focus:border-gold"
              />
            </div>

            <button
              type="submit"
              disabled={savingPolicy}
              className="px-6 py-2.5 bg-primary text-cream rounded-[4px] text-xs font-bold uppercase tracking-[0.1em] hover:bg-chocolate disabled:opacity-60 inline-flex items-center gap-1.5"
            >
              {savingPolicy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>Save Policy</span>
            </button>
          </form>
        </div>
      )}

      {/* TAB 3: HERO SLIDES & BANNERS */}
      {tab === 'media' && (
        <div className="space-y-8">
          {/* Slide Auto-Advance Timing Control */}
          <form
            onSubmit={handleSaveHeroInterval}
            className="bg-card border border-border rounded-[6px] p-5 shadow-[var(--shadow-card)] flex flex-col lg:flex-row lg:items-end justify-between gap-4"
          >
            <div className="space-y-1 max-w-xl">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-gold-dark shrink-0" aria-hidden="true" />
                <h2 className="font-serif text-xl font-semibold text-espresso">
                  Hero Slide Auto-Advance Timing
                </h2>
              </div>
              <p className="text-xs text-muted leading-relaxed">
                Choose how many seconds each homepage banner stays visible before smoothly fading to
                the next slide when more than 1 slide is active (default:{' '}
                {DEFAULT_HERO_SLIDE_INTERVAL_SECONDS}s).
              </p>
            </div>

            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label
                  htmlFor="hero-slide-interval"
                  className="block text-xs font-bold text-espresso mb-1"
                >
                  Change Slide Every (Seconds)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="hero-slide-interval"
                    type="number"
                    min={MIN_HERO_SLIDE_INTERVAL_SECONDS}
                    max={MAX_HERO_SLIDE_INTERVAL_SECONDS}
                    step={1}
                    value={heroIntervalSeconds}
                    onChange={(e) => setHeroIntervalSeconds(e.target.value)}
                    className="w-24 h-10 px-3 bg-cream/70 border border-border rounded-[4px] text-sm font-bold tabular-nums text-espresso focus:border-gold"
                  />
                  <div className="flex items-center gap-1" role="group" aria-label="Quick interval presets">
                    {[2, 3, 5, 7].map((sec) => {
                      const active = Number(heroIntervalSeconds) === sec;
                      return (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => setHeroIntervalSeconds(String(sec))}
                          className={`h-10 px-2.5 rounded-[4px] border text-xs font-bold tabular-nums transition-colors ${
                            active
                              ? 'bg-primary text-cream border-primary'
                              : 'bg-cream text-espresso border-border hover:border-gold'
                          }`}
                        >
                          {sec}s
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={savingHeroInterval}
                className="h-10 px-5 bg-primary text-cream rounded-[4px] text-xs font-bold uppercase tracking-[0.1em] hover:bg-chocolate disabled:opacity-60 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                {savingHeroInterval ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>Save Timing</span>
              </button>
            </div>
          </form>

          {/* Hero Slides CRUD (Full-Viewport Image-Only Banners) */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form
              onSubmit={handleSaveSlide}
              className="bg-card border border-border rounded-[6px] p-5 shadow-[var(--shadow-card)] space-y-4 h-fit"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-xl font-semibold text-espresso">
                  {editingSlideId ? 'Edit Hero Image' : 'Add Hero Image'}
                </h2>
                {editingSlideId && (
                  <button
                    type="button"
                    onClick={() => resetSlideForm()}
                    className="text-xs font-bold text-muted hover:text-espresso inline-flex items-center gap-1"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Cancel</span>
                  </button>
                )}
              </div>

              <p className="text-xs text-muted leading-relaxed">
                Upload separate full-resolution banner images for Desktop/Tablet and Mobile, then
                pick where tapping or clicking anywhere on the banner navigates.
              </p>

              <div className="space-y-4 pt-1">
                <div className="rounded-[6px] border border-border bg-cream/40 p-3.5 space-y-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-gold-dark">
                    <Monitor className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Desktop &amp; Tablet View</span>
                  </div>
                  <ImageUploader
                    folder="hero"
                    preserveQuality
                    previewAspect="landscape"
                    multiple={false}
                    value={slideImage}
                    onChange={setSlideImage}
                    label="Desktop & Tablet Banner Image *"
                    helperText="Shown on desktop and tablet screens. Recommended: 1920 × 1080 px landscape (up to 10 MB)."
                  />
                </div>

                <div className="rounded-[6px] border border-border bg-cream/40 p-3.5 space-y-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-gold-dark">
                    <Smartphone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Mobile View</span>
                  </div>
                  <ImageUploader
                    folder="hero"
                    preserveQuality
                    previewAspect="portrait"
                    multiple={false}
                    value={slideMobileImage}
                    onChange={setSlideMobileImage}
                    label="Mobile Banner Image"
                    helperText="Shown on mobile screens. Recommended: 1080 × 1920 px portrait (up to 10 MB). Uses the desktop image if left empty."
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="slide-nav-preset"
                  className="block text-xs font-bold text-espresso mb-1"
                >
                  Click Navigation Page
                </label>
                <select
                  id="slide-nav-preset"
                  value={matchedNavPreset}
                  onChange={(e) => {
                    if (e.target.value !== '__custom__') {
                      setSlideBtnLink(e.target.value);
                    }
                  }}
                  className="w-full h-10 px-3 bg-cream/70 border border-border rounded-[4px] text-xs font-medium text-espresso focus:border-gold"
                >
                  {slideNavPresets.map((preset) => (
                    <option key={preset.value} value={preset.value}>
                      {preset.label}
                    </option>
                  ))}
                  <option value="__custom__">Custom Page Path / URL</option>
                </select>
              </div>

              <div>
                <label htmlFor="slide-link" className="block text-xs font-bold text-espresso mb-1">
                  Destination Link *
                </label>
                <input
                  id="slide-link"
                  type="text"
                  required
                  value={slideBtnLink}
                  onChange={(e) => setSlideBtnLink(e.target.value)}
                  placeholder="/collections or /category/necklace"
                  className="w-full h-10 px-3 bg-cream/70 border border-border rounded-[4px] text-xs font-mono text-espresso focus:border-gold"
                />
                <p className="text-[11px] text-muted mt-1">
                  Clicking anywhere on this hero banner navigates customers to this page.
                </p>
              </div>

              <div>
                <label htmlFor="slide-title" className="block text-xs font-bold text-espresso mb-1">
                  Slide Name / Alt Text (optional)
                </label>
                <input
                  id="slide-title"
                  type="text"
                  value={slideTitle}
                  onChange={(e) => setSlideTitle(e.target.value)}
                  placeholder="Festival Celebration Banner"
                  className="w-full h-10 px-3 bg-cream/70 border border-border rounded-[4px] text-sm text-espresso focus:border-gold"
                />
                <p className="text-[11px] text-muted mt-1">
                  Shown only in admin &amp; image alt text — never overlaid on the homepage image.
                </p>
              </div>

              <div className="flex items-center justify-between gap-3">
                <div className="w-28">
                  <label htmlFor="slide-order" className="block text-xs font-bold text-espresso mb-1">
                    Slide Order
                  </label>
                  <input
                    id="slide-order"
                    type="number"
                    min={1}
                    value={slideOrder}
                    onChange={(e) => setSlideOrder(e.target.value)}
                    className="w-full h-9 px-2.5 bg-cream/70 border border-border rounded-[4px] text-xs tabular-nums text-espresso"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs font-bold text-espresso cursor-pointer pt-4">
                  <input
                    type="checkbox"
                    checked={slideActive}
                    onChange={(e) => setSlideActive(e.target.checked)}
                    className="w-4 h-4 accent-primary"
                  />
                  <span>Active Slide</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={savingSlide}
                className="w-full h-10 bg-primary text-cream rounded-[4px] text-xs font-bold uppercase tracking-[0.1em] hover:bg-chocolate disabled:opacity-60 inline-flex items-center justify-center gap-1.5"
              >
                {savingSlide ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : editingSlideId ? (
                  <Save className="w-4 h-4" />
                ) : (
                  <Plus className="w-4 h-4" />
                )}
                <span>{editingSlideId ? 'Save Hero Slide' : 'Add Hero Slide'}</span>
              </button>
            </form>

            <div className="lg:col-span-2 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-serif text-xl font-semibold text-espresso">
                  Homepage Hero Slides ({slides.length})
                </h2>
                <span className="text-xs text-muted">
                  {slides.filter((s) => s.is_active).length > 1
                    ? `Auto-advancing every ${normalizeHeroSlideIntervalSeconds(heroIntervalSeconds)}s`
                    : 'Add 2+ active slides to enable smooth auto-sliding'}
                </span>
              </div>
              {slides.length === 0 ? (
                <div className="bg-card border border-dashed border-border-strong rounded-[6px] p-8 text-center text-sm text-muted">
                  No hero images uploaded yet. Upload your first homepage banner on the left.
                </div>
              ) : (
                slides.map((s) => (
                  <div
                    key={s.id}
                    className="bg-card border border-border rounded-[6px] p-4 shadow-[var(--shadow-card)] flex flex-col sm:flex-row items-start sm:items-center gap-4"
                  >
                    <div className="flex items-end gap-2.5 shrink-0 w-full sm:w-auto">
                      <div className="space-y-1 flex-1 sm:flex-none">
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-muted">
                          <Monitor className="w-3 h-3 text-gold-dark" aria-hidden="true" />
                          <span>Desktop &amp; Tablet</span>
                        </span>
                        <div className="w-full sm:w-36 aspect-[16/9] rounded-[4px] overflow-hidden bg-cream border border-border">
                          {s.preview_url ? (
                            <img
                              src={s.preview_url}
                              alt={`${s.title} desktop and tablet banner`}
                              loading="lazy"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <StorageImage
                              storagePath={s.storage_path}
                              alt={`${s.title} desktop and tablet banner`}
                              fallbackLabel={s.title}
                              loading="lazy"
                            />
                          )}
                        </div>
                      </div>

                      <div className="space-y-1 shrink-0">
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-muted">
                          <Smartphone className="w-3 h-3 text-gold-dark" aria-hidden="true" />
                          <span>Mobile</span>
                        </span>
                        <div className="w-16 aspect-[3/4] rounded-[4px] overflow-hidden bg-cream border border-border">
                          {s.mobile_preview_url ? (
                            <img
                              src={s.mobile_preview_url}
                              alt={`${s.title} mobile banner`}
                              loading="lazy"
                              className="w-full h-full object-cover"
                            />
                          ) : s.mobile_storage_path ? (
                            <StorageImage
                              storagePath={s.mobile_storage_path}
                              alt={`${s.title} mobile banner`}
                              fallbackLabel="Mobile"
                              loading="lazy"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center p-1 text-center text-[9px] font-semibold leading-tight text-muted bg-beige/60">
                              Uses Desktop
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-gold-dark">
                          Slide #{s.sort_order}
                        </span>
                        <span
                          className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-[3px] ${
                            s.is_active
                              ? 'bg-success-bg text-success'
                              : 'bg-beige text-muted'
                          }`}
                        >
                          {s.is_active ? 'Active' : 'Hidden'}
                        </span>
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-[3px] bg-beige text-espresso">
                          {s.mobile_storage_path || s.mobile_preview_url
                            ? 'Desktop + Mobile'
                            : 'Shared Image'}
                        </span>
                      </div>
                      <h3 className="font-serif text-lg font-semibold text-espresso truncate mt-0.5">
                        {s.title}
                      </h3>
                      <p className="text-xs text-muted mt-1 inline-flex items-center gap-1.5 break-all">
                        <Link2 className="w-3.5 h-3.5 text-gold-dark shrink-0" aria-hidden="true" />
                        <span>Click navigates to:</span>
                        <span className="font-mono font-bold text-espresso">
                          {sanitizeSlideNavigationLink(s.button_link)}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEditSlide(s)}
                        aria-label={`Edit ${s.title}`}
                        className="p-2 rounded-[4px] border border-border bg-cream text-espresso hover:border-gold"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteSlideTarget(s)}
                        aria-label={`Delete ${s.title}`}
                        className="p-2 rounded-[4px] border border-border bg-cream text-muted hover:text-error hover:border-error/50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Plum Jewellery Promo Banner */}
          <form
            onSubmit={handleSaveBanner}
            className="bg-card border border-border rounded-[6px] p-6 shadow-[var(--shadow-card)] space-y-4"
          >
            <h2 className="font-serif text-xl font-semibold text-espresso">
              Homepage Jewellery Feature Banner
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-3">
                <div>
                  <label htmlFor="bn-sub" className="block text-xs font-bold text-espresso mb-1">
                    Eyebrow Subtitle
                  </label>
                  <input
                    id="bn-sub"
                    type="text"
                    value={bannerSubtitle}
                    onChange={(e) => setBannerSubtitle(e.target.value)}
                    className="w-full h-10 px-3 bg-cream/70 border border-border rounded-[4px] text-sm text-espresso focus:border-gold"
                  />
                </div>
                <div>
                  <label htmlFor="bn-title" className="block text-xs font-bold text-espresso mb-1">
                    Banner Title
                  </label>
                  <input
                    id="bn-title"
                    type="text"
                    value={bannerTitle}
                    onChange={(e) => setBannerTitle(e.target.value)}
                    className="w-full h-10 px-3 bg-cream/70 border border-border rounded-[4px] text-sm text-espresso focus:border-gold"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="bn-btn" className="block text-xs font-bold text-espresso mb-1">
                      Button Text
                    </label>
                    <input
                      id="bn-btn"
                      type="text"
                      value={bannerBtnText}
                      onChange={(e) => setBannerBtnText(e.target.value)}
                      className="w-full h-10 px-3 bg-cream/70 border border-border rounded-[4px] text-xs text-espresso focus:border-gold"
                    />
                  </div>
                  <div>
                    <label htmlFor="bn-link" className="block text-xs font-bold text-espresso mb-1">
                      Button Link
                    </label>
                    <input
                      id="bn-link"
                      type="text"
                      value={bannerBtnLink}
                      onChange={(e) => setBannerBtnLink(e.target.value)}
                      className="w-full h-10 px-3 bg-cream/70 border border-border rounded-[4px] text-xs font-mono text-espresso focus:border-gold"
                    />
                  </div>
                </div>
              </div>

              <ImageUploader
                folder="banners"
                multiple={false}
                value={bannerImage}
                onChange={setBannerImage}
                label="Banner Feature Photo"
              />
            </div>

            <button
              type="submit"
              disabled={savingBanner}
              className="px-6 py-2.5 bg-primary text-cream rounded-[4px] text-xs font-bold uppercase tracking-[0.1em] hover:bg-chocolate disabled:opacity-60 inline-flex items-center gap-1.5"
            >
              {savingBanner ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>Save Jewellery Banner</span>
            </button>
          </form>
        </div>
      )}

      <ConfirmDeleteModal
        open={Boolean(deleteSlideTarget)}
        title="Delete Hero Slide"
        description={`Delete homepage hero slide "${deleteSlideTarget?.title ?? ''}"?`}
        loading={deletingSlide}
        onCancel={() => setDeleteSlideTarget(null)}
        onConfirm={confirmDeleteSlide}
      />

      <ChangePasswordModal open={changePwOpen} onClose={() => setChangePwOpen(false)} />
    </div>
  );
}
