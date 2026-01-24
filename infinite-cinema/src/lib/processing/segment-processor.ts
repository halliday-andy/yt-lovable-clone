import type { SupabaseClient } from '@supabase/supabase-js';
import { streamDownloadFromS3 } from '@/lib/storage/s3-stream';
import { generateProxy, getVideoMetadata, createTempDir, cleanupTempDir } from './ffmpeg';
import { promises as fs } from 'fs';
import path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

// FFmpeg paths for Windows/Linux
const isWindows = process.platform === 'win32';
const FFMPEG_PATH = isWindows ? 'C:/ffmpeg/bin/ffmpeg.exe' : 'ffmpeg';

// Segment configuration
const SEGMENT_DURATION = 300; // 5 minutes per segment

export interface VideoSegment {
  segmentNumber: number;
  startTime: number;
  endTime: number;
  duration: number;
}

export interface SegmentProcessingResult {
  segmentNumber: number;
  proxyPath: string;
  duration: number;
  fileSize: number;
}

/**
 * Calculate video segments based on duration
 * @param totalDuration Total video duration in seconds
 * @param segmentDuration Duration of each segment (default 5 minutes)
 * @returns Array of segment definitions
 */
export function calculateSegments(
  totalDuration: number,
  segmentDuration: number = SEGMENT_DURATION
): VideoSegment[] {
  const segments: VideoSegment[] = [];
  const totalSegments = Math.ceil(totalDuration / segmentDuration);

  for (let i = 0; i < totalSegments; i++) {
    const startTime = i * segmentDuration;
    const endTime = Math.min((i + 1) * segmentDuration, totalDuration);
    const duration = endTime - startTime;

    segments.push({
      segmentNumber: i,
      startTime,
      endTime,
      duration,
    });
  }

  return segments;
}

/**
 * Process a single video segment
 * Downloads from S3, generates proxy for specific time range, uploads to Supabase
 *
 * @param videoId Video ID
 * @param userId User ID
 * @param s3MasterKey S3 key for master file
 * @param segment Segment definition
 * @param supabase Supabase client instance
 * @param masterFilePath Path to already-downloaded master file (optional, for efficiency)
 * @returns Processing result
 */
