# Project memory

## Product intent & audience

- Video yaratish ilovasi (vite-react), foydalanuvchining oʻz Supabase loyihasi bilan integratsiyalashgan (`@supabase/supabase-js`).
- Kreditga asoslangan model: yangi foydalanuvchi `users` jadvalida 10 bepul kredit bilan yaratiladi; har bir video yaratish 5 kredit.
- Toʻlov oqimi: "Kredit olish" boʻlimida tarif tanlanadi, chek yuklanadi, `payments` jadvaliga `status='kutilmoqda'` bilan yozuv qoʻshiladi.
- Joriy kredit balansi yuqori panelda koʻrsatiladi; kredit 5 dan kam boʻlsa video yaratilmaydi va foydalanuvchiga oʻzbekcha xabar chiqadi.

## Brand personality & voice

- Foydalanuvchi murojaatlari oʻzbek tilida; xabarlar aniq va amaliy (masalan, kredit yetmasligi haqida ogohlantirish).

## Visual design & UX direction

- Tailwind CSS + lucide-react ikonkalar (`.bolt/prompt` boʻyicha qoʻshimcha UI paketlar oʻrnatilmaydi).
- Balans yuqori panelda; toʻlov oqimi: tarif tanlash → chek yuklash → yuborish, muvaffaqiyat xabari bilan.

## Decisions, constraints & rationale

- Ulanish endi foydalanuvchi Supabase loyihasiga yoʻnaltirildi: `https://ggnpfrcmsqdcfqbiihqb.supabase.co` (Project ID: `ggnpfrcmsqdcfqbiihqb`), yangi formatdagi publishable kalit ishlatiladi. Kalit xavfsiz saqlanadi va hech qachon hujjat/kod izohlariga yozilmaydi.
- `.env` fayli yoʻq — ulanish sozlamalari toʻgʻridan-toʻgʻri kod orqali boshqarilmoqda.
- Foydalanuvchi loyihasida `users`, `videos`, `payments` jadvallari va grantlar hozircha yoʻq; ularni yaratuvchi SQL skript tayyorlanmoqda — foydalanuvuni Supabase SQL Editorida oʻzi ishga tushirishi kerak (Bolt uchun yopiq hudud).
- Ulanish sinovi oʻtdi: soʻrovlar foydalanuvchi loyihasiga yetib boradi, loyiha muvaffaqiyatli quriladi.
- Kredit yozuvlari xatolik boʻlsa qaytariladigan tarzda bajariladi.

## Open questions & assumptions

- SQL skript foydalanuvchi tomonidan ishga tushirilgach jadvallar/RLS siyosatlari uning loyihasida paydo boʻladi deb taxmin qilinadi — buni tasdiqlash kerak.
- Foydalanuvchi autentifikatsiyasining aniq mexanizmi belgilanmagan (hozircha `users` jadvalidan oʻqish/qoʻshish mantiqiy hal qilingan).
- Toʻlovlar qoʻlda tasdiqlanadimi (`kutilmoqda` → boshqa statuslarga oʻtish) — aniqlanmagan.