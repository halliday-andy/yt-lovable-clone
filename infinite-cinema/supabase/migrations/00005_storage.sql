-- Migration: 00005_storage
-- Description: Create storage buckets and policies
-- Run this AFTER 00004_functions.sql
-- NOTE: You must also create the buckets in Supabase Dashboard > Storage

-- ==================================================
-- Storage Bucket Policies
-- ==================================================

-- video-proxies bucket policies
-- Allows users to upload and view their own proxy videos
CREATE POLICY "Users can upload proxy videos"
ON storage.objects FOR INSERT
WITH CHECK (
    bucket_id = 'video-proxies'
    AND auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Users can view own proxy videos"
ON storage.objects FOR SELECT
USING (
    bucket_id = 'video-proxies'
    AND auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Users can delete own proxy videos"
ON storage.objects FOR DELETE
USING (
    bucket_id = 'video-proxies'
    AND auth.uid()::text = (storage.foldername(name))[1]
);

-- thumbnails bucket policies
-- Allows users to upload their own thumbnails, anyone can view
CREATE POLICY "Users can upload thumbnails"
ON storage.objects FOR INSERT
WITH CHECK (
    bucket_id = 'thumbnails'
    AND auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Anyone can view thumbnails"
ON storage.objects FOR SELECT
USING (bucket_id = 'thumbnails');

CREATE POLICY "Users can delete own thumbnails"
ON storage.objects FOR DELETE
USING (
    bucket_id = 'thumbnails'
    AND auth.uid()::text = (storage.foldername(name))[1]
);

-- ==================================================
-- IMPORTANT: Manual Steps Required
-- ==================================================
-- After running this migration, go to Supabase Dashboard > Storage and:
-- 1. Create bucket: "video-proxies" (Private)
-- 2. Create bucket: "thumbnails" (Public)
