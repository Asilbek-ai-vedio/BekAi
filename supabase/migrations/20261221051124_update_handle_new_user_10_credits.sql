/*
# Fix handle_new_user: create users row with 10 credits and honor is_blocked metadata

1. Modified function
- `handle_new_user()`: endi auth.users ga yangi qo'shilgan foydalanuvchini `public.users` jadvaliga
  10 kredit (credits=10) bilan yozadi. `raw_user_meta_data` da `is_blocked=true` bo'lsa, bloklangan holatda yozadi.
2. Security
- SECURITY DEFINER saqlanadi, search_path pinlangan; EXECUTE faqat authenticated ga.
*/

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.users (id, credits, is_blocked)
  VALUES (NEW.id, 10, COALESCE((NEW.raw_user_meta_data ->> 'is_blocked')::boolean, false))
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.handle_new_user() TO authenticated;
