/*
# Grant anon role access to app tables (app connects with publishable key)

1. Security
- Ilova publishable kalit bilan anon roligida ulanadi, lekin grantlar faqat authenticated ga berilgan edi.
- `users`, `videos`, `payments` jadvallariga anon uchun ham xuddi shu CRUD grantlar berildi.
- RLS politsiyalari o'zgarmadi: anon sifatida auth.uid() = null bo'lgani uchun foydalanuvchi ma'lumotlariga kirish faqat haqiqiy sessiya bilan mumkin.
- payments uchun faqat SELECT + INSERT (foydalanuvchi statusni o'zgartira olmaydi).
*/

GRANT SELECT, INSERT, UPDATE, DELETE ON public.users TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.videos TO anon;
GRANT SELECT, INSERT ON public.payments TO anon;
