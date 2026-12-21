/*
# Create users and payments tables, receipts storage, switch signup trigger

1. New Tables
- `users`: har bir foydalanuvchining ma'lumoti va balansi.
  - `id` (uuid, primary key, default auth.uid(), auth.users ga CASCADE bog'langan)
  - `credits` (integer, default 10) — yangi foydalanuvchi 10 bepul kredit oladi
  - `video_format` (text, default '9:16')
  - `video_quality` (text, default '1080p')
  - `created_at` (timestamp)
- `payments`: to'lov cheklari.
  - `id` (uuid, primary key)
  - `user_id` (uuid, auth.users ga CASCADE)
  - `plan` (text) — tarif nomi
  - `amount` (text) — narxi (so'mda)
  - `credits` (integer) — qo'shiladigan kredit
  - `receipt_url` (text) — yuklangan chek manzili
  - `status` (text, default 'kutilmoqda')
  - `created_at` (timestamp)

2. Data migration
- Mavjud `app_settings` qatorlari (kredit balanslari bilan) `users` ga ko'chirildi.

3. Security
- RLS yoqildi ikkala jadvalda; authenticated uchun owner-scoped politsiyalar (users: CRUD, payments: faqat o'qish va kiritish — foydalanuvchi to'lov statusini o'zi o'zgartira olmaydi).
- `handle_new_user()` funksiyasi qayta yozildi: yangi foydalanuvchini `users` jadvaliga 10 kredit bilan qo'shadi.
- `receipts` nomli public storage bucket yaratildi; authenticated foydalanuvchi faqat o'z papkasiga (uid/) chek yuklaydi va o'qiydi.
- app_settings jadvali va uning politsiyalari o'chirilmadi (ma'lumot yo'qolmasligi uchun).
*/

CREATE TABLE IF NOT EXISTS public.users (
  id uuid PRIMARY KEY DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  credits integer NOT NULL DEFAULT 10,
  video_format text NOT NULL DEFAULT '9:16',
  video_quality text NOT NULL DEFAULT '1080p',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  plan text NOT NULL,
  amount text NOT NULL DEFAULT '',
  credits integer NOT NULL DEFAULT 0,
  receipt_url text,
  status text NOT NULL DEFAULT 'kutilmoqda',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.users TO authenticated;
GRANT SELECT, INSERT ON public.payments TO authenticated;

DROP POLICY IF EXISTS "select_own_user" ON public.users;
CREATE POLICY "select_own_user" ON public.users
FOR SELECT TO authenticated USING (auth.uid() = id);

DROP POLICY IF EXISTS "insert_own_user" ON public.users;
CREATE POLICY "insert_own_user" ON public.users
FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "update_own_user" ON public.users;
CREATE POLICY "update_own_user" ON public.users
FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "delete_own_user" ON public.users;
CREATE POLICY "delete_own_user" ON public.users
FOR DELETE TO authenticated USING (auth.uid() = id);

DROP POLICY IF EXISTS "select_own_payments" ON public.payments;
CREATE POLICY "select_own_payments" ON public.payments
FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert_own_payments" ON public.payments;
CREATE POLICY "insert_own_payments" ON public.payments
FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

INSERT INTO public.users (id, credits, video_format, video_quality)
SELECT user_id, credits, video_format, video_quality FROM public.app_settings
ON CONFLICT (id) DO NOTHING;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.users (id, credits) VALUES (NEW.id, 10)
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

INSERT INTO storage.buckets (id, name, public) VALUES ('receipts', 'receipts', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "authenticated can upload own receipts" ON storage.objects;
CREATE POLICY "authenticated can upload own receipts"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'receipts' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "authenticated can read own receipts" ON storage.objects;
CREATE POLICY "authenticated can read own receipts"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'receipts' AND (storage.foldername(name))[1] = auth.uid()::text);
