#!/usr/bin/env node
/**
 * Requeue a video for processing
 */

import { createClient } from '@supabase/supabase-js';
import { Queue } from 'bullmq';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

const videoId = process.argv[2];

if (!videoId) {
  console.error('Usage: node requeue-video.mjs <video-id>');
  process.exit(1);
}

async function requeueVideo() {
  console.log(`📤 Requeueing video ${videoId}...\n`);

  // Get video details
  const { data: video, error } = await supabase
    .from('videos')
    .select('*')
    .eq('id', videoId)
    .single();

  if (error || !video) {
    console.error('❌ Video not found:', error?.message);
    process.exit(1);
  }

  console.log(`Video: ${video.title || videoId}`);
  console.log(`Status: ${video.status}`);
  console.log(`S3 Key: ${video.s3_master_key}\n`);

  // Create job
  const queue = new Queue('video-processing', {
    connection: { host: 'localhost', port: 6379 },
  });

  const job = await queue.add(videoId, {
    videoId: video.id,
    userId: video.user_id,
    s3MasterKey: video.s3_master_key,
  });

  console.log(`✅ Job created: ${job.id}`);
  console.log(`📊 Queue: video-processing`);

  await queue.close();
  await supabase.removeAllChannels();
}

requeueVideo();
