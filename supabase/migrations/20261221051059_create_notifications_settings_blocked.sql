/*
# Create notifications, settings tables and is_blocked column

1. New Tables
- `notifications`: umumiy va shaxsiy xabarlar.
  - `id` (uuid, primary key)
  - `title` (text) — xabar sarlavhasi
  - `message` (text) — xabar matni
  - `is_all` (boolean, default false) — true bo'lsa hamma foydalanuvchilarga ko'rinadi
  - `user_email` (text, nullable) — aynan shu emailga yuborilgan xabar
  - `created_at` (timestamp)
- `settings` (id=1): to'lov va aloqa sozlamalari.
  - `id` (integer, primary key)
  - `card_number` (text) — to'lov kartasi raqami
  - `card_holder` (text) — karta egasi nomi
  - `support_username` (text) — aloqa uchun Telegram username
  - `updated_at` (timestamp)
- `payments` jadvaliga yangi ustunlar: `user_email`, `plan_name`, `amount_uzs`, `credits_amount` (eski plan/amount/credits ustunlari qoldirildi).
- `users` jadvaliga `is_blocked` (boolean, default false) ustuni qo'shildi.

2. Security
- RLS yoqiladi: notifications — authenticated o'qiydi (is_all=true YOKI user_email = o'z emaili);
  settings — authenticated o'qiydi (faqat id=1 qator, public ma'lumot);
- Grantlar authenticated va anon ga.
- payments uchun yangi ustunlar insert da yozilishi mumkin.
- Namuna settings qatori (id=1) kiritildi.

3. Notes
- credits ustunlari nomi o'zgartirilmadi (faqat UI da "tanga" deb ko'rsatiladi).
*/

CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  message text NOT NULL DEFAULT '',
  is_all boolean NOT NULL DEFAULT false,
  user_email text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.settings (
  id integer PRIMARY KEY,
  card_number text NOT NULL DEFAULT '',
  card_holder text NOT NULL DEFAULT '',
  support_username text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.users ADD COLUMN IF NOT EXISTS is_blocked boolean NOT NULL DEFAULT false;

ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS user_email text,
  ADD COLUMN IF NOT EXISTS plan_name text,
  ADD COLUMN IF NOT EXISTS amount_uzs text,
  ADD COLUMN IF NOT EXISTS credits_amount integer;

GRANT SELECT ON public.notifications TO authenticated, anon;
GRANT SELECT ON public.settings TO authenticated, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.users TO authenticated, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.videos TO authenticated, anon;
GRANT SELECT, INSERT ON public.payments TO authenticated, anon;

DROP POLICY IF EXISTS "select_visible_notifications" ON public.notifications;
CREATE POLICY "select_visible_notifications" ON public.notifications
FOR SELECT TO authenticated, anon
USING (is_all = true OR user_email = (SELECT auth.jwt() ->> 'email'));

DROP POLICY IF EXISTS "select_public_settings" ON public.settings;
CREATE POLICY "select_public_settings" ON public.settings
FOR SELECT TO authenticated, anon
USING (true);

INSERT INTO public.settings (id, card_number, card_holder, support_username)
VALUES (1, '8600 0000 0000 0000 (Uzcard)', 'BEK AI MCHJ', '@bekai_support')
ON CONFLICT (id) DO NOTHING;
