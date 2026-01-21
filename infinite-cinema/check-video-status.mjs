#!/usr/bin/env node
/**
 * Check video processing status in database
 */

import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function checkStatus() {
  console.log('📊 Checking video processing status...\n');

  const { data: videos, error } = await supabase
    .from('videos')
    .select('id, title, status, status_message, created_at')
    .order('created_at', { ascending: false })
    .limit(5);

  if (error) {
    console.error('❌ Error:', error.message);
    return;
  }

  if (!videos || videos.length === 0) {
    console.log('No videos found');
    return;
  }

  for (const video of videos) {
    const statusIcon = video.status === 'READY' ? '✅' :
                       video.status === 'ERROR' ? '❌' :
                       video.status === 'PROCESSING' ? '⏳' : '📝';

    console.log(`${statusIcon} ${video.title || video.id.substring(0, 8)}`);
    console.log(`   Status: ${video.status}`);
    console.log(`   Message: ${video.status_message || 'N/A'}`);
    console.log(`   Created: ${new Date(video.created_at).toLocaleString()}`);
    console.log('');
  }

  await supabase.removeAllChannels();
}

checkStatus();
