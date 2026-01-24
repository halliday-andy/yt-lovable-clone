import type { SupabaseClient } from '@supabase/supabase-js';
import { analyzeVideoWithHighThinking } from '@/lib/ai/gemini';
import { getNarrativeBlocks, type NarrativeBlock } from './segmentation';
import { exec } from 'child_process';
import { promisify } from 'util';
import path from 'path';

const execAsync = promisify(exec);

// FFmpeg paths for Windows/Linux
const isWindows = process.platform === 'win32';
const FFMPEG_PATH = isWindows ? 'C:/ffmpeg/bin/ffmpeg.exe' : 'ffmpeg';

export interface Atom {
  start_time: number;
  end_time: number;
  subject_entity: string;
  subject_entity_uuid: string | null;
  action: string;
  object: string | null;
  object_entity_uuid: string | null;
  thought_signature: string;
  visual_cue_prediction: string;
  emotion: string;
  emotional_valence: 'positive' | 'negative' | 'neutral' | 'mixed';
  emotion_intensity: number;
  shot_type: string;
  camera_movement: string;
  camera_angle: string;
  lighting: string;
  audio_texture: string;
  transcript_excerpt: string;
  search_keywords: string[];
}

export interface AtomizationResult {
  atoms: Atom[];
}

/**
 * Get entities for a user to include in atomization context
 * @param userId User UUID
 * @returns Array of entities with UUIDs
 */
async function getResolvedEntities(userId: string, supabase: SupabaseClient): Promise<Array<{ name: string; uuid: string; type: string }>> {

  const { data, error } = await supabase.from('entities').select('id, name, type').eq('user_id', userId);

  if (error || !data) {
    console.warn('Could not fetch entities:', error?.message);
    return [];
  }

  return data.map((entity) => ({
    name: entity.name,
    uuid: entity.id,
    type: entity.type,
  }));
}

/**
 * Extract a block from master video as a separate video file
 * Fast copy operation without re-encoding
 * @param masterPath Path to master video file
 * @param block Narrative block definition
 * @param outputPath Output path for block video
 */
