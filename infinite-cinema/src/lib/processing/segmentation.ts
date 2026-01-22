import type { SupabaseClient } from '@supabase/supabase-js';
import { analyzeWithLowThinking } from '@/lib/ai/gemini';

export interface NarrativeBlock {
  start_time: number;
  end_time: number;
  title: string;
  description: string;
  semantic_label: string;
  themes: string[];
  mood: string;
}

export interface SegmentationResult {
  blocks: NarrativeBlock[];
}

/**
 * Prompt template for narrative segmentation
 * Uses LOW thinking level for fast processing
 */
function getSegmentationPrompt(transcriptText: string, durationSeconds: number): string {
  return `SYSTEM: You are a Video Content Architect.

TASK: Segment the following transcript into "Narrative Blocks".

DEFINITION: A Narrative Block is a distinct topic, interaction, or scene.
- Minimum duration: 30 seconds
- Maximum duration: 5 minutes
- Each block should have a clear beginning, middle, and purpose

INPUT TRANSCRIPT:
${transcriptText}

VIDEO DURATION: ${durationSeconds} seconds

OUTPUT SCHEMA (JSON):
{
  "blocks": [
    {
      "start_time": 0.0,
      "end_time": 120.5,
      "title": "Introduction and Challenge Setup",
      "description": "Kara introduces the spicy noodle challenge in Seoul.",
      "semantic_label": "Introduction",
      "themes": ["food", "challenge", "Seoul"],
      "mood": "excited"
    }
  ]
}

RULES:
1. Blocks must be sequential and non-overlapping
2. Cover the entire video duration
3. Use descriptive titles (not just "Part 1")
4. Identify the dominant mood: excited, tense, contemplative, joyful, sad, neutral
5. Extract 3-5 themes per block as keywords`;
}

/**
 * Segment video transcript into narrative blocks using Gemini
 * Uses text-only analysis for fast, cost-effective segmentation
 * @param videoId Video UUID
 * @param transcriptText Full transcript text
 * @param durationSeconds Video duration in seconds
 * @param supabase Supabase client
 * @returns Segmentation result with blocks
 */
export async function segmentVideo(
  videoId: string,
  transcriptText: string,
  durationSeconds: number,
  supabase: SupabaseClient
): Promise<SegmentationResult> {

  // Update status
  await supabase
    .from('videos')
    .update({
      status: 'ANALYZING',
      status_message: 'Segmenting video into narrative blocks...',
    })
    .eq('id', videoId);

  try {
    // Generate prompt
    const prompt = getSegmentationPrompt(transcriptText, durationSeconds);

    // Analyze transcript with text-only model (no video upload needed)
    // This is much faster and cheaper than video analysis, with identical results
    const result = await analyzeWithLowThinking<SegmentationResult>(prompt);

    // Validate result
    if (!result.blocks || !Array.isArray(result.blocks)) {
      throw new Error('Invalid segmentation response: missing blocks array');
    }

    // Store blocks in database
    for (let i = 0; i < result.blocks.length; i++) {
      const block = result.blocks[i];

      const { error: insertError } = await supabase.from('narrative_blocks').insert({
        video_id: videoId,
        title: block.title,
        description: block.description,
        semantic_label: block.semantic_label,
        start_time_seconds: block.start_time,
        end_time_seconds: block.end_time,
        themes: block.themes,
        mood: block.mood,
        sequence_order: i + 1,
      });

      if (insertError) {
        throw new Error(`Failed to store block ${i + 1}: ${insertError.message}`);
      }
    }

    console.log(`[Segmentation ${videoId}] Created ${result.blocks.length} narrative blocks`);

    // Update status
    await supabase
      .from('videos')
      .update({
        status_message: `Segmented into ${result.blocks.length} blocks, ready for atomization...`,
      })
      .eq('id', videoId);

    return result;
  } catch (error) {
    // Update status to error
    await supabase
      .from('videos')
      .update({
        status: 'ERROR',
        status_message: `Segmentation failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      })
      .eq('id', videoId);

    throw error;
  }
}

/**
 * Get narrative blocks for a video
 * @param videoId Video UUID
 * @param supabase Supabase client instance
 * @returns Array of narrative blocks
 */
export async function getNarrativeBlocks(videoId: string, supabase: SupabaseClient): Promise<NarrativeBlock[]> {

  const { data, error } = await supabase
    .from('narrative_blocks')
    .select('*')
    .eq('video_id', videoId)
    .order('sequence_order');

  if (error) {
    throw new Error(`Failed to fetch narrative blocks: ${error.message}`);
  }

  return (data || []).map((block) => ({
    start_time: block.start_time_seconds,
    end_time: block.end_time_seconds,
    title: block.title,
    description: block.description,
    semantic_label: block.semantic_label,
    themes: block.themes,
    mood: block.mood,
  }));
}
