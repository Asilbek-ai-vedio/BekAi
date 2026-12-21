/*
# AI Video app: videos table and settings table

1. New Tables
- `videos`: yaratilgan videolar tarixi (chat xabarlari bilan birga).
  - `id` (uuid, primary key)
  - `title` (text) — video uchun foydalanuvchi yozgan promt/sarlavha
  - `prompt` (text) — to'liq matn
  - `image_url` (text, nullable) — yuklangan rasm manzili
  - `voice` (text) — ovoz rejimi: 'ai' | 'record' | 'music'
  - `format` (text) — 9:16 yoki 16:9
  - `quality` (text) — 720p / 1080p
  - `video_url` (text, nullable) — tayyor video manzili
  - `status` (text) — 'processing' | 'ready' | 'error'
  - `created_at` (timestamp)
- `app_settings`: bitta qatorli (id=1) ilova sozlamalari va holati.
  - `id` (integer, primary key, default 1)
  - `credits` (integer) — joriy kredit balansi
  - `video_format` (text) — '9:16' | '16:9'
  - `video_quality` (text) — '720p' | '1080p'
  - `updated_at` (timestamp)

2. Security
- RLS yoqiladi ikkala jadvalda.
- authenticated rollarga CRUD grant beriladi.
- Videolar faqat o'z egasiga ko'rinadi (auth.uid() = user_id).
- Sozlamalar faqat o'z egasini tahrirlashi mumkin.
- auth.users ga CASCADE bilan bog'lanadi.
- user_id ustuni DEFAULT auth.uid() — frontend user_id yubormasdan ham ishlaydi.
*/

CREATE TABLE IF NOT EXISTS public.videos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  prompt text NOT NULL DEFAULT '',
  image_url text,
  voice text NOT NULL DEFAULT 'ai',
  format text NOT NULL DEFAULT '9:16',
  quality text NOT NULL DEFAULT '1080p',
  video_url text,
  status text NOT NULL DEFAULT 'processing',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.app_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  credits integer NOT NULL DEFAULT 15,
  video_format text NOT NULL DEFAULT '9:16',
  video_quality text NOT NULL DEFAULT '1080p',
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.videos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS videos_user_created_idx ON public.videos (user_id, created_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.videos TO authenticated;
GRANT SELECT, UPDATE ON public.app_settings TO authenticated;

DROP POLICY IF EXISTS "select_own_videos" ON public.videos;
CREATE POLICY "select_own_videos" ON public.videos
FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert_own_videos" ON public.videos;
CREATE POLICY "insert_own_videos" ON public.videos
FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "update_own_videos" ON public.videos;
CREATE POLICY "update_own_videos" ON public.videos
FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete_own_videos" ON public.videos;
CREATE POLICY "delete_own_videos" ON public.videos
FOR DELETE TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "select_own_settings" ON public.app_settings;
CREATE POLICY "select_own_settings" ON public.app_settings
FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "update_own_settings" ON public.app_settings;
CREATE POLICY "update_own_settings" ON public.app_settings
FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
