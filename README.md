# AHRA FASHION | JEWELS — E-Commerce Storefront & Admin Panel

Luxury Indian women's dresses and handcrafted jewellery storefront (`www.ahrafashion.in`) built with **React + Vite + TypeScript + Tailwind CSS** and backed by **Supabase Postgres, Row Level Security (RLS), Storage (`ahra-media`), and Edge Functions (`admin-upload`)**.

- **Payment Policy**: UPI Only via WhatsApp (`+91 95852 62522`) — Cash on Delivery (COD) is permanently disabled.
- **Shipping Policy**: Free delivery across Tamil Nadu (`₹0`), configurable shipping across all other Indian states (default `₹100`), with an optional free-delivery threshold.
- **Return Policy**: Strict No Return and No Refund policy displayed across policies and checkout review.
- **Media Pipeline**: All uploaded images are converted in-browser to `.webp` (≤ 1600px main + 480px thumbnail) and uploaded through signed URLs from the `admin-upload` Edge Function.

---

## 1. Prerequisites

- Node.js 20+ (or Bun 1.1+)
- A [Supabase](https://supabase.com/) account and project
- [Supabase CLI](https://supabase.com/docs/guides/cli) (`npm install -g supabase`)
- A Vercel or Netlify account for frontend hosting

---

## 2. Supabase Project Setup

1. Create a new project in the [Supabase Dashboard](https://supabase.com/dashboard).
2. Choose a region close to your Indian audience (recommended: **Mumbai `ap-south-1`** or **Singapore `ap-southeast-1`**).
3. Copy the following values from **Project Settings → API**:
   - **Project URL** (`https://<PROJECT_REF>.supabase.co`)
   - **Anon public key** (`VITE_SUPABASE_ANON_KEY`)
   - **Service role key** (`SUPABASE_SERVICE_ROLE_KEY` — **server/Edge Function secret only; NEVER expose in frontend env vars**)

---

## 3. Run the Database Schema & Seed SQL

1. In your Supabase Dashboard, open **SQL Editor → New Query**.
2. Paste the full contents of **`supabase/schema.sql`** and click **Run**.
   - Creates all 16 tables with Row Level Security (RLS) enabled and default `anon`/`authenticated` table privileges revoked.
   - Creates the public-read `ahra-media` storage bucket restricted strictly to `image/webp` (max 2 MB) with zero public upload/delete policies.
   - Installs all storefront RPCs (`validate_coupon`, `place_order`, `track_order`) and all `admin_*` SECURITY DEFINER RPCs protected by `assert_admin(p_token)`.
   - Seeds the default admin user, shipping zones (Tamil Nadu Free, Other Indian States ₹100), policies, and public store settings.
3. Next, open a **New Query**, paste the full contents of **`supabase/seed.sql`**, and click **Run**.
   - Seeds 2 main categories (`Dresses`, `Jewellery`), 10 subcategories, 12 sample products, 3 hero slides, the plum jewellery banner, and 2 sample coupons (`FESTIVE10`, `AHRA200`).

---

## 4. Deploy the `admin-upload` Edge Function

The `admin-upload` Edge Function verifies the admin session token via `assert_admin(p_token)` and issues short-lived signed upload URLs strictly for `.webp` files in `ahra-media`.

```bash
# 1. Sign in and link your Supabase project
supabase login
supabase link --project-ref YOUR_PROJECT_REF

# 2. Set Edge Function secrets (replace with your real values)
supabase secrets set \
  SUPABASE_URL="https://YOUR_PROJECT_REF.supabase.co" \
  SUPABASE_SERVICE_ROLE_KEY="YOUR_SUPABASE_SERVICE_ROLE_KEY" \
  ALLOWED_ORIGINS="https://www.ahrafashion.in,https://ahrafashion.in,http://localhost:3000"

# 3. Deploy the Edge Function
# (--no-verify-jwt is required because admin authentication uses custom session tokens)
supabase functions deploy admin-upload --no-verify-jwt
```

---

## 5. Configure Frontend Environment Variables

Copy `.env.example` to `.env` for local development (never commit `.env`):

```env
VITE_SUPABASE_URL="https://YOUR_PROJECT_REF.supabase.co"
VITE_SUPABASE_ANON_KEY="YOUR_SUPABASE_ANON_KEY"
VITE_SUPABASE_STORAGE_BUCKET="ahra-media"
```

Run locally:

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
```

Run automated unit & security tests:

```bash
npx tsx --test src/lib/storage.test.ts src/utils/cart.test.ts src/lib/adminUploadValidation.test.ts src/utils/catalogFilter.test.ts src/utils/checkout.test.ts src/utils/adminHelpers.test.ts src/lib/securityChecks.test.ts
```

---

## 6. Change the Initial Admin Password Immediately

The schema seeds one bootstrap admin account:
- **Admin Login URL**: `/admin/login`
- **Username**: `admin`
- **Temporary Password**: `ChangeMe@Ahra2026`

Change this password immediately before going live using **either** method:

### Option A: From the Admin Panel (Recommended)
1. Sign in at `https://www.ahrafashion.in/admin/login`.
2. Click your profile menu in the top-right bar → **Change Password** (or go to **Policies & Settings → Store Info & Security**).
3. Enter the current password and a strong new password (8+ characters). All other active admin sessions are immediately invalidated.

### Option B: Directly in Supabase SQL Editor (bcrypt hash)
```sql
UPDATE public.admins
SET password_hash = extensions.crypt('YOUR_STRONG_NEW_PASSWORD', extensions.gen_salt('bf', 10))
WHERE username = 'admin';

DELETE FROM public.admin_sessions
WHERE admin_id = (SELECT id FROM public.admins WHERE username = 'admin');
```

Also verify your WhatsApp number (`919585262522`) and merchant UPI ID / QR code under **Admin → Policies & Settings** and **Admin → Payments (UPI)**.

---

## 7. Deploy the Frontend to `www.ahrafashion.in`

SPA rewrites are already pre-configured for both Vercel (`vercel.json`) and Netlify (`public/_redirects`) so refreshing deep links such as `/dresses`, `/product/:slug`, and `/admin/orders` works seamlessly.

### Option A: Deploy on Vercel
1. Push this repository to GitHub/GitLab/Bitbucket and import it at [vercel.com/new](https://vercel.com/new).
2. Framework Preset: **Vite** · Build Command: `npm run build` · Output Directory: `dist`.
3. Under **Project Settings → Environment Variables**, add:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_SUPABASE_STORAGE_BUCKET` = `ahra-media`
4. Click **Deploy**.
5. Under **Project Settings → Domains**, add **`www.ahrafashion.in`** and **`ahrafashion.in`** (redirect root apex to `www.ahrafashion.in`).
6. In your DNS registrar, configure the records Vercel provides:
   - `CNAME` record for `www` → `cname.vercel-dns.com`
   - `A` record for `@` → `76.76.21.21`

### Option B: Deploy on Netlify
1. Import the repository at [app.netlify.com](https://app.netlify.com/).
2. Build Command: `npm run build` · Publish Directory: `dist`.
3. Under **Site Configuration → Environment Variables**, add `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `VITE_SUPABASE_STORAGE_BUCKET=ahra-media`.
4. Under **Domain Management**, add **`www.ahrafashion.in`** and point your DNS `CNAME` (`www` → `<your-site>.netlify.app`) and enable automatic Let's Encrypt HTTPS.

### Post-Deployment Checklist
- Confirm `ALLOWED_ORIGINS` on the `admin-upload` Edge Function includes `https://www.ahrafashion.in`.
- Visit `https://www.ahrafashion.in/sitemap.xml` and `https://www.ahrafashion.in/robots.txt` to verify indexing configuration.
- Replace the seeded sample images with your real WebP product photos, hero slides, and UPI QR code via `/admin`.
