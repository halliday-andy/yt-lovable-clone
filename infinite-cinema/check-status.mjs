import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

const { data: videos, error: videoError } = await supabase
  .from('videos')
  .select('id, title, status, error_message, duration_seconds, created_at')
  .in('id', ['3e504239-b13a-4181-810e-c367cded32bb', 'cbb1107e-0d7f-4936-8d94-f4b9c536e6d0'])
  .order('created_at', { ascending: false });

console.log('=== VIDEO STATUS ===');
console.log(JSON.stringify(videos, null, 2));
if (videoError) console.error('Video error:', videoError);

const { data: transcripts, error: transcriptError } = await supabase
  .from('transcripts')
  .select('video_id, word_count, full_transcript')
  .in('video_id', ['3e504239-b13a-4181-810e-c367cded32bb', 'cbb1107e-0d7f-4936-8d94-f4b9c536e6d0']);

console.log('\n=== TRANSCRIPT STATUS ===');
if (transcripts && transcripts.length > 0) {
  transcripts.forEach(t => {
    console.log(`Video ID: ${t.video_id}`);
    console.log(`Word Count: ${t.word_count}`);
    console.log(`Has Transcript: ${!!t.full_transcript}`);
  });
} else {
  console.log('No transcripts found');
}
if (transcriptError) console.error('Transcript error:', transcriptError);
