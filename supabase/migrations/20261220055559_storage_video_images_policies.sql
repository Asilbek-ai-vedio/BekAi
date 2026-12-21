/*
# Allow authenticated users to upload images to video-images bucket

1. Storage
- "video-images" public bucketga authenticated foydalanuvchilar o'z papkasiga (uid/ prefiksi) rasm yuklashi va o'qishi uchun policy.
2. Security
- Faqat auth.uid() = folder nomi bo'lgan fayllarga ruxsat.
*/

DROP POLICY IF EXISTS "authenticated can upload own images" ON storage.objects;
CREATE POLICY "authenticated can upload own images"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'video-images' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "authenticated can read own images" ON storage.objects;
CREATE POLICY "authenticated can read own images"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'video-images' AND (storage.foldername(name))[1] = auth.uid()::text);
