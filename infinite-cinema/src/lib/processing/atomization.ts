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

export interface AtomizationQualityReport {
  videoId: string;
  totalBlocks: number;
  totalAtoms: number;
  atomsPerMinute: number;
  qualityScore: number; // 0-1, 1 is perfect
  issues: AtomizationIssue[];
  passed: boolean;
}

export interface AtomizationIssue {
  type: 'TIMESTAMP_OUT_OF_RANGE' | 'LOW_ATOM_COUNT' | 'HIGH_ATOM_COUNT' | 'TRANSCRIPT_MISMATCH' | 'EMPTY_BLOCK';
  severity: 'warning' | 'error';
  blockTitle?: string;
  message: string;
}

// Quality thresholds
const QUALITY_THRESHOLDS = {
  MIN_ATOMS_PER_MINUTE: 0.5, // At least 1 atom per 2 minutes
  MAX_ATOMS_PER_MINUTE: 5,   // No more than 5 atoms per minute (suspicious)
  MIN_QUALITY_SCORE: 0.7,    // Below this, flag as potential issue
  MAX_TIMESTAMP_ISSUES_PERCENT: 10, // More than 10% timestamp issues = fail
};

/**
 * Validate atom transcript excerpt against actual transcript
 * Returns true if the excerpt can be found near the expected timestamp
 */
function validateTranscriptAlignment(
  atom: Atom,
  absoluteStartTime: number,
  transcriptSegments: Array<{ text: string; start: number; end: number }>,
  toleranceSeconds: number = 30
): boolean {
  if (!atom.transcript_excerpt || atom.transcript_excerpt.length < 10) {
    return true; // Skip validation for short/missing excerpts
  }

  // Get first few significant words from excerpt
  const excerptWords = atom.transcript_excerpt
    .toLowerCase()
    .replace(/[^\w\s]/g, '')
    .split(/\s+/)
    .filter(w => w.length > 3)
    .slice(0, 3);

  if (excerptWords.length === 0) {
    return true; // Can't validate
  }

  // Look for these words in transcript segments near the expected timestamp
  const nearbySegments = transcriptSegments.filter(
    seg => seg.start >= absoluteStartTime - toleranceSeconds &&
           seg.start <= absoluteStartTime + toleranceSeconds
  );

  for (const seg of nearbySegments) {
    const segText = seg.text.toLowerCase();
    const matchCount = excerptWords.filter(w => segText.includes(w)).length;
    if (matchCount >= Math.min(2, excerptWords.length)) {
      return true; // Found a reasonable match
    }
  }

  return false; // No match found
}

/**
 * Calculate quality metrics for a block's atomization
 */
