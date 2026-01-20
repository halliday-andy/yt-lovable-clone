import { Queue, Worker, Job } from 'bullmq';

// Job data interface
export interface VideoProcessingJobData {
  videoId: string;
  userId: string;
  s3MasterKey: string;
}

// Queue configuration
const QUEUE_NAME = 'video-processing';
const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';

// Create queue instance
export const videoProcessingQueue = new Queue<VideoProcessingJobData>(QUEUE_NAME, {
  connection: {
    host: 'localhost',
    port: 6379,
  },
  defaultJobOptions: {
    attempts: 3, // Retry failed jobs up to 3 times
    backoff: {
      type: 'exponential',
      delay: 5000, // Start with 5 seconds, then 10s, 20s
    },
    removeOnComplete: {
      age: 86400, // Keep completed jobs for 24 hours
      count: 1000, // Keep last 1000 completed jobs
    },
    removeOnFail: {
      age: 604800, // Keep failed jobs for 7 days
    },
  },
});

/**
 * Add a video to the processing queue
 * @param data Job data
 * @returns Job instance
 */
export async function enqueueVideoProcessing(
  data: VideoProcessingJobData
): Promise<Job<VideoProcessingJobData, any, string>> {
  const job = await videoProcessingQueue.add('process-video', data, {
    jobId: data.videoId, // Use video ID as job ID to prevent duplicates
  });

  console.log(`📥 Enqueued video processing job: ${job.id}`);
  return job as Job<VideoProcessingJobData, any, string>;
}

/**
 * Get job status
 * @param videoId Video ID
 * @returns Job state
 */
export async function getJobStatus(videoId: string): Promise<{
  state: string;
  progress: number;
  failedReason?: string;
}> {
  const job = await videoProcessingQueue.getJob(videoId);

  if (!job) {
    return { state: 'not_found', progress: 0 };
  }

  const state = await job.getState();
  const progress = job.progress as number || 0;
  const failedReason = job.failedReason;

  return { state, progress, failedReason };
}

/**
 * Cancel a processing job
 * @param videoId Video ID
 */
export async function cancelProcessingJob(videoId: string): Promise<void> {
  const job = await videoProcessingQueue.getJob(videoId);
  if (job) {
    await job.remove();
    console.log(`🚫 Cancelled processing job: ${videoId}`);
  }
}

// Export queue for worker creation
export { QUEUE_NAME };
