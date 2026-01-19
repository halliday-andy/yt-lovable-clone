import { uploadToS3, downloadFromS3, getPresignedDownloadUrl, deleteFromS3 } from './s3-client';
import { createClient } from '@/lib/supabase/server';
import { promises as fs } from 'fs';

export interface MasterUploadResult {
  s3Key: string;
  fileSize: number;
  uploadedAt: Date;
}

/**
 * Upload master video file to S3 Glacier Instant Retrieval
 * @param videoId Video UUID
 * @param userId User UUID
 * @param filePath Local path to master file
 * @param metadata Optional metadata to store with file
 * @returns Upload result with S3 key
 */
export async function uploadMasterToS3(
  videoId: string,
  userId: string,
  filePath: string,
  metadata?: Record<string, string>
): Promise<MasterUploadResult> {
  // Read file
  const fileBuffer = await fs.readFile(filePath);
  const stats = await fs.stat(filePath);

  // S3 key format: masters/{userId}/{videoId}/master.mp4
  const s3Key = `masters/${userId}/${videoId}/master.mp4`;

  // Upload to S3 with Glacier Instant Retrieval storage class
  await uploadToS3({
    key: s3Key,
    body: fileBuffer,
    contentType: 'video/mp4',
    storageClass: 'GLACIER_IR', // Cost-effective with instant retrieval
    metadata: {
      video_id: videoId,
      user_id: userId,
      uploaded_at: new Date().toISOString(),
      ...metadata,
    },
  });

  return {
    s3Key,
    fileSize: stats.size,
    uploadedAt: new Date(),
  };
}

/**
 * Upload master video from buffer (for API routes)
 * @param videoId Video UUID
 * @param userId User UUID
 * @param fileBuffer File content as Buffer
 * @param metadata Optional metadata
 * @returns Upload result
 */
export async function uploadMasterBufferToS3(
  videoId: string,
  userId: string,
  fileBuffer: Buffer,
  metadata?: Record<string, string>
): Promise<MasterUploadResult> {
  const s3Key = `masters/${userId}/${videoId}/master.mp4`;

  await uploadToS3({
    key: s3Key,
    body: fileBuffer,
    contentType: 'video/mp4',
    storageClass: 'GLACIER_IR',
    metadata: {
      video_id: videoId,
      user_id: userId,
      uploaded_at: new Date().toISOString(),
      ...metadata,
    },
  });

  return {
    s3Key,
    fileSize: fileBuffer.length,
    uploadedAt: new Date(),
  };
}

/**
 * Download master video from S3
 * @param s3Key S3 object key (from video.s3_master_key)
 * @returns File content as Buffer
 */
export async function downloadMasterFromS3(s3Key: string): Promise<Buffer> {
  return await downloadFromS3(s3Key);
}

/**
 * Get presigned download URL for master video
 * Useful for direct downloads without going through app server
 * @param s3Key S3 object key
 * @param expiresIn URL expiration in seconds (default: 1 hour)
 * @returns Presigned URL
 */
export async function getMasterDownloadUrl(s3Key: string, expiresIn: number = 3600): Promise<string> {
  return await getPresignedDownloadUrl(s3Key, expiresIn);
}

/**
 * Delete master video from S3
 * @param s3Key S3 object key
 */
export async function deleteMasterFromS3(s3Key: string): Promise<void> {
  await deleteFromS3(s3Key);
}

/**
 * Move master from Supabase Storage to S3
 * Used to migrate uploaded files to cold storage
 * @param videoId Video UUID
 * @param userId User UUID
 * @param supabaseStoragePath Current path in Supabase Storage
 * @returns S3 key
 */
export async function migrateMasterToS3(
  videoId: string,
  userId: string,
  supabaseStoragePath: string
): Promise<string> {
  const supabase = await createClient();

  // Download from Supabase Storage
  const pathParts = supabaseStoragePath.split('/');
  const bucketPath = pathParts.slice(pathParts.indexOf(userId)).join('/');

  const { data: fileData, error: downloadError } = await supabase.storage
    .from('video-proxies') // Master files temporarily stored here before migration
    .download(bucketPath);

  if (downloadError || !fileData) {
    throw new Error(`Failed to download from Supabase: ${downloadError?.message || 'No data'}`);
  }

  // Convert to buffer
  const fileBuffer = Buffer.from(await fileData.arrayBuffer());

  // Upload to S3
  const result = await uploadMasterBufferToS3(videoId, userId, fileBuffer);

  // Update database
  await supabase
    .from('videos')
    .update({
      s3_master_key: result.s3Key,
    })
    .eq('id', videoId);

  // Optionally delete from Supabase Storage to save space
  // await supabase.storage.from('video-proxies').remove([bucketPath]);

  return result.s3Key;
}

/**
 * Get master file info from database
 * @param videoId Video UUID
 * @returns S3 key and metadata
 */
export async function getMasterInfo(videoId: string): Promise<{
  s3Key: string;
  fileSize: number;
  uploadedAt: string;
} | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from('videos')
    .select('s3_master_key, file_size_bytes, created_at')
    .eq('id', videoId)
    .single();

  if (error || !data) {
    return null;
  }

  return {
    s3Key: data.s3_master_key,
    fileSize: data.file_size_bytes,
    uploadedAt: data.created_at,
  };
}
