#!/usr/bin/env node
/**
 * Video Processing Worker
 *
 * Background worker that processes video jobs from the queue
 * Runs independently from the Next.js server
 *
 * Usage:
 *   npm run worker
 *   or
 *   node src/workers/video-processing-worker.js
 */

import { Worker, Job } from 'bullmq';
import { QUEUE_NAME, VideoProcessingJobData } from '../lib/queue/video-processing-queue';
import { createClient } from '../lib/supabase/worker';
import { logger } from '../lib/logger';
import { streamDownloadFromS3, getS3ObjectMetadata } from '../lib/storage/s3-stream';
import {
  calculateSegments,
  processVideoSegment,
  initializeProcessingSegments,
  getSegmentProgress,
} from '../lib/processing/segment-processor';
import { transcribeAndStore } from '../lib/processing/transcription';
import { segmentVideo } from '../lib/processing/segmentation';
import { atomizeVideo } from '../lib/processing/atomization';
import { runSafetyAudit } from '../lib/processing/safety-audit';
import { generateAllEmbeddings } from '../lib/processing/embeddings';
import { createTempDir, cleanupTempDir, getVideoMetadata } from '../lib/processing/ffmpeg';
import path from 'path';

// Worker configuration
const CONCURRENCY = 2; // Process 2 videos concurrently

/**
 * Process a single video job
 */
