#!/usr/bin/env node
/**
 * Clean up a failed video to allow reprocessing
 */

import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

const videoId = process.argv[2];

if (!videoId) {
  console.error('Usage: node clean-failed-video.mjs <video-id>');
  process.exit(1);
}

async function cleanVideo() {
  console.log(`🧹 Cleaning video ${videoId}...\n`);

  // Delete transcript
  const { error: transcriptError } = await supabase
    .from('transcripts')
    .delete()
    .eq('video_id', videoId);

  if (transcriptError) {
    console.error('Error deleting transcript:', transcriptError.message);
  } else {
    console.log('✅ Deleted transcript');
  }

  // Delete narrative blocks
  const { error: blocksError } = await supabase
    .from('narrative_blocks')
    .delete()
    .eq('video_id', videoId);

  if (blocksError) {
    console.error('Error deleting blocks:', blocksError.message);
  } else {
    console.log('✅ Deleted narrative blocks');
  }

  // Delete atoms
  const { error: atomsError } = await supabase
    .from('atoms')
    .delete()
    .eq('video_id', videoId);

  if (atomsError) {
    console.error('Error deleting atoms:', atomsError.message);
  } else {
    console.log('✅ Deleted atoms');
  }

  // Reset video status
  const { error: updateError } = await supabase
    .from('videos')
    .update({
      status: 'UPLOADED',
      status_message: 'Ready for processing',
      transcript_json: null,
    })
    .eq('id', videoId);

  if (updateError) {
    console.error('Error updating video:', updateError.message);
  } else {
    console.log('✅ Reset video status');
  }

  console.log('\n✅ Video cleaned and ready for reprocessing');
  await supabase.removeAllChannels();
}

cleanVideo();
