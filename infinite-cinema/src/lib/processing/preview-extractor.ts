import { createWriteStream } from 'fs';
import { join } from 'path';
import { promises as fs } from 'fs';
import { spawn } from 'child_process';
import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';

const s3Client = new S3Client({
  region: process.env.AWS_REGION || 'us-east-1',
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
  },
});

const TEMP_DIR = join(process.cwd(), 'tmp', 'previews');
const BUCKET_NAME = process.env.AWS_S3_BUCKET || '';
const BUFFER_BEFORE = 5; // seconds before clip start
const BUFFER_AFTER = 10; // seconds after clip end

export interface PreviewOptions {
  atomId: string;
  s3MasterKey: string;
  startTime: number;
  endTime: number;
  trimStart?: number;
  trimEnd?: number;
}

/**
 * Get preview file path for a clip
 * Used for cache checking
 */
export function getPreviewPath(atomId: string): string {
  return join(TEMP_DIR, `${atomId}.mp4`);
}

/**
 * Check if preview already exists in cache
 */
export async function previewExists(atomId: string): Promise<boolean> {
  try {
    const previewPath = getPreviewPath(atomId);
    await fs.access(previewPath);
    return true;
  } catch {
    return false;
  }
}

/**
 * Download video segment from S3 to local file
 */
async function downloadFromS3(s3Key: string, localPath: string): Promise<void> {
  const command = new GetObjectCommand({
    Bucket: BUCKET_NAME,
    Key: s3Key,
  });

  const response = await s3Client.send(command);
  const writeStream = createWriteStream(localPath);

  if (!response.Body) {
    throw new Error('No body in S3 response');
  }

  const body = response.Body as NodeJS.ReadableStream;

  return new Promise((resolve, reject) => {
    body.pipe(writeStream);
    body.on('error', reject);
    writeStream.on('finish', resolve);
    writeStream.on('error', reject);
  });
}

/**
 * Extract buffered clip segment using FFmpeg
 */
async function extractBufferedSegment(
  inputPath: string,
  outputPath: string,
  startTime: number,
  endTime: number
): Promise<void> {
  // Calculate buffer range
  const bufferStart = Math.max(0, startTime - BUFFER_BEFORE);
  const bufferEnd = endTime + BUFFER_AFTER;
  const duration = bufferEnd - bufferStart;

  return new Promise((resolve, reject) => {
    const args = [
      '-ss', bufferStart.toString(),
      '-i', inputPath,
      '-t', duration.toString(),
      '-c:v', 'libx264',
      '-preset', 'veryfast', // Fast encoding for previews
      '-crf', '28', // Lower quality for faster processing
      '-c:a', 'aac',
      '-b:a', '128k',
      '-movflags', '+faststart', // Enable streaming
      '-y',
      outputPath,
    ];

    console.log('[Preview Extract] FFmpeg args:', args.join(' '));

    const ffmpeg = spawn('ffmpeg', args);

    let stderr = '';
    ffmpeg.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    ffmpeg.on('close', (code) => {
      if (code !== 0) {
        console.error('[Preview Extract] Error:', stderr);
        reject(new Error(`FFmpeg failed with code ${code}`));
      } else {
        console.log('[Preview Extract] Success');
        resolve();
      }
    });

    ffmpeg.on('error', (err) => {
      console.error('[Preview Extract] Spawn error:', err);
      reject(err);
    });
  });
}

/**
 * Generate preview clip with buffer
 * Downloads from S3, extracts buffered segment, caches locally
 */
export async function generatePreview(options: PreviewOptions): Promise<string> {
  const { atomId, s3MasterKey, startTime, endTime } = options;

  // Ensure temp directory exists
  await fs.mkdir(TEMP_DIR, { recursive: true });

  const previewPath = getPreviewPath(atomId);

  // Check if preview already cached
  if (await previewExists(atomId)) {
    console.log('[Preview] Using cached preview:', atomId);
    return previewPath;
  }

  console.log('[Preview] Generating new preview:', atomId);

  // Download master from S3
  const masterPath = join(TEMP_DIR, `${atomId}_master.mp4`);
  await downloadFromS3(s3MasterKey, masterPath);

  try {
    // Extract buffered segment
    await extractBufferedSegment(masterPath, previewPath, startTime, endTime);

    // Cleanup master file
    await fs.unlink(masterPath);

    return previewPath;
  } catch (error) {
    // Cleanup on error
    try {
      await fs.unlink(masterPath);
    } catch {
      // Ignore cleanup errors
    }
    throw error;
  }
}

/**
 * Clean up old preview files (older than 1 hour)
 */
export async function cleanupOldPreviews(): Promise<number> {
  try {
    const files = await fs.readdir(TEMP_DIR);
    const now = Date.now();
    const oneHour = 60 * 60 * 1000;
    let deletedCount = 0;

    for (const file of files) {
      const filePath = join(TEMP_DIR, file);
      const stats = await fs.stat(filePath);

      if (now - stats.mtimeMs > oneHour) {
        await fs.unlink(filePath);
        deletedCount++;
      }
    }

    console.log('[Preview Cleanup] Deleted', deletedCount, 'old preview files');
    return deletedCount;
  } catch (error) {
    console.error('[Preview Cleanup] Error:', error);
    return 0;
  }
}
