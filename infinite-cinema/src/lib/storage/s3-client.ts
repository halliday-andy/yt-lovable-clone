import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
  PutObjectCommandInput,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

// Initialize S3 client with credentials from environment
const s3Client = new S3Client({
  region: process.env.AWS_REGION || 'us-east-1',
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
  },
});

export const S3_BUCKET = process.env.AWS_S3_BUCKET || 'infinite-cinema-masters';

export interface UploadOptions {
  key: string;
  body: Buffer | Uint8Array | ReadableStream;
  contentType?: string;
  metadata?: Record<string, string>;
  storageClass?: 'STANDARD' | 'GLACIER_IR' | 'GLACIER' | 'DEEP_ARCHIVE';
}

export interface DownloadOptions {
  key: string;
}

/**
 * Upload file to S3
 * @param options Upload configuration
 * @returns S3 object key
 */
export async function uploadToS3(options: UploadOptions): Promise<string> {
  const { key, body, contentType = 'application/octet-stream', metadata = {}, storageClass = 'GLACIER_IR' } = options;

  const params: PutObjectCommandInput = {
    Bucket: S3_BUCKET,
    Key: key,
    Body: body,
    ContentType: contentType,
    Metadata: metadata,
    StorageClass: storageClass, // Glacier Instant Retrieval for cost-effective storage with instant access
  };

  const command = new PutObjectCommand(params);
  await s3Client.send(command);

  return key;
}

/**
 * Get presigned URL for downloading from S3
 * @param key S3 object key
 * @param expiresIn URL expiration time in seconds (default: 1 hour)
 * @returns Presigned URL
 */
export async function getPresignedDownloadUrl(key: string, expiresIn: number = 3600): Promise<string> {
  const command = new GetObjectCommand({
    Bucket: S3_BUCKET,
    Key: key,
  });

  return await getSignedUrl(s3Client, command, { expiresIn });
}

/**
 * Get presigned URL for uploading to S3
 * Useful for large file uploads directly from client
 * @param key S3 object key
 * @param contentType MIME type
 * @param expiresIn URL expiration time in seconds (default: 1 hour)
 * @returns Presigned URL for PUT request
 */
export async function getPresignedUploadUrl(
  key: string,
  contentType: string = 'video/mp4',
  expiresIn: number = 3600
): Promise<string> {
  const command = new PutObjectCommand({
    Bucket: S3_BUCKET,
    Key: key,
    ContentType: contentType,
  });

  return await getSignedUrl(s3Client, command, { expiresIn });
}

/**
 * Download file from S3
 * @param key S3 object key
 * @returns File content as Buffer
 */
export async function downloadFromS3(key: string): Promise<Buffer> {
  const command = new GetObjectCommand({
    Bucket: S3_BUCKET,
    Key: key,
  });

  const response = await s3Client.send(command);

  if (!response.Body) {
    throw new Error(`No content found for key: ${key}`);
  }

  // Convert stream to buffer
  const chunks: Uint8Array[] = [];
  for await (const chunk of response.Body as AsyncIterable<Uint8Array>) {
    chunks.push(chunk);
  }

  return Buffer.concat(chunks);
}

/**
 * Delete file from S3
 * @param key S3 object key
 */
export async function deleteFromS3(key: string): Promise<void> {
  const command = new DeleteObjectCommand({
    Bucket: S3_BUCKET,
    Key: key,
  });

  await s3Client.send(command);
}

/**
 * Check if file exists in S3
 * @param key S3 object key
 * @returns true if file exists
 */
export async function fileExistsInS3(key: string): Promise<boolean> {
  try {
    const command = new HeadObjectCommand({
      Bucket: S3_BUCKET,
      Key: key,
    });

    await s3Client.send(command);
    return true;
  } catch (error) {
    return false;
  }
}

/**
 * Get file metadata from S3
 * @param key S3 object key
 * @returns File metadata
 */
export async function getS3FileMetadata(key: string): Promise<{
  size: number;
  lastModified: Date | undefined;
  contentType: string | undefined;
  storageClass: string | undefined;
  metadata: Record<string, string> | undefined;
}> {
  const command = new HeadObjectCommand({
    Bucket: S3_BUCKET,
    Key: key,
  });

  const response = await s3Client.send(command);

  return {
    size: response.ContentLength || 0,
    lastModified: response.LastModified,
    contentType: response.ContentType,
    storageClass: response.StorageClass,
    metadata: response.Metadata,
  };
}

export { s3Client };
