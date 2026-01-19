import { createClient } from '@supabase/supabase-js';

// Create a Supabase client with service role for storage operations
// This bypasses RLS for file uploads
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

if (!supabaseUrl || !supabaseServiceKey) {
  throw new Error('Missing Supabase environment variables');
}

const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

const VIDEOS_BUCKET = 'videos';
const MAX_FILE_SIZE = 10 * 1024 * 1024 * 1024; // 10GB

export interface UploadVideoOptions {
  file: File;
  userId: string;
  videoId: string;
}

export interface UploadResult {
  path: string;
  url: string;
  size: number;
}

/**
 * Upload a video file to Supabase Storage
 * Files are stored in: videos/{userId}/{videoId}/master.mp4
 */
export async function uploadVideoToStorage({
  file,
  userId,
  videoId,
}: UploadVideoOptions): Promise<UploadResult> {
  // Validate file size
  if (file.size > MAX_FILE_SIZE) {
    throw new Error(`File size exceeds maximum of ${MAX_FILE_SIZE / (1024 * 1024 * 1024)}GB`);
  }

  // Validate file type
  if (!file.type.includes('video/mp4')) {
    throw new Error('Only MP4 files are supported');
  }

  // Generate storage path: videos/{userId}/{videoId}/master.mp4
  const fileName = `${userId}/${videoId}/master.mp4`;

  // Convert File to ArrayBuffer
  const fileBuffer = await file.arrayBuffer();

  // Upload to Supabase Storage
  const { data, error } = await supabaseAdmin.storage
    .from(VIDEOS_BUCKET)
    .upload(fileName, fileBuffer, {
      contentType: 'video/mp4',
      upsert: false,
      cacheControl: '3600',
    });

  if (error) {
    throw new Error(`Failed to upload video: ${error.message}`);
  }

  // Get public URL
  const { data: publicUrlData } = supabaseAdmin.storage
    .from(VIDEOS_BUCKET)
    .getPublicUrl(data.path);

  return {
    path: data.path,
    url: publicUrlData.publicUrl,
    size: file.size,
  };
}

/**
 * Generate a presigned URL for large file uploads
 * This allows the client to upload directly to Supabase Storage
 */
export async function createPresignedUploadUrl({
  userId,
  videoId,
}: {
  userId: string;
  videoId: string;
}): Promise<{ uploadUrl: string; path: string }> {
  const fileName = `${userId}/${videoId}/master.mp4`;

  // Create a signed upload URL that expires in 1 hour
  const { data, error } = await supabaseAdmin.storage
    .from(VIDEOS_BUCKET)
    .createSignedUploadUrl(fileName);

  if (error) {
    throw new Error(`Failed to create presigned URL: ${error.message}`);
  }

  return {
    uploadUrl: data.signedUrl,
    path: data.path,
  };
}

/**
 * Delete a video file from storage
 */
export async function deleteVideoFromStorage(path: string): Promise<void> {
  const { error } = await supabaseAdmin.storage.from(VIDEOS_BUCKET).remove([path]);

  if (error) {
    throw new Error(`Failed to delete video: ${error.message}`);
  }
}

/**
 * Get the public URL for a video file
 */
export function getVideoPublicUrl(path: string): string {
  const { data } = supabaseAdmin.storage.from(VIDEOS_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}
