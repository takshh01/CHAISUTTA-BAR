-- =====================================================================
-- CHAI SUTTA BAR — SUPABASE POSTGRESQL SCHEMA & ROW LEVEL SECURITY (RLS)
-- Run this script in your Supabase project's SQL Editor.
-- =====================================================================

-- 1. Authorized Admin Allowlist (never store passwords in tables!)
CREATE TABLE IF NOT EXISTS public.admin_users (
  email TEXT PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Replace with your authorized admin email address:
INSERT INTO public.admin_users (email)
VALUES ('chawariyatakshh@gmail.com')
ON CONFLICT (email) DO NOTHING;

-- Helper function: checks if the authenticated Supabase user is an authorized admin
CREATE OR REPLACE FUNCTION public.is_cafe_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_users
    WHERE lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

-- 2. Cafe Settings (single row id = 'default')
CREATE TABLE IF NOT EXISTS public.cafe_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  data JSONB NOT NULL,
  published_version INTEGER NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Menu Categories
CREATE TABLE IF NOT EXISTS public.menu_categories (
  id TEXT PRIMARY KEY,
  index_label TEXT NOT NULL DEFAULT '01',
  name TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  group_name TEXT NOT NULL DEFAULT 'mains',
  image_url TEXT,
  image_alt TEXT,
  add_on_heading TEXT,
  add_ons JSONB NOT NULL DEFAULT '[]'::jsonb,
  enabled BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Menu Items (regular items across all categories)
CREATE TABLE IF NOT EXISTS public.menu_items (
  id TEXT PRIMARY KEY,
  category_id TEXT NOT NULL REFERENCES public.menu_categories(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  price NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
  note TEXT NOT NULL DEFAULT '',
  recipe TEXT NOT NULL DEFAULT '',
  ingredients JSONB NOT NULL DEFAULT '[]'::jsonb,
  image_url TEXT,
  image_alt TEXT,
  available BOOLEAN NOT NULL DEFAULT true,
  enabled BOOLEAN NOT NULL DEFAULT true,
  is_signature BOOLEAN NOT NULL DEFAULT false,
  is_house_special BOOLEAN NOT NULL DEFAULT false,
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. Momos Matrix Rows (Steam & Fried variants)
CREATE TABLE IF NOT EXISTS public.momo_rows (
  id TEXT PRIMARY KEY,
  category_id TEXT NOT NULL REFERENCES public.menu_categories(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  recipe TEXT NOT NULL DEFAULT '',
  ingredients JSONB NOT NULL DEFAULT '[]'::jsonb,
  image_url TEXT,
  steam_price NUMERIC(10, 2),
  fried_price NUMERIC(10, 2) NOT NULL CHECK (fried_price >= 0),
  available BOOLEAN NOT NULL DEFAULT true,
  enabled BOOLEAN NOT NULL DEFAULT true,
  is_signature BOOLEAN NOT NULL DEFAULT false,
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 6. Background Music Tracks
CREATE TABLE IF NOT EXISTS public.music_tracks (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  artist TEXT NOT NULL DEFAULT 'Chai Sutta Bar',
  url TEXT NOT NULL,
  storage_path TEXT,
  size_bytes INTEGER NOT NULL DEFAULT 0,
  is_default BOOLEAN NOT NULL DEFAULT false,
  enabled BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 7. Media Asset Library (food images, logo, banners, audio references)
CREATE TABLE IF NOT EXISTS public.media_assets (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  storage_path TEXT,
  kind TEXT NOT NULL CHECK (kind IN ('image', 'logo', 'banner', 'audio')),
  mime_type TEXT NOT NULL DEFAULT 'application/octet-stream',
  size_bytes INTEGER NOT NULL DEFAULT 0,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 8. Full published snapshot table (optional single-query fast sync)
CREATE TABLE IF NOT EXISTS public.cafe_state_store (
  id TEXT PRIMARY KEY,
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =====================================================================
-- ENABLE ROW LEVEL SECURITY ON EVERY TABLE
-- =====================================================================
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cafe_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.momo_rows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.music_tracks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cafe_state_store ENABLE ROW LEVEL SECURITY;

-- Admin allowlist: readable only by authorized admins
DROP POLICY IF EXISTS "admin_users_admin_only" ON public.admin_users;
CREATE POLICY "admin_users_admin_only" ON public.admin_users
  FOR ALL USING (public.is_cafe_admin()) WITH CHECK (public.is_cafe_admin());

-- Cafe settings: public read, admin write
DROP POLICY IF EXISTS "settings_public_read" ON public.cafe_settings;
CREATE POLICY "settings_public_read" ON public.cafe_settings
  FOR SELECT USING (true);
DROP POLICY IF EXISTS "settings_admin_write" ON public.cafe_settings;
CREATE POLICY "settings_admin_write" ON public.cafe_settings
  FOR ALL USING (public.is_cafe_admin()) WITH CHECK (public.is_cafe_admin());

-- Menu categories: public reads enabled categories only; admin full access
DROP POLICY IF EXISTS "categories_public_read" ON public.menu_categories;
CREATE POLICY "categories_public_read" ON public.menu_categories
  FOR SELECT USING (enabled = true OR public.is_cafe_admin());
DROP POLICY IF EXISTS "categories_admin_write" ON public.menu_categories;
CREATE POLICY "categories_admin_write" ON public.menu_categories
  FOR ALL USING (public.is_cafe_admin()) WITH CHECK (public.is_cafe_admin());

-- Menu items: public reads enabled items only; admin full access
DROP POLICY IF EXISTS "items_public_read" ON public.menu_items;
CREATE POLICY "items_public_read" ON public.menu_items
  FOR SELECT USING (enabled = true OR public.is_cafe_admin());
DROP POLICY IF EXISTS "items_admin_write" ON public.menu_items;
CREATE POLICY "items_admin_write" ON public.menu_items
  FOR ALL USING (public.is_cafe_admin()) WITH CHECK (public.is_cafe_admin());

-- Momo rows: public reads enabled rows only; admin full access
DROP POLICY IF EXISTS "momos_public_read" ON public.momo_rows;
CREATE POLICY "momos_public_read" ON public.momo_rows
  FOR SELECT USING (enabled = true OR public.is_cafe_admin());
DROP POLICY IF EXISTS "momos_admin_write" ON public.momo_rows;
CREATE POLICY "momos_admin_write" ON public.momo_rows
  FOR ALL USING (public.is_cafe_admin()) WITH CHECK (public.is_cafe_admin());

-- Music tracks: public reads enabled tracks only; admin full access
DROP POLICY IF EXISTS "music_public_read" ON public.music_tracks;
CREATE POLICY "music_public_read" ON public.music_tracks
  FOR SELECT USING (enabled = true OR public.is_cafe_admin());
DROP POLICY IF EXISTS "music_admin_write" ON public.music_tracks;
CREATE POLICY "music_admin_write" ON public.music_tracks
  FOR ALL USING (public.is_cafe_admin()) WITH CHECK (public.is_cafe_admin());

-- Media assets: public reads images/logos/banners/audio; admin full write
DROP POLICY IF EXISTS "media_public_read" ON public.media_assets;
CREATE POLICY "media_public_read" ON public.media_assets
  FOR SELECT USING (true);
DROP POLICY IF EXISTS "media_admin_write" ON public.media_assets;
CREATE POLICY "media_admin_write" ON public.media_assets
  FOR ALL USING (public.is_cafe_admin()) WITH CHECK (public.is_cafe_admin());

-- Published snapshot store: public reads 'published' only; admin reads/writes all
DROP POLICY IF EXISTS "snapshot_public_read" ON public.cafe_state_store;
CREATE POLICY "snapshot_public_read" ON public.cafe_state_store
  FOR SELECT USING (id = 'published' OR public.is_cafe_admin());
DROP POLICY IF EXISTS "snapshot_admin_write" ON public.cafe_state_store;
CREATE POLICY "snapshot_admin_write" ON public.cafe_state_store
  FOR ALL USING (public.is_cafe_admin()) WITH CHECK (public.is_cafe_admin());

-- =====================================================================
-- STORAGE BUCKETS & POLICIES (cafe-images & cafe-music)
-- =====================================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('cafe-images', 'cafe-images', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
VALUES ('cafe-music', 'cafe-music', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "public_read_cafe_images" ON storage.objects;
CREATE POLICY "public_read_cafe_images" ON storage.objects
  FOR SELECT USING (bucket_id IN ('cafe-images', 'cafe-music'));

DROP POLICY IF EXISTS "admin_manage_cafe_media" ON storage.objects;
CREATE POLICY "admin_manage_cafe_media" ON storage.objects
  FOR ALL USING (
    bucket_id IN ('cafe-images', 'cafe-music') AND public.is_cafe_admin()
  )
  WITH CHECK (
    bucket_id IN ('cafe-images', 'cafe-music') AND public.is_cafe_admin()
  );
