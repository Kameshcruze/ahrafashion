# AHRA FASHION | JEWELS — Supabase Backend Setup Guide

Follow these steps to provision your Postgres schema, Row Level Security policies, Storage bucket, and `admin-upload` Edge Function.

---

## 1. Run the SQL Schema

1. Open your Supabase project dashboard and navigate to **SQL Editor**.
2. Click **New query**, paste the full contents of `supabase/schema.sql`, and click **Run**.
3. Verify that:
   - All 16 tables appear under **Table Editor** with RLS enabled.
   - The public-read bucket **`ahra-media`** appears under **Storage -> Buckets** with a 2 MB limit and `image/webp` MIME restriction.
   - Initial seed rows exist in `admins`, `shipping_zones`, `settings`, and `policies`.

---

## 2. Change the Seeded Admin Password Immediately

The migration seeds one account:
- **Username**: `admin`
- **Temporary Password**: `ChangeMe@Ahra2026`

Run the following SQL in the **SQL Editor** right away to set your real password (and clear any old sessions):

```sql
UPDATE public.admins
SET password_hash = extensions.crypt('YOUR_STRONG_NEW_PASSWORD', extensions.gen_salt('bf', 10))
WHERE username = 'admin';

DELETE FROM public.admin_sessions
WHERE admin_id = (SELECT id FROM public.admins WHERE username = 'admin');
```

Also update your real WhatsApp number and UPI details in the `settings` table (or later from the Admin Dashboard):

```sql
UPDATE public.settings SET value = '"919876543210"'::jsonb WHERE key = 'whatsapp_number';
UPDATE public.settings SET value = '"yourupi@okaxis"'::jsonb WHERE key = 'upi_id';
```

---

## 3. Deploy the `admin-upload` Edge Function

Install the Supabase CLI if you have not already (`npm i -g supabase`), then link your project and set secrets:

```bash
# 1. Authenticate & link to your Supabase project
supabase login
supabase link --project-ref YOUR_PROJECT_REF

# 2. Set Edge Function secrets (NEVER expose service_role key in the frontend)
supabase secrets set \
  SUPABASE_URL="https://YOUR_PROJECT_REF.supabase.co" \
  SUPABASE_SERVICE_ROLE_KEY="YOUR_SUPABASE_SERVICE_ROLE_KEY" \
  ALLOWED_ORIGINS="https://www.ahrafashion.in,https://ahrafashion.in,http://localhost:3000"

# 3. Deploy the Edge Function (--no-verify-jwt because admin auth uses custom session tokens)
supabase functions deploy admin-upload --no-verify-jwt
```

> **Note:** Supabase automatically provides `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` inside Edge Functions, and explicitly setting `ALLOWED_ORIGINS` restricts browser upload calls to your own domain(s) and local dev URL.

---

## 4. Configure Frontend Environment Variables

Add these public client variables to your frontend `.env` (or hosting provider environment settings):

```env
VITE_SUPABASE_URL="https://YOUR_PROJECT_REF.supabase.co"
VITE_SUPABASE_ANON_KEY="YOUR_SUPABASE_ANON_KEY"
VITE_SUPABASE_STORAGE_BUCKET="ahra-media"
```

Never place `SUPABASE_SERVICE_ROLE_KEY` in any `VITE_*` variable or client file.

---

## 5. Upload Flow Overview (Frontend -> Edge Function -> Storage -> DB)

1. Convert the selected image client-side to `image/webp` (<= 2 MB) and optionally a WebP thumbnail.
2. `POST /functions/v1/admin-upload` with `{ action: "sign-upload", token, folder: "products", contentType: "image/webp", sizeBytes, includeThumb: true }`.
3. Upload the WebP blob directly to Supabase Storage using the returned `signed_url` / `upload_token`.
4. Call RPC `admin_register_media(p_token, p_storage_path, p_thumb_path, p_width, p_height, p_size_bytes)` to receive the `media.id` UUID.
5. Attach that `media.id` to products (`admin_set_product_images`), categories, hero slides, or banners.
6. To delete media cleanly (both DB row and Storage objects), `POST /functions/v1/admin-upload` with `{ action: "delete-media", token, mediaId }`.
