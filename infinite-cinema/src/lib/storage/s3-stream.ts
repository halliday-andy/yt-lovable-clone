import { GetObjectCommand } from '@aws-sdk/client-s3';
import { s3Client } from './s3-client';
import { createWriteStream } from 'fs';
import { pipeline } from 'stream/promises';
import { Readable } from 'stream';

/**
 * Stream download from S3 to local file
 * Avoids loading entire file into memory
 *
 * @param s3Key S3 object key
 * @param localPath Local file path to write to
 * @param onProgress Optional progress callback
 */
export async function streamDownloadFromS3(
  s3Key: string,
  localPath: string,
  onProgress?: (bytesDownloaded: number, totalBytes: number) => void
): Promise<void> {
  const bucketName = process.env.AWS_S3_BUCKET;

  if (!bucketName) {
    throw new Error('AWS_S3_BUCKET environment variable not set');
  }

  if (!s3Key) {
    throw new Error('S3 key cannot be empty');
  }

  if (!localPath) {
    throw new Error('Local path cannot be empty');
  }

  console.log(`[S3 Download] Starting download: ${s3Key} -> ${localPath}`);

  // Get object from S3
  const command = new GetObjectCommand({
    Bucket: bucketName,
    Key: s3Key,
  });

  try {
    const response = await s3Client.send(command);

    if (!response.Body) {
      throw new Error('No response body from S3');
    }

    if (!response.ContentLength || response.ContentLength === 0) {
      throw new Error(`S3 object ${s3Key} appears to be empty (ContentLength: ${response.ContentLength})`);
    }
  } catch (error) {
    if (error instanceof Error) {
      if (error.name === 'NoSuchKey') {
        throw new Error(`S3 object not found: ${s3Key}`);
      }
      if (error.name === 'AccessDenied') {
        throw new Error(`Access denied to S3 object: ${s3Key}`);
      }
    }
    throw error;
  }

  const response = await s3Client.send(command);

  if (!response.Body) {
    throw new Error('No response body from S3');
  }

  // Get total size
  const totalBytes = response.ContentLength || 0;
  let downloadedBytes = 0;

  // Convert body to Node.js stream
  const s3Stream = response.Body as Readable;

  // Create write stream
  const fileStream = createWriteStream(localPath);

  // Track progress
  if (onProgress) {
    s3Stream.on('data', (chunk: Buffer) => {
      downloadedBytes += chunk.length;
      onProgress(downloadedBytes, totalBytes);
    });
  }

  // Stream from S3 to local file
  await pipeline(s3Stream, fileStream);

  console.log(`✓ Downloaded ${s3Key} to ${localPath} (${(totalBytes / 1024 / 1024).toFixed(2)} MB)`);
}

/**
 * Get S3 object metadata without downloading
 * Useful for getting video duration, size, etc.
 */
export async function getS3ObjectMetadata(s3Key: string): Promise<{
  contentLength: number;
  contentType: string | undefined;
  lastModified: Date | undefined;
  metadata: Record<string, string> | undefined;
}> {
  const bucketName = process.env.AWS_S3_BUCKET;

  if (!bucketName) {
    throw new Error('AWS_S3_BUCKET environment variable not set');
  }

  const command = new GetObjectCommand({
    Bucket: bucketName,
    Key: s3Key,
  });

  const response = await s3Client.send(command);

  return {
    contentLength: response.ContentLength || 0,
    contentType: response.ContentType,
    lastModified: response.LastModified,
    metadata: response.Metadata,
  };
}
