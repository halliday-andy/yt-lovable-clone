import { createClient } from '@/lib/supabase/server';
import { generateProxy, getVideoMetadata, createTempDir, cleanupTempDir, checkFFmpegAvailable } from './ffmpeg';
import { downloadMasterFromS3 } from '@/lib/storage/master-storage';
import { promises as fs } from 'fs';
import path from 'path';

export interface ProxyGenerationResult {
  proxyPath: string;
  duration: number;
  width: number;
  height: number;
  codec: string;
  fileSize: number;
}

/**
 * Generate a 480p proxy video and upload to Supabase Storage
 * @param videoId Video ID from database
 * @param userId User ID
 * @param masterFilePath Path to downloaded master file
 * @returns Proxy file path in Supabase Storage
 */
export async function generateAndUploadProxy(
  videoId: string,
  userId: string,
  masterFilePath: string
): Promise<ProxyGenerationResult> {
  const supabase = await createClient();

  // Check FFmpeg availability
  const ffmpegAvailable = await checkFFmpegAvailable();
  if (!ffmpegAvailable) {
    throw new Error(
      'FFmpeg is not installed or not available in PATH. ' +
      'Please install FFmpeg to enable video processing. ' +
      'Visit https://ffmpeg.org/download.html for installation instructions.'
    );
  }

  // Update status
  await supabase
    .from('videos')
    .update({
      status: 'PROXY_GENERATING',
      status_message: 'Generating 480p proxy video...',
      processing_started_at: new Date().toISOString(),
    })
    .eq('id', videoId);

  let tempDir: string | null = null;

  try {
    // Get video metadata first
    const metadata = await getVideoMetadata(masterFilePath);

    // Create temp directory
    tempDir = await createTempDir(`proxy-${videoId}`);
    const proxyFilePath = path.join(tempDir, 'proxy.mp4');

    // Generate proxy
    await generateProxy(masterFilePath, proxyFilePath, {
      onProgress: (progress) => {
        console.log(`[Proxy ${videoId}] Progress: ${progress.time} at ${progress.fps} fps`);
      },
      onError: (error) => {
        console.error(`[Proxy ${videoId}] FFmpeg error:`, error);
      },
    });

    // Upload proxy to Supabase Storage
    const proxyBuffer = await fs.readFile(proxyFilePath);
    const storagePath = `${userId}/${videoId}/proxy.mp4`;

    const { error: uploadError } = await supabase.storage
      .from('video-proxies')
      .upload(storagePath, proxyBuffer, {
        contentType: 'video/mp4',
        upsert: true,
      });

    if (uploadError) {
      throw new Error(`Failed to upload proxy: ${uploadError.message}`);
    }

    // Get public URL for the proxy
    const { data: urlData } = supabase.storage
      .from('video-proxies')
      .getPublicUrl(storagePath);

    // Update video record with proxy path and metadata
    await supabase
      .from('videos')
      .update({
        supabase_proxy_path: urlData.publicUrl,
        duration_seconds: metadata.duration,
        resolution_width: metadata.width,
        resolution_height: metadata.height,
        codec: metadata.codec,
        file_size_bytes: metadata.fileSize,
        status: 'PROXY_READY',
        status_message: 'Proxy generated successfully',
      })
      .eq('id', videoId);

    // Cleanup temp directory
    if (tempDir) {
      await cleanupTempDir(tempDir);
    }

    return {
      proxyPath: urlData.publicUrl,
      duration: metadata.duration,
      width: metadata.width,
      height: metadata.height,
      codec: metadata.codec,
      fileSize: metadata.fileSize,
    };
  } catch (error) {
    // Cleanup on error
    if (tempDir) {
      await cleanupTempDir(tempDir);
    }

    // Update status to error
    await supabase
      .from('videos')
      .update({
        status: 'ERROR',
        status_message: `Proxy generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      })
      .eq('id', videoId);

    throw error;
  }
}

/**
 * Generate proxy from Supabase Storage master file
 * Downloads master, generates proxy, uploads proxy
 * @param videoId Video ID
 * @param userId User ID
 * @param masterStoragePath Storage path to master file
 */
export async function generateProxyFromStorage(
  videoId: string,
  userId: string,
  masterStoragePath: string
): Promise<ProxyGenerationResult> {
  const supabase = await createClient();
  let tempDir: string | null = null;

  try {
    // Create temp directory
    tempDir = await createTempDir(`master-download-${videoId}`);
    const masterFilePath = path.join(tempDir, 'master.mp4');

    // Download master from Supabase Storage
    // Extract the path after the bucket name
    const pathParts = masterStoragePath.split('/');
    const bucketPath = pathParts.slice(pathParts.indexOf(userId)).join('/');

    const { data: masterData, error: downloadError } = await supabase.storage
      .from('video-proxies')
      .download(bucketPath);

    if (downloadError || !masterData) {
      throw new Error(`Failed to download master: ${downloadError?.message || 'No data returned'}`);
    }

    // Write to temp file
    const masterBuffer = Buffer.from(await masterData.arrayBuffer());
    await fs.writeFile(masterFilePath, masterBuffer);

    // Generate proxy
    const result = await generateAndUploadProxy(videoId, userId, masterFilePath);

    // Cleanup
    if (tempDir) {
      await cleanupTempDir(tempDir);
    }

    return result;
  } catch (error) {
    if (tempDir) {
      await cleanupTempDir(tempDir);
    }
    throw error;
  }
}

/**
 * Generate proxy from S3 master file
 * Downloads master from S3, generates proxy, uploads proxy to Supabase
 * @param videoId Video ID
 * @param userId User ID
 * @param s3MasterKey S3 key for master file
 */
export async function generateProxyFromS3(
  videoId: string,
  userId: string,
  s3MasterKey: string
): Promise<ProxyGenerationResult> {
  let tempDir: string | null = null;

  try {
    // Create temp directory
    tempDir = await createTempDir(`s3-master-download-${videoId}`);
    const masterFilePath = path.join(tempDir, 'master.mp4');

    // Download master from S3
    const masterBuffer = await downloadMasterFromS3(s3MasterKey);
    await fs.writeFile(masterFilePath, masterBuffer);

    // Generate proxy and upload to Supabase
    const result = await generateAndUploadProxy(videoId, userId, masterFilePath);

    // Cleanup
    if (tempDir) {
      await cleanupTempDir(tempDir);
    }

    return result;
  } catch (error) {
    if (tempDir) {
      await cleanupTempDir(tempDir);
    }
    throw error;
  }
}