function calculateBlockQuality(
  block: NarrativeBlock,
  atoms: Atom[],
  originalCount: number,
  transcriptSegments: Array<{ text: string; start: number; end: number }>
): { score: number; issues: AtomizationIssue[] } {
  const issues: AtomizationIssue[] = [];
  let score = 1.0;

  const clipDuration = block.end_time - block.start_time;
  const durationMinutes = clipDuration / 60;

  // Check 1: Timestamp rejection rate
  const rejectedCount = originalCount - atoms.length;
  const rejectionRate = originalCount > 0 ? rejectedCount / originalCount : 0;

  if (rejectionRate > QUALITY_THRESHOLDS.MAX_TIMESTAMP_ISSUES_PERCENT / 100) {
    issues.push({
      type: 'TIMESTAMP_OUT_OF_RANGE',
      severity: rejectionRate > 0.25 ? 'error' : 'warning',
      blockTitle: block.title,
      message: `${Math.round(rejectionRate * 100)}% of atoms rejected due to invalid timestamps`,
    });
    score -= rejectionRate * 0.5;
  }

  // Check 2: Atom density
  const atomsPerMinute = atoms.length / durationMinutes;

  if (atomsPerMinute < QUALITY_THRESHOLDS.MIN_ATOMS_PER_MINUTE && atoms.length === 0) {
    issues.push({
      type: 'EMPTY_BLOCK',
      severity: 'warning',
      blockTitle: block.title,
      message: `No atoms extracted from ${durationMinutes.toFixed(1)} minute block`,
    });
    score -= 0.2;
  } else if (atomsPerMinute < QUALITY_THRESHOLDS.MIN_ATOMS_PER_MINUTE) {
    issues.push({
      type: 'LOW_ATOM_COUNT',
      severity: 'warning',
      blockTitle: block.title,
      message: `Only ${atoms.length} atoms for ${durationMinutes.toFixed(1)} minutes (${atomsPerMinute.toFixed(1)}/min)`,
    });
    score -= 0.1;
  } else if (atomsPerMinute > QUALITY_THRESHOLDS.MAX_ATOMS_PER_MINUTE) {
    issues.push({
      type: 'HIGH_ATOM_COUNT',
      severity: 'warning',
      blockTitle: block.title,
      message: `Unusually high: ${atoms.length} atoms for ${durationMinutes.toFixed(1)} minutes (${atomsPerMinute.toFixed(1)}/min)`,
    });
    score -= 0.1;
  }

  // Check 3: Transcript alignment (spot check first and last atom)
  const atomsToCheck = [atoms[0], atoms[atoms.length - 1]].filter(Boolean);
  let misalignedCount = 0;

  for (const atom of atomsToCheck) {
    const absoluteStart = block.start_time + atom.start_time;
    if (!validateTranscriptAlignment(atom, absoluteStart, transcriptSegments)) {
      misalignedCount++;
    }
  }

  if (misalignedCount > 0 && atomsToCheck.length > 0) {
    const misalignRate = misalignedCount / atomsToCheck.length;
    if (misalignRate >= 0.5) {
      issues.push({
        type: 'TRANSCRIPT_MISMATCH',
        severity: 'warning',
        blockTitle: block.title,
        message: `Transcript excerpts don't match expected timestamps - possible alignment issue`,
      });
      score -= 0.3;
    }
  }

  return { score: Math.max(0, score), issues };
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
  clipDuration: number,
  resolvedEntities: string,
  blockTitle: string,
  blockDescription: string
): string {
  return `SYSTEM: You are a Behavioral Psychologist AND a Cinematographer analyzing video content.

TASK: Extract searchable "Atoms" from this video clip. An Atom is a specific,
meaningful moment that someone might want to find later.

CONTEXT (Transcript for this clip):
${blockText}

CLIP DURATION: ${clipDuration.toFixed(1)} seconds (0:00 to ${Math.floor(clipDuration / 60)}:${String(Math.floor(clipDuration % 60)).padStart(2, '0')})
ENTITIES INVOLVED: ${resolvedEntities}
NARRATIVE CONTEXT: ${blockTitle} - ${blockDescription}

CRITICAL TIMESTAMP RULES:
- This clip starts at 0:00 and ends at ${clipDuration.toFixed(1)} seconds
- ALL timestamps MUST be between 0 and ${clipDuration.toFixed(1)}
- Return timestamps based on when moments occur IN THIS CLIP
- Example: If something happens 30 seconds into the clip, return 30.0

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

interface BlockAtomizationResult {
  atoms: Atom[];
  originalCount: number; // Before validation filtering
}

/**
 * Atomize a single narrative block
 * @param videoId Video UUID
 * @param userId User UUID
 * @param block Narrative block to atomize
 * @param resolvedEntities Known entities for context
 * @returns Atomization result with original count for quality tracking
 */
async function atomizeBlock(
  videoId: string,
  userId: string,
  blockVideoPath: string,
  block: NarrativeBlock,
  resolvedEntities: Array<{ name: string; uuid: string; type: string }>,
  supabase: SupabaseClient
): Promise<BlockAtomizationResult> {
  // Get transcript excerpt for this block
  const blockText = await getTranscriptExcerpt(videoId, block.start_time, block.end_time, supabase);

  if (!blockText) {
    console.warn(`No transcript found for block ${block.title}`);
    return { atoms: [], originalCount: 0 };
  }

  // Format entities for prompt
  const entitiesString = resolvedEntities.map((e) => `${e.name} (${e.type}, UUID: ${e.uuid})`).join(', ');

  // Calculate clip duration - this is all Gemini needs to know about timing
  const clipDuration = block.end_time - block.start_time;

  // Generate prompt - only tell Gemini about the clip duration, not absolute times
  const prompt = getAtomizationPrompt(
    blockText,
    clipDuration,
    entitiesString,
    block.title,
    block.description
  );

  // Upload block video to Gemini and analyze with HIGH thinking level
  const result = await analyzeVideoWithHighThinking<AtomizationResult>(blockVideoPath, prompt);

  const originalCount = result.atoms.length;

  // Validate and filter atoms - reject any with timestamps outside the clip duration
  const validAtoms = result.atoms.filter((atom) => {
    const isValid = atom.start_time >= 0 &&
                    atom.end_time <= clipDuration + 1 && // +1s tolerance for rounding
                    atom.start_time < atom.end_time;

    if (!isValid) {
      console.warn(`[Atomization] Rejecting invalid atom "${atom.action}" - timestamps ${atom.start_time}-${atom.end_time} outside clip duration ${clipDuration}s`);
    }
    return isValid;
  });

  if (validAtoms.length < originalCount) {
    console.warn(`[Atomization] Filtered out ${originalCount - validAtoms.length} atoms with invalid timestamps`);
  }

  return { atoms: validAtoms, originalCount };
}

/**
 * Atomize entire video by processing all narrative blocks
 * @param videoId Video UUID
 * @param userId User UUID
 * @param masterPath Path to the master video file
 * @param tempDir Temporary directory for block extraction
 * @returns Object with total atoms created and quality report
 */
export async function atomizeVideo(
  videoId: string,
  userId: string,
  masterPath: string,
  tempDir: string,
  supabase: SupabaseClient
): Promise<{ totalAtoms: number; qualityReport: AtomizationQualityReport }> {

  // Update status
  await supabase
    .from('videos')
    .update({
      status: 'INDEXING',
      status_message: 'Extracting searchable atoms with deep analysis...',
    })
    .eq('id', videoId);

  // Quality tracking
  const allIssues: AtomizationIssue[] = [];
  let totalVideoDuration = 0;

  try {
    // Get narrative blocks
    const blocks = await getNarrativeBlocks(videoId, supabase);

    if (blocks.length === 0) {
      throw new Error('No narrative blocks found for atomization');
    }

    // Get resolved entities
    const resolvedEntities = await getResolvedEntities(userId, supabase);

    // Get transcript segments for quality validation
    const { data: transcriptData } = await supabase
      .from('transcripts')
      .select('segments')
      .eq('video_id', videoId)
      .single();

    const transcriptSegments = (transcriptData?.segments || []) as Array<{ text: string; start: number; end: number }>;

    console.log(`[Atomization ${videoId}] Processing ${blocks.length} blocks`);

    let totalAtoms = 0;
    let totalQualityScore = 0;

    // Process each block
    for (let i = 0; i < blocks.length; i++) {
      const block = blocks[i];
      totalVideoDuration += block.end_time - block.start_time;

      console.log(`[Atomization ${videoId}] Block ${i + 1}/${blocks.length}: ${block.title}`);

      // Extract block as video file
      const blockVideoPath = path.join(tempDir, `block-${i}.mp4`);
      await extractBlockVideo(masterPath, block, blockVideoPath);

      // Atomize block with video
      const result = await atomizeBlock(videoId, userId, blockVideoPath, block, resolvedEntities, supabase);

      // Calculate quality for this block
      const blockQuality = calculateBlockQuality(block, result.atoms, result.originalCount, transcriptSegments);
      totalQualityScore += blockQuality.score;
      allIssues.push(...blockQuality.issues);

      // Get block ID from database
      const { data: blockData } = await supabase
        .from('narrative_blocks')
        .select('id')
        .eq('video_id', videoId)
        .gte('start_time_seconds', block.start_time)
        .lte('start_time_seconds', block.start_time + 0.1)
        .single();

      // Store atoms in database
      for (const atom of result.atoms) {
        // Find entity UUIDs if mentioned
        const subjectEntity = resolvedEntities.find((e) => e.name === atom.subject_entity);
        const objectEntity = atom.object ? resolvedEntities.find((e) => e.name === atom.object) : null;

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

    // Calculate final quality report
    const avgQualityScore = blocks.length > 0 ? totalQualityScore / blocks.length : 0;
    const atomsPerMinute = totalVideoDuration > 0 ? totalAtoms / (totalVideoDuration / 60) : 0;
    const hasErrors = allIssues.some(i => i.severity === 'error');

    const qualityReport: AtomizationQualityReport = {
      videoId,
      totalBlocks: blocks.length,
      totalAtoms,
      atomsPerMinute,
      qualityScore: avgQualityScore,
      issues: allIssues,
      passed: avgQualityScore >= QUALITY_THRESHOLDS.MIN_QUALITY_SCORE && !hasErrors,
    };

    // Log quality report
    console.log(`[Atomization ${videoId}] Quality Report:`);
    console.log(`  - Total atoms: ${totalAtoms}`);
    console.log(`  - Atoms/minute: ${atomsPerMinute.toFixed(2)}`);
    console.log(`  - Quality score: ${(avgQualityScore * 100).toFixed(1)}%`);
    console.log(`  - Issues: ${allIssues.length} (${allIssues.filter(i => i.severity === 'error').length} errors, ${allIssues.filter(i => i.severity === 'warning').length} warnings)`);
    console.log(`  - Status: ${qualityReport.passed ? 'PASSED' : 'NEEDS REVIEW'}`);

    if (allIssues.length > 0) {
      console.log(`  - Issue details:`);
      allIssues.forEach(issue => {
        console.log(`    [${issue.severity.toUpperCase()}] ${issue.blockTitle || 'Video'}: ${issue.message}`);
      });
    }

    // Update status with quality info
    const statusMessage = qualityReport.passed
      ? `Atomization complete! ${totalAtoms} atoms extracted (${atomsPerMinute.toFixed(1)}/min), generating embeddings...`
      : `Atomization complete with warnings: ${totalAtoms} atoms extracted. Quality score: ${(avgQualityScore * 100).toFixed(0)}%. Check logs for details.`;

    await supabase
      .from('videos')
      .update({
        status_message: statusMessage,
      })
      .eq('id', videoId);

    return { totalAtoms, qualityReport };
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