export async function processVideoSegment(
  videoId: string,
  userId: string,
  s3MasterKey: string,
  segment: VideoSegment,
  supabase: SupabaseClient,
  masterFilePath?: string
): Promise<SegmentProcessingResult> {
  let tempDir: string | null = null;
  let shouldCleanupMaster = false;

  try {
    // Create temp directory
    tempDir = await createTempDir(`segment-${videoId}-${segment.segmentNumber}`);

    // Download master if not provided
    if (!masterFilePath) {
      masterFilePath = path.join(tempDir, 'master.mp4');
      await streamDownloadFromS3(s3MasterKey, masterFilePath, (downloaded, total) => {
        const progress = ((downloaded / total) * 100).toFixed(1);
        console.log(`[Segment ${segment.segmentNumber}] Download: ${progress}%`);
      });
      shouldCleanupMaster = true;
    }

    // Generate proxy for this segment
    const segmentProxyPath = path.join(tempDir, `segment-${segment.segmentNumber}.mp4`);

    await generateSegmentProxy(
      masterFilePath,
      segmentProxyPath,
      segment.startTime,
      segment.duration
    );

    // Upload segment to Supabase Storage
    const segmentBuffer = await fs.readFile(segmentProxyPath);
    const storagePath = `${userId}/${videoId}/segments/segment-${segment.segmentNumber}.mp4`;

    const { error: uploadError } = await supabase.storage
      .from('video-proxies')
      .upload(storagePath, segmentBuffer, {
        contentType: 'video/mp4',
        upsert: true,
      });

    if (uploadError) {
      throw new Error(`Failed to upload segment: ${uploadError.message}`);
    }

    // Update segment status in database
    await supabase
      .from('processing_segments')
      .update({
        status: 'COMPLETED',
        proxy_path: storagePath,
        completed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('video_id', videoId)
      .eq('segment_number', segment.segmentNumber);

    // Get file size
    const stats = await fs.stat(segmentProxyPath);

    // Cleanup
    if (tempDir) {
      await cleanupTempDir(tempDir);
    }

    console.log(`✓ Processed segment ${segment.segmentNumber} (${segment.duration}s)`);

    return {
      segmentNumber: segment.segmentNumber,
      proxyPath: storagePath,
      duration: segment.duration,
      fileSize: stats.size,
    };
  } catch (error) {
    // Update segment status to FAILED
    await supabase
      .from('processing_segments')
      .update({
        status: 'FAILED',
        error_message: error instanceof Error ? error.message : 'Unknown error',
        retry_count: supabase.from('processing_segments')
          .select('retry_count')
          .eq('video_id', videoId)
          .eq('segment_number', segment.segmentNumber)
          .single()
          .then(({ data }) => (data?.retry_count || 0) + 1),
        updated_at: new Date().toISOString(),
      })
      .eq('video_id', videoId)
      .eq('segment_number', segment.segmentNumber);

    // Cleanup on error
    if (tempDir) {
      await cleanupTempDir(tempDir);
    }

    throw error;
  }
}

/**
 * Generate 480p proxy for a specific segment of the video
 * Uses FFmpeg to extract and transcode only the specified time range
 *
 * @param inputPath Path to master video file
 * @param outputPath Path for output proxy file
 * @param startTime Start time in seconds
 * @param duration Duration in seconds
 */
async function generateSegmentProxy(
  inputPath: string,
  outputPath: string,
  startTime: number,
  duration: number
): Promise<void> {
  // FFmpeg command to extract segment and create 480p proxy
  const command = `${FFMPEG_PATH} -ss ${startTime} -t ${duration} -i "${inputPath}" \
    -vf "scale=-2:480" \
    -c:v libx264 -crf 23 -preset fast \
    -c:a aac -b:a 128k \
    -movflags +faststart \
    "${outputPath}"`;

  await execAsync(command);
}

/**
 * Initialize processing segments in database
 * Creates segment records for tracking
 *
 * @param videoId Video ID
 * @param segments Array of segment definitions
 */
export async function initializeProcessingSegments(
  videoId: string,
  segments: VideoSegment[],
  supabase: SupabaseClient
): Promise<void> {

  const segmentRecords = segments.map((segment) => ({
    video_id: videoId,
    segment_number: segment.segmentNumber,
    start_time: segment.startTime,
    end_time: segment.endTime,
    duration: segment.duration,
    status: 'PENDING',
  }));

  const { error } = await supabase
    .from('processing_segments')
    .insert(segmentRecords);

  if (error) {
    throw new Error(`Failed to initialize segments: ${error.message}`);
  }

  console.log(`✓ Initialized ${segments.length} segments for video ${videoId}`);
}

/**
 * Get processing progress for a video
 * @param videoId Video ID
 * @param supabase Supabase client
 * @returns Progress information
 */
export async function getSegmentProgress(videoId: string, supabase: SupabaseClient): Promise<{
  totalSegments: number;
  completedSegments: number;
  failedSegments: number;
  progressPercentage: number;
}> {
  const { data: segments } = await supabase
    .from('processing_segments')
    .select('status')
    .eq('video_id', videoId);

  if (!segments || segments.length === 0) {
    return {
      totalSegments: 0,
      completedSegments: 0,
      failedSegments: 0,
      progressPercentage: 0,
    };
  }

  const totalSegments = segments.length;
  const completedSegments = segments.filter((s: any) => s.status === 'COMPLETED').length;
  const failedSegments = segments.filter((s: any) => s.status === 'FAILED').length;
  const progressPercentage = Math.round((completedSegments / totalSegments) * 100);

  return {
    totalSegments,
    completedSegments,
    failedSegments,
    progressPercentage,
  };
}
