/*
# Fix app_settings: one row per user + auto-create on signup

1. Modified Tables
- `app_settings`: oldinkgi `id=1` bitta-qator cheklovi olib tashlandi.
  - `user_id` endi primary key — har bir foydalanuvchiga bitta qator.
  - `id` ustuni endi ishlatilmaydi (default olib tashlandi).
2. New Function + Trigger
- `handle_new_user()`: yangi foydalanuvchi ro'yxatdan o'tganda avtomatik 15 kreditli sozlamalar qatori yaratadi.
3. Security
- INSERT policy qo'shildi (trigger uchun ham, frontend fallback uchun ham).
- handle_new_user SECURITY DEFINER, execute huquqi faqat authenticated ga.
*/

ALTER TABLE public.app_settings DROP CONSTRAINT IF EXISTS app_settings_pkey;
ALTER TABLE public.app_settings DROP CONSTRAINT IF EXISTS app_settings_id_check;
ALTER TABLE public.app_settings ALTER COLUMN id DROP DEFAULT;
ALTER TABLE public.app_settings ADD PRIMARY KEY (user_id);

GRANT INSERT ON public.app_settings TO authenticated;

DROP POLICY IF EXISTS "insert_own_settings" ON public.app_settings;
CREATE POLICY "insert_own_settings" ON public.app_settings
FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.app_settings (user_id, credits, video_format, video_quality)
  VALUES (NEW.id, 15, '9:16', '1080p')
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.handle_new_user() TO authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
