/*
# Make legacy app_settings.id nullable so the signup trigger can insert rows
*/
ALTER TABLE public.app_settings ALTER COLUMN id DROP NOT NULL;