async function extractBlockVideo(
  masterPath: string,
  block: NarrativeBlock,
  outputPath: string
): Promise<void> {
  const duration = block.end_time - block.start_time;

  // Use FFmpeg with stream copy for fast extraction
  const command = [
    FFMPEG_PATH,
    '-ss', block.start_time.toString(),
    '-t', duration.toString(),
    '-i', `"${masterPath}"`,
    '-c', 'copy',  // Fast copy, no re-encoding
    '-avoid_negative_ts', '1',  // Fix timestamp issues
    `"${outputPath}"`,
  ].join(' ');

  try {
    await execAsync(command);
  } catch (error) {
    throw new Error(`Failed to extract block video: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Get transcript excerpt for a narrative block
 * @param videoId Video UUID
 * @param startTime Block start time
 * @param endTime Block end time
 * @returns Transcript text for the time range
 */
async function getTranscriptExcerpt(videoId: string, startTime: number, endTime: number, supabase: SupabaseClient): Promise<string> {

  const { data, error } = await supabase.from('transcripts').select('segments').eq('video_id', videoId).single();

  if (error || !data) {
    console.warn('Could not fetch transcript:', error?.message);
    return '';
  }

  const segments = data.segments as Array<{ text: string; start: number; end: number }>;

  // Filter segments that overlap with the block timeframe
  // A segment overlaps if: segment.start < block.end AND segment.end > block.start
  const relevantSegments = segments.filter((seg) => seg.start < endTime && seg.end > startTime);

  return relevantSegments.map((seg) => seg.text).join(' ');
}

/**
 * Prompt template for atomization
 * Uses HIGH thinking level for complex psychological analysis
 */
function getAtomizationPrompt(
  blockText: string,
  startTime: number,
  endTime: number,
  resolvedEntities: string,
  blockTitle: string,
  blockDescription: string
): string {
  return `SYSTEM: You are a Behavioral Psychologist AND a Cinematographer analyzing video content.

TASK: Extract searchable "Atoms" from this video segment. An Atom is a specific,
meaningful moment that someone might want to find later.

CONTEXT (Transcript excerpt):
${blockText}

VIDEO SEGMENT: ${startTime} to ${endTime} seconds (in the full video)
ENTITIES INVOLVED: ${resolvedEntities}
NARRATIVE BLOCK: ${blockTitle} - ${blockDescription}

IMPORTANT: You are analyzing an EXTRACTED video clip that starts at 0:00.
Return timestamps RELATIVE to this clip (0-based), NOT absolute timestamps from the full video.
Example: If the moment happens 5 seconds into THIS clip, return 5.0 (not ${startTime + 5}).

YOUR ANALYSIS MUST INCLUDE:

1. **Thought Signature** (The Psychologist):
   - Analyze the SUBTEXT, not just surface behavior
   - If they say "Yum!" but look disgusted, note the REAL emotion
   - What are they ACTUALLY thinking vs. what they're showing?
   - Example: "Social pressure vs. internal disgust. Trying to be polite."

2. **Visual Cue Prediction** (For verification):
   - Predict what visual evidence should confirm your analysis
   - Example: "Hand trembling, forced smile, rapid blinking"

3. **Cinematography Tags** (The Cinematographer):
   - Shot type: Close Up, Medium, Wide, Extreme Wide, POV
   - Camera movement: Static, Pan, Tilt, Tracking, Handheld, Whip Pan, Drone
   - Camera angle: Eye Level, High Angle, Low Angle, Dutch Angle
   - Lighting: Natural, Low Key, High Key, Golden Hour, Neon
   - Audio texture: Ambient, Music, Silence, Dialogue-heavy, Sound effects

OUTPUT SCHEMA (JSON):
{
  "atoms": [
    {
      "start_time": 45.2,
      "end_time": 48.0,
      "subject_entity": "Kara",
      "subject_entity_uuid": "e88f7a2d-...",
      "action": "Hesitates to eat",
      "object": "live octopus tentacle",
      "object_entity_uuid": null,
      "thought_signature": "Social pressure vs. internal disgust. Trying to be polite for the camera while genuinely terrified.",
      "visual_cue_prediction": "Hand trembling, forced smile, rapid blinking, avoiding eye contact with food",
      "emotion": "fear",
      "emotional_valence": "negative",
      "emotion_intensity": 0.8,
      "shot_type": "Close Up",
      "camera_movement": "Handheld",
      "camera_angle": "Eye Level",
      "lighting": "Natural",
      "audio_texture": "Ambient market noise",
      "transcript_excerpt": "Okay, here goes nothing... yum!",
      "search_keywords": ["fear", "hesitation", "politeness", "trying new food", "disgust", "octopus", "Korean food"]
    }
  ]
}

GUIDELINES:
- Aim for 1-3 atoms per minute of video
- Focus on MEANINGFUL moments (reactions, transitions, emotions)
- Skip filler content with no searchable value
- Be precise with timestamps (to 0.1 second accuracy)
- Search keywords should include: emotions, actions, topics, and potential search queries
- For emotional_valence, classify as:
  - "positive": joy, excitement, love, gratitude, pride, amusement
  - "negative": fear, anger, sadness, disgust, frustration, anxiety
  - "neutral": calm observation, factual statements, neutral reactions
  - "mixed": conflicting emotions, bittersweet moments, ambivalence`;
}

/**
 * Atomize a single narrative block
 * @param videoId Video UUID
 * @param userId User UUID
 * @param block Narrative block to atomize
 * @param resolvedEntities Known entities for context
 * @returns Atomization result
 */
async function atomizeBlock(
  videoId: string,
  userId: string,
  blockVideoPath: string,
  block: NarrativeBlock,
  resolvedEntities: Array<{ name: string; uuid: string; type: string }>,
  supabase: SupabaseClient
): Promise<AtomizationResult> {
  // Get transcript excerpt for this block
  const blockText = await getTranscriptExcerpt(videoId, block.start_time, block.end_time, supabase);

  if (!blockText) {
    console.warn(`No transcript found for block ${block.title}`);
    return { atoms: [] };
  }

  // Format entities for prompt
  const entitiesString = resolvedEntities.map((e) => `${e.name} (${e.type}, UUID: ${e.uuid})`).join(', ');

  // Generate prompt
  const prompt = getAtomizationPrompt(
    blockText,
    block.start_time,
    block.end_time,
    entitiesString,
    block.title,
    block.description
  );

  // Upload block video to Gemini and analyze with HIGH thinking level
  const result = await analyzeVideoWithHighThinking<AtomizationResult>(blockVideoPath, prompt);

  return result;
}

/**
 * Atomize entire video by processing all narrative blocks
 * @param videoId Video UUID
 * @param userId User UUID
 * @param masterPath Path to the master video file
 * @param tempDir Temporary directory for block extraction
 * @returns Total count of atoms created
 */
export async function atomizeVideo(
  videoId: string,
  userId: string,
  masterPath: string,
  tempDir: string,
  supabase: SupabaseClient
): Promise<number> {

  // Update status
  await supabase
    .from('videos')
    .update({
      status: 'INDEXING',
      status_message: 'Extracting searchable atoms with deep analysis...',
    })
    .eq('id', videoId);

  try {
    // Get narrative blocks
    const blocks = await getNarrativeBlocks(videoId, supabase);

    if (blocks.length === 0) {
      throw new Error('No narrative blocks found for atomization');
    }

    // Get resolved entities
    const resolvedEntities = await getResolvedEntities(userId, supabase);

    console.log(`[Atomization ${videoId}] Processing ${blocks.length} blocks`);

    let totalAtoms = 0;

    // Process each block
    for (let i = 0; i < blocks.length; i++) {
      const block = blocks[i];

      console.log(`[Atomization ${videoId}] Block ${i + 1}/${blocks.length}: ${block.title}`);

      // Extract block as video file
      const blockVideoPath = path.join(tempDir, `block-${i}.mp4`);
      await extractBlockVideo(masterPath, block, blockVideoPath);

      // Atomize block with video
      const result = await atomizeBlock(videoId, userId, blockVideoPath, block, resolvedEntities, supabase);

      // Store atoms in database
      for (const atom of result.atoms) {
        // Find entity UUIDs if mentioned
        const subjectEntity = resolvedEntities.find((e) => e.name === atom.subject_entity);
        const objectEntity = atom.object ? resolvedEntities.find((e) => e.name === atom.object) : null;

        // Get block ID from database
        const { data: blockData } = await supabase
          .from('narrative_blocks')
          .select('id')
          .eq('video_id', videoId)
          .gte('start_time_seconds', block.start_time)
          .lte('start_time_seconds', block.start_time + 0.1)
          .single();

        // CRITICAL: Gemini returns timestamps relative to the extracted block (0-based)
        // We must add the block's start_time to get absolute timestamps for the full video
        const absoluteStartTime = block.start_time + atom.start_time;
        const absoluteEndTime = block.start_time + atom.end_time;

        const { error: insertError } = await supabase.from('atoms').insert({
          video_id: videoId,
          block_id: blockData?.id || null,
          subject_entity_id: subjectEntity?.uuid || atom.subject_entity_uuid || null,
          subject_text: atom.subject_entity,
          action: atom.action,
          object_text: atom.object,
          object_entity_id: objectEntity?.uuid || atom.object_entity_uuid || null,
          thought_signature: atom.thought_signature,
          visual_cue_prediction: atom.visual_cue_prediction,
          emotion: atom.emotion,
          emotional_valence: atom.emotional_valence,
          emotion_intensity: atom.emotion_intensity,
          shot_type: atom.shot_type,
          camera_movement: atom.camera_movement,
          camera_angle: atom.camera_angle,
          lighting: atom.lighting,
          audio_texture: atom.audio_texture,
          start_time_seconds: absoluteStartTime,
          end_time_seconds: absoluteEndTime,
          transcript_excerpt: atom.transcript_excerpt,
          search_keywords: atom.search_keywords,
          confidence: 1.0,
        });

        if (insertError) {
          console.error(`Failed to store atom:`, insertError);
        } else {
          totalAtoms++;
        }
      }

      // Update progress
      const progress = Math.round(((i + 1) / blocks.length) * 100);
      await supabase
        .from('videos')
        .update({
          status_message: `Atomization progress: ${progress}% (${i + 1}/${blocks.length} blocks)`,
        })
        .eq('id', videoId);
    }

    console.log(`[Atomization ${videoId}] Created ${totalAtoms} atoms`);

    // Update status - ready for embedding generation
    await supabase
      .from('videos')
      .update({
        status_message: `Atomization complete! ${totalAtoms} atoms extracted, generating embeddings...`,
      })
      .eq('id', videoId);

    return totalAtoms;
  } catch (error) {
    // Update status to error
    await supabase
      .from('videos')
      .update({
        status: 'ERROR',
        status_message: `Atomization failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      })
      .eq('id', videoId);

    throw error;
  }
}
