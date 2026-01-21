#!/usr/bin/env node
/**
 * Retry all failed jobs in the video processing queue
 */

import { Queue } from 'bullmq';

const QUEUE_NAME = 'video-processing';

async function retryFailedJobs() {
  const queue = new Queue(QUEUE_NAME, {
    connection: {
      host: 'localhost',
      port: 6379,
    },
  });

  try {
    console.log('🔍 Checking for failed jobs...\n');

    const failed = await queue.getFailed();
    console.log(`Found ${failed.length} failed jobs`);

    if (failed.length === 0) {
      console.log('✅ No failed jobs to retry');
      await queue.close();
      return;
    }

    console.log('\nRetrying failed jobs:\n');
    for (const job of failed) {
      console.log(`  - Job ${job.id}: ${job.data.videoId}`);
      await job.retry();
    }

    console.log(`\n✅ Retried ${failed.length} jobs`);
    await queue.close();
  } catch (error) {
    console.error('❌ Error:', error);
    await queue.close();
    process.exit(1);
  }
}

retryFailedJobs();
