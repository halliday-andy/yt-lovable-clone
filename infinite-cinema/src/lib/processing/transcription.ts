import type { SupabaseClient } from '@supabase/supabase-js';
import { transcribeVideo, transcribeAudioFile, type ScribeResponse } from '@/lib/ai/elevenlabs';
import { promises as fs } from 'fs';
import path from 'path';
import { createTempDir, cleanupTempDir, convertToMP3, getVideoMetadata } from './ffmpeg';

export interface TranscriptSegment {
  text: string;
  start: number;
  end: number;
  speaker?: string;
  confidence: number;
}

export interface TranscriptionResult {
  fullText: string;
  segments: TranscriptSegment[];
  speakers: Array<{ id: string; name?: string }>;
  audioEvents: Array<{ type: string; start: number; end: number }>;
  wordCount: number;
}

/**
 * Group words into sentences/segments based on speaker changes and pauses
 * @param words Array of words from Scribe
 * @returns Array of segments
 */
function groupWordsIntoSegments(words: ScribeResponse['words']): TranscriptSegment[] {
  const segments: TranscriptSegment[] = [];
  let currentSegment: {
    words: typeof words;
    speaker?: string;
    start: number;
  } | null = null;

  for (const word of words) {
    // Start new segment if:
    // 1. No current segment
    // 2. Speaker changed
    // 3. Long pause (> 2 seconds)
    const shouldStartNewSegment =
      !currentSegment ||
      currentSegment.speaker !== (word.speaker_id || word.speaker) ||
      (currentSegment.words.length > 0 &&
        word.start - currentSegment.words[currentSegment.words.length - 1].end > 2.0);

    if (shouldStartNewSegment) {
      // Save previous segment
      if (currentSegment && currentSegment.words.length > 0) {
        const text = currentSegment.words.map((w) => w.text).join(' ');
        const avgConfidence =
          currentSegment.words.reduce((sum, w) => sum + (w.confidence || 1.0), 0) / currentSegment.words.length;

        segments.push({
          text,
          start: currentSegment.start,
          end: currentSegment.words[currentSegment.words.length - 1].end,
          speaker: currentSegment.speaker,
          confidence: avgConfidence,
        });
      }

      // Start new segment
      currentSegment = {
        words: [word],
        speaker: word.speaker_id || word.speaker,
        start: word.start,
      };
    } else if (currentSegment) {
      currentSegment.words.push(word);
    }
  }

  // Add final segment
  if (currentSegment && currentSegment.words.length > 0) {
    const text = currentSegment.words.map((w) => w.text).join(' ');
    const avgConfidence =
      currentSegment.words.reduce((sum, w) => sum + (w.confidence || 1.0), 0) / currentSegment.words.length;

    segments.push({
      text,
      start: currentSegment.start,
      end: currentSegment.words[currentSegment.words.length - 1].end,
      speaker: currentSegment.speaker,
      confidence: avgConfidence,
    });
  }

  return segments;
}

/**
 * Get Cast List entities for a user to inject into transcription
 * @param userId User UUID
 * @returns Array of entity names
 */
async function getCastListForUser(userId: string, supabase: SupabaseClient): Promise<string[]> {

  const { data, error } = await supabase
    .from('entities')
    .select('name, type')
    .eq('user_id', userId)
    .eq('type', 'PERSON'); // Only include people for speaker recognition

  if (error || !data) {
    console.warn('Could not fetch Cast List:', error?.message);
    return [];
  }

  return data.map((entity) => entity.name);
}

/**
 * Transcribe video and store result in database
 * @param videoId Video UUID
 * @param userId User UUID
 * @param videoFilePath Path to video file (proxy or master)
 * @returns Transcription result
 */
