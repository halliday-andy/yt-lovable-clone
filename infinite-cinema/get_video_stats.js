// Get statistics for the 37-minute video
// Run with: node get_video_stats.js

require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing Supabase credentials');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function getVideoStats() {
  try {
    // Get the 37-minute video
    const { data: videos, error: videoError } = await supabase
      .from('videos')
      .select('id, title, duration_seconds, youtube_url, status, processing_completed_at')
      .gt('duration_seconds', 2000)
      .order('created_at', { ascending: false })
      .limit(1);

    if (videoError) throw videoError;
    if (!videos || videos.length === 0) {
      console.log('No long videos found');
      return;
    }

    const video = videos[0];
    console.log('\n========== VIDEO DETAILS ==========');
    console.log(`Title: ${video.title}`);
    console.log(`Duration: ${Math.floor(video.duration_seconds / 60)} minutes ${Math.floor(video.duration_seconds % 60)} seconds`);
    console.log(`Status: ${video.status}`);
    console.log(`YouTube: ${video.youtube_url}`);
    console.log(`Completed: ${video.processing_completed_at}`);

    // Get atom count
    const { count: atomCount, error: atomError } = await supabase
      .from('atoms')
      .select('*', { count: 'exact', head: true })
      .eq('video_id', video.id);

    if (atomError) throw atomError;

    // Get atoms with details
    const { data: atoms, error: atomsError } = await supabase
      .from('atoms')
      .select('id, action, emotion, start_time_seconds, end_time_seconds, block_id, confidence')
      .eq('video_id', video.id)
      .order('start_time_seconds');

    if (atomsError) throw atomsError;

    // Calculate statistics
    const durations = atoms.map(a => a.end_time_seconds - a.start_time_seconds);
    const avgDuration = durations.reduce((sum, d) => sum + d, 0) / durations.length;
    const minDuration = Math.min(...durations);
    const maxDuration = Math.max(...durations);

    // Emotion breakdown
    const emotions = {};
    atoms.forEach(a => {
      emotions[a.emotion || 'unknown'] = (emotions[a.emotion || 'unknown'] || 0) + 1;
    });

    // Unique blocks
    const uniqueBlocks = new Set(atoms.map(a => a.block_id)).size;

    console.log('\n========== ATOM STATISTICS ==========');
    console.log(`Total Atoms: ${atomCount}`);
    console.log(`Atoms per Minute: ${(atomCount / (video.duration_seconds / 60)).toFixed(2)}`);
    console.log(`Average Atom Duration: ${avgDuration.toFixed(2)} seconds`);
    console.log(`Shortest Atom: ${minDuration.toFixed(2)} seconds`);
    console.log(`Longest Atom: ${maxDuration.toFixed(2)} seconds`);
    console.log(`First Atom: ${atoms[0]?.start_time_seconds.toFixed(2)}s`);
    console.log(`Last Atom: ${atoms[atoms.length - 1]?.end_time_seconds.toFixed(2)}s`);
    console.log(`Coverage: ${((atoms[atoms.length - 1]?.end_time_seconds / video.duration_seconds) * 100).toFixed(1)}%`);

    console.log('\n========== EMOTION BREAKDOWN ==========');
    Object.entries(emotions)
      .sort((a, b) => b[1] - a[1])
      .forEach(([emotion, count]) => {
        const percentage = ((count / atomCount) * 100).toFixed(1);
        console.log(`${emotion}: ${count} (${percentage}%)`);
      });

    // Get narrative blocks
    const { data: blocks, error: blocksError } = await supabase
      .from('narrative_blocks')
      .select('id, semantic_label, start_time_seconds, end_time_seconds')
      .eq('video_id', video.id)
      .order('start_time_seconds');

    if (blocksError) throw blocksError;

    console.log('\n========== NARRATIVE BLOCKS ==========');
    console.log(`Total Blocks: ${blocks.length}`);
    console.log(`Unique Blocks (from atoms): ${uniqueBlocks}`);

    const sceneTypes = {};
    blocks.forEach(b => {
      sceneTypes[b.semantic_label] = (sceneTypes[b.semantic_label] || 0) + 1;
    });

    console.log('\nSemantic Label Breakdown:');
    Object.entries(sceneTypes)
      .sort((a, b) => b[1] - a[1])
      .forEach(([type, count]) => {
        console.log(`  ${type}: ${count}`);
      });

    const blockDurations = blocks.map(b => b.end_time_seconds - b.start_time_seconds);
    const avgBlockDuration = blockDurations.reduce((sum, d) => sum + d, 0) / blockDurations.length;
    console.log(`\nAverage Block Duration: ${avgBlockDuration.toFixed(2)} seconds (${(avgBlockDuration / 60).toFixed(2)} minutes)`);

    console.log('\n========== SAMPLE ATOMS ==========');
    const sampleAtoms = atoms.slice(0, 5);
    sampleAtoms.forEach((atom, idx) => {
      const duration = atom.end_time_seconds - atom.start_time_seconds;
      console.log(`${idx + 1}. [${atom.start_time_seconds.toFixed(1)}s] ${atom.action} (${atom.emotion}, ${duration.toFixed(1)}s)`);
    });

  } catch (error) {
    console.error('Error:', error.message);
  }
}

getVideoStats();
