/*
# Verify role behind publishable key via SECURITY DEFINER probe

1. New Function
- `probe_role()`: joriy role nomini qaytaradi (SECURITY DEFINER emas, oddiy funksiya — role haqiqiy rolida ishlaydi).
2. Security
- EXECUTE huquqi anon va authenticated ga berilgan.
- Diagnostika uchun; keyingi migrationda o'chiriladi.
*/

CREATE OR REPLACE FUNCTION public.probe_role()
RETURNS text
LANGUAGE sql
SECURITY INVOKER
AS $$
  SELECT current_user::text;
$$;

GRANT EXECUTE ON FUNCTION public.probe_role() TO anon, authenticated;