export async function transcribeAndStore(
  videoId: string,
  userId: string,
  videoFilePath: string,
  supabase: SupabaseClient
): Promise<TranscriptionResult> {
  let mp3FilePath: string | null = null;
  let tempDir: string | null = null;

  // Update status
  await supabase
    .from('videos')
    .update({
      status: 'TRANSCRIBING',
      status_message: 'Converting video to MP3 for transcription...',
    })
    .eq('id', videoId);

  try {
    // Get Cast List for better speaker recognition
    const castList = await getCastListForUser(userId, supabase);

    console.log(`[Transcription ${videoId}] Using Cast List:`, castList);

    // DIAGNOSTIC: Get video metadata BEFORE MP3 conversion to check for timing offsets
    const videoMetadata = await getVideoMetadata(videoFilePath);
    console.log(`[Transcription ${videoId}] Video metadata:`, {
      duration: videoMetadata.duration,
      videoStartTime: videoMetadata.videoStartTime,
      audioStartTime: videoMetadata.audioStartTime,
      formatStartTime: videoMetadata.formatStartTime,
    });

    // Log potential timing issues
    if (videoMetadata.videoStartTime !== 0 || videoMetadata.audioStartTime !== 0 || videoMetadata.formatStartTime !== 0) {
      console.warn(`[Transcription ${videoId}] ⚠️  WARNING: Non-zero start_time detected!`);
      console.warn(`[Transcription ${videoId}]    Video stream: ${videoMetadata.videoStartTime}s`);
      console.warn(`[Transcription ${videoId}]    Audio stream: ${videoMetadata.audioStartTime}s`);
      console.warn(`[Transcription ${videoId}]    Container: ${videoMetadata.formatStartTime}s`);
      console.warn(`[Transcription ${videoId}]    This may cause timestamp misalignment!`);
    }

    // Convert video to MP3 to reduce file size for ElevenLabs upload
    tempDir = await createTempDir(`mp3-convert-${videoId}`);
    mp3FilePath = path.join(tempDir, 'audio.mp3');

    const videoStats = await fs.stat(videoFilePath);
    console.log(`[Transcription ${videoId}] Original video size: ${(videoStats.size / 1024 / 1024).toFixed(2)} MB`);
    console.log(`[Transcription ${videoId}] Converting to MP3...`);

    await convertToMP3(videoFilePath, mp3FilePath);

    const mp3Stats = await fs.stat(mp3FilePath);
    const sizeSavings = ((1 - mp3Stats.size / videoStats.size) * 100).toFixed(1);
    console.log(`[Transcription ${videoId}] MP3 size: ${(mp3Stats.size / 1024 / 1024).toFixed(2)} MB (${sizeSavings}% reduction)`);

    // Update status
    await supabase
      .from('videos')
      .update({
        status_message: 'Uploading audio to ElevenLabs Scribe...',
      })
      .eq('id', videoId);

    // Transcribe MP3 audio file instead of video
    const scribeResponse = await transcribeAudioFile(mp3FilePath, castList);

    // DEBUG: Log timestamp information for diagnosis
    if (scribeResponse.words.length > 0) {
      const firstWord = scribeResponse.words[0];
      const lastWord = scribeResponse.words[scribeResponse.words.length - 1];
      console.log(`[Transcription ${videoId}] First word: "${firstWord.text}" at ${firstWord.start}s`);
      console.log(`[Transcription ${videoId}] Last word: "${lastWord.text}" at ${lastWord.end}s`);
      console.log(`[Transcription ${videoId}] Total words: ${scribeResponse.words.length}`);
    }

    // Group words into segments
    const segments = groupWordsIntoSegments(scribeResponse.words);

    // Count words
    const wordCount = scribeResponse.words.length;

    // Store transcript in database (upsert in case of retry)
    const { error: insertError } = await supabase.from('transcripts').upsert({
      video_id: videoId,
      full_text: scribeResponse.text,
      segments: segments,
      language: 'en',
      service_used: 'elevenlabs_scribe_v2',
      word_count: wordCount,
    }, {
      onConflict: 'video_id'
    });

    if (insertError) {
      throw new Error(`Failed to store transcript: ${insertError.message}`);
    }

    // Also store raw response in video record for debugging, including timing metadata
    await supabase
      .from('videos')
      .update({
        transcript_json: {
          ...scribeResponse,
          // DIAGNOSTIC: Store video timing metadata for timestamp correction
          video_metadata: {
            videoStartTime: videoMetadata.videoStartTime,
            audioStartTime: videoMetadata.audioStartTime,
            formatStartTime: videoMetadata.formatStartTime,
            duration: videoMetadata.duration,
          },
        },
      })
      .eq('id', videoId);

    // Update status
    await supabase
      .from('videos')
      .update({
        status: 'ANALYZING',
        status_message: 'Transcription complete, preparing for AI analysis...',
      })
      .eq('id', videoId);

    // Cleanup temporary MP3 file
    if (tempDir) {
      await cleanupTempDir(tempDir);
    }

    return {
      fullText: scribeResponse.text,
      segments,
      speakers: scribeResponse.speakers || [],
      audioEvents: scribeResponse.audio_events || [],
      wordCount,
    };
  } catch (error) {
    // Cleanup temporary MP3 file
    if (tempDir) {
      await cleanupTempDir(tempDir);
    }

    // Update status to error
    await supabase
      .from('videos')
      .update({
        status: 'ERROR',
        status_message: `Transcription failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      })
      .eq('id', videoId);

    throw error;
  }
}

/**
 * Download video from Supabase Storage and transcribe
 * @param videoId Video UUID
 * @param userId User UUID
 * @param storageUrl Supabase Storage URL for proxy
 * @returns Transcription result
 */
export async function downloadAndTranscribe(
  videoId: string,
  userId: string,
  storageUrl: string,
  supabase: SupabaseClient
): Promise<TranscriptionResult> {
  let tempDir: string | null = null;

  try {
    // Create temp directory
    tempDir = await createTempDir(`transcribe-${videoId}`);
    const videoFilePath = path.join(tempDir, 'video.mp4');

    // Extract path from URL
    const url = new URL(storageUrl);
    const pathParts = url.pathname.split('/');
    const bucketPath = pathParts.slice(pathParts.indexOf(userId)).join('/');

    // Download video from Supabase Storage
    const { data: videoData, error: downloadError } = await supabase.storage
      .from('video-proxies')
      .download(bucketPath);

    if (downloadError || !videoData) {
      throw new Error(`Failed to download video: ${downloadError?.message || 'No data'}`);
    }

    // Write to temp file
    const videoBuffer = Buffer.from(await videoData.arrayBuffer());
    await fs.writeFile(videoFilePath, videoBuffer);

    // Transcribe (transcribeAndStore handles MP3 conversion internally)
    const result = await transcribeAndStore(videoId, userId, videoFilePath, supabase);

    // Cleanup
    if (tempDir) {
      await cleanupTempDir(tempDir);
    }

    return result;
  } catch (error) {
    if (tempDir) {
      await cleanupTempDir(tempDir);
    }
    throw error;
  }
}