async function processVideoJob(job: Job<VideoProcessingJobData>): Promise<void> {
  const { videoId, userId, s3MasterKey } = job.data;

  console.log(`\n========================================`);
  console.log(`🚀 Processing video: ${videoId}`);
  console.log(`========================================\n`);

  const supabase = createClient();
  let tempDir: string | null = null;

  try {
    // Step 1: Get S3 metadata
    await job.updateProgress(5);
    const s3Metadata = await getS3ObjectMetadata(s3MasterKey);
    console.log(`📊 Video size: ${(s3Metadata.contentLength / 1024 / 1024).toFixed(2)} MB`);

    // Step 2: Download master to get duration
    await job.updateProgress(10);
    tempDir = await createTempDir(`worker-${videoId}`);
    const masterPath = path.join(tempDir, 'master.mp4');

    console.log(`📥 Downloading master from S3...`);
    await streamDownloadFromS3(s3MasterKey, masterPath, (downloaded, total) => {
      const progress = Math.round((downloaded / total) * 100);
      if (progress % 10 === 0) {
        console.log(`  Download: ${progress}%`);
      }
    });

    // Get video metadata (duration, resolution)
    const videoMetadata = await getVideoMetadata(masterPath);
    console.log(`⏱️  Duration: ${videoMetadata.duration}s (${(videoMetadata.duration / 60).toFixed(1)} minutes)`);

    // Update video record with metadata
    await supabase
      .from('videos')
      .update({
        duration_seconds: videoMetadata.duration,
        resolution_width: videoMetadata.width,
        resolution_height: videoMetadata.height,
        codec: videoMetadata.codec,
      })
      .eq('id', videoId);

    // Step 3: Transcription (using FULL master file)
    await job.updateProgress(20);
    await supabase
      .from('processing_checkpoints')
      .upsert({
        video_id: videoId,
        current_step: 'TRANSCRIPTION',
        progress_percentage: 20,
      });

    console.log(`\n🎙️  Transcribing full video with ElevenLabs Scribe...`);
    const transcriptionResult = await transcribeAndStore(videoId, userId, masterPath, supabase);
    console.log(`✅ Transcription complete: ${transcriptionResult.wordCount} words`);

    // Store audio events (music, applause, laughter, silence)
    if (transcriptionResult.audioEvents && transcriptionResult.audioEvents.length > 0) {
      const { error: audioError } = await supabase
        .from('audio_events')
        .insert(
          transcriptionResult.audioEvents.map(event => ({
            video_id: videoId,
            event_type: event.type,
            start_time: event.start,
            end_time: event.end,
          }))
        );

      if (audioError) {
        console.error('Failed to store audio events:', audioError);
      } else {
        console.log(`✅ Stored ${transcriptionResult.audioEvents.length} audio events`);
      }
    }

    // Step 4: Segmentation (using FULL master file + transcript)
    await job.updateProgress(40);
    await supabase
      .from('processing_checkpoints')
      .update({
        current_step: 'SEGMENTATION',
        progress_percentage: 40,
      })
      .eq('video_id', videoId);

    console.log(`\n📋 Segmenting video into narrative blocks...`);
    const segmentationResult = await segmentVideo(
      videoId,
      transcriptionResult.fullText,
      videoMetadata.duration,
      supabase
    );
    console.log(`✅ Segmentation complete: ${segmentationResult.blocks.length} narrative blocks`);

    // Step 5: Atomization (process each narrative block)
    await job.updateProgress(50);
    await supabase
      .from('processing_checkpoints')
      .update({
        current_step: 'ATOMIZATION',
        progress_percentage: 50,
      })
      .eq('video_id', videoId);

    console.log(`\n🔬 Atomizing ${segmentationResult.blocks.length} narrative blocks...`);
    const atomizationResult = await atomizeVideo(videoId, userId, masterPath, tempDir, supabase);
    console.log(`✅ Atomization complete: ${atomizationResult.totalAtoms} atoms`);

    // Log quality report
    if (!atomizationResult.qualityReport.passed) {
      console.warn(`⚠️  Atomization quality check: ${atomizationResult.qualityReport.issues.length} issues found`);
      atomizationResult.qualityReport.issues.forEach(issue => {
        console.warn(`   [${issue.severity.toUpperCase()}] ${issue.message}`);
      });
    }

    // Step 6: Safety audit
    await job.updateProgress(70);
    await supabase
      .from('processing_checkpoints')
      .update({
        current_step: 'SAFETY_AUDIT',
        progress_percentage: 70,
      })
      .eq('video_id', videoId);

    console.log(`\n🛡️  Running safety audit...`);
    await runSafetyAudit(videoId, supabase);
    console.log(`✅ Safety audit complete`);

    // Step 7: Embeddings
    await job.updateProgress(80);
    await supabase
      .from('processing_checkpoints')
      .update({
        current_step: 'EMBEDDINGS',
        progress_percentage: 80,
      })
      .eq('video_id', videoId);

    console.log(`\n🔮 Generating search embeddings...`);
    await generateAllEmbeddings(videoId, supabase);
    console.log(`✅ Embeddings generated`);

    // Step 8: Generate proxy segments for storage (AFTER atomization)
    await job.updateProgress(90);
    await supabase
      .from('processing_checkpoints')
      .update({
        current_step: 'PROXY_GENERATION',
        progress_percentage: 90,
      })
      .eq('video_id', videoId);

    console.log(`\n📦 Generating 480p proxy segments for storage...`);
    const segments = calculateSegments(videoMetadata.duration);
    for (let i = 0; i < segments.length; i++) {
      const segment = segments[i];
      await processVideoSegment(videoId, userId, s3MasterKey, segment, supabase, masterPath);
    }
    console.log(`✅ Proxy segments generated`);

    // Cleanup master file
    if (tempDir) {
      await cleanupTempDir(tempDir);
      tempDir = null;
    }

    // Final: Mark as complete
    await job.updateProgress(100);
    await supabase
      .from('videos')
      .update({
        status: 'READY',
        status_message: 'Processing complete',
      })
      .eq('id', videoId);

    await supabase
      .from('processing_checkpoints')
      .update({
        current_step: 'COMPLETE',
        progress_percentage: 100,
      })
      .eq('video_id', videoId);

    console.log(`\n========================================`);
    console.log(`✅ Video processing complete: ${videoId}`);
    console.log(`========================================\n`);
  } catch (error) {
    console.error(`\n❌ Processing failed:`, error);
    logger.worker.error(
      `Video processing failed for ${videoId}`,
      error instanceof Error ? error : new Error(String(error)),
      { videoId, userId, s3MasterKey }
    );

    // Update status to ERROR
    await supabase
      .from('videos')
      .update({
        status: 'ERROR',
        status_message: `Processing failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      })
      .eq('id', videoId);

    // Cleanup
    if (tempDir) {
      await cleanupTempDir(tempDir);
    }

    throw error; // Re-throw for BullMQ retry logic
  }
}

// Create worker
const worker = new Worker<VideoProcessingJobData>(
  QUEUE_NAME,
  async (job) => {
    await processVideoJob(job);
  },
  {
    connection: {
      host: 'localhost',
      port: 6379,
    },
    concurrency: CONCURRENCY,
    limiter: {
      max: 10, // Max 10 jobs
      duration: 60000, // per minute
    },
  }
);

// Worker event handlers
worker.on('completed', (job) => {
  console.log(`✅ Job ${job.id} completed successfully`);
});

worker.on('failed', (job, error) => {
  console.error(`❌ Job ${job?.id} failed:`, error.message);
  logger.worker.error(
    `Job ${job?.id} failed`,
    error,
    { jobId: job?.id, jobData: job?.data }
  );
});

worker.on('error', (error) => {
  console.error('Worker error:', error);
});

console.log(`\n🔧 Video Processing Worker Started`);
console.log(`   Queue: ${QUEUE_NAME}`);
console.log(`   Concurrency: ${CONCURRENCY}`);
console.log(`   Waiting for jobs...\n`);

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('\n🛑 Shutting down worker...');
  await worker.close();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('\n🛑 Shutting down worker...');
  await worker.close();
  process.exit(0);
});
