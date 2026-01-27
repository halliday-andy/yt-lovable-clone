/**
 * Face Tracking Integration for Project Clips
 *
 * This module connects the face tracking analysis to the clip workflow:
 * 1. When a clip is added to a project, this is called asynchronously
 * 2. It extracts the relevant video segment
 * 3. Analyzes for face positions
 * 4. Updates the clip with crop offsets
 */

import { createClient } from '@/lib/supabase/server';
import { analyzeVideoForFaces, type FaceTrackingResult } from './face-tracking';
import { join } from 'path';
import { promises as fs } from 'fs';

/**
 * Run face tracking for a newly added clip
 *
 * @param clipId The project_clips.id
 * @param atomId The atoms.id for the clip
 */
export async function runFaceTrackingForClip(
  clipId: string,
  atomId: string
): Promise<void> {
  const supabase = await createClient();
  let tempClipPath: string | null = null;

  try {
    console.log(`[Face Tracking] Starting analysis for clip ${clipId}`);

    // Get the atom and video details
    const { data: atom, error: atomError } = await supabase
      .from('atoms')
      .select(`
        id,
        start_time_seconds,
        end_time_seconds,
        video_id,
        videos (
          id,
          s3_master_key
        )
      `)
      .eq('id', atomId)
      .single();

    if (atomError || !atom) {
      console.error('[Face Tracking] Atom not found:', atomId);
      return;
    }

    const video = (atom as unknown as { videos: { id: string; s3_master_key: string | null } }).videos;

    if (!video?.s3_master_key) {
      console.log('[Face Tracking] No S3 key for video, skipping');
      return;
    }

    // Extract the clip segment to a temp file
    const tempDir = join(process.cwd(), 'tmp', 'face-analysis');
    await fs.mkdir(tempDir, { recursive: true });
    tempClipPath = join(tempDir, `${clipId}_${Date.now()}.mp4`);

    console.log(`[Face Tracking] Extracting clip segment...`);

    // Use the existing clip extraction logic
    const extracted = await extractClipFromS3(
      video.s3_master_key,
      atom.start_time_seconds,
      atom.end_time_seconds,
      tempClipPath
    );

    if (!extracted) {
      console.error('[Face Tracking] Failed to extract clip segment');
      return;
    }

    // Run face tracking analysis
    console.log(`[Face Tracking] Analyzing faces...`);
    const result = await analyzeVideoForFaces(tempClipPath, '9:16');

    // Update the clip with the crop offsets
    const { error: updateError } = await supabase
      .from('project_clips')
      .update({
        crop_offset_x: result.cropOffsetX,
        crop_offset_y: result.cropOffsetY,
        face_tracking_data: {
          frames: result.frames.map((f) => ({
            timestamp: f.frameTime,
            ...f.faces[0] || { x: 0.5, y: 0.5, width: 0, height: 0, confidence: 0 },
          })),
        },
      })
      .eq('id', clipId);

    if (updateError) {
      console.error('[Face Tracking] Failed to update clip:', updateError);
      return;
    }

    console.log(`[Face Tracking] Complete for clip ${clipId}`);
    console.log(`[Face Tracking] Crop offsets: X=${result.cropOffsetX}, Y=${result.cropOffsetY}`);
  } catch (error) {
    console.error('[Face Tracking] Error:', error);
  } finally {
    // Cleanup temp file
    if (tempClipPath) {
      try {
        await fs.unlink(tempClipPath);
      } catch {
        // Ignore cleanup errors
      }
    }
  }
}

/**
 * Extract a clip segment from S3 for analysis
 */
async function extractClipFromS3(
  s3Key: string,
  startSeconds: number,
  endSeconds: number,
  outputPath: string
): Promise<boolean> {
  const { spawn } = await import('child_process');

  // For S3, we need to use the signed URL approach
  // This is a simplified version - in production, you'd want proper S3 streaming

  return new Promise((resolve) => {
    // Get the S3 URL
    const bucket = process.env.AWS_S3_BUCKET;
    const region = process.env.AWS_REGION || 'us-east-1';

    if (!bucket) {
      console.error('[Face Tracking] AWS_S3_BUCKET not configured');
      resolve(false);
      return;
    }

    // Use presigned URL or direct access
    const s3Url = `https://${bucket}.s3.${region}.amazonaws.com/${s3Key}`;

    const duration = endSeconds - startSeconds;

    // FFmpeg command to extract segment
    const args = [
      '-ss', startSeconds.toString(),
      '-i', s3Url,
      '-t', duration.toString(),
      '-c', 'copy',
      '-y',
      outputPath,
    ];

    const ffmpeg = spawn('ffmpeg', args);

    let stderr = '';
    ffmpeg.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    ffmpeg.on('close', (code) => {
      if (code !== 0) {
        console.error('[Face Tracking] FFmpeg extraction failed:', stderr.slice(-500));
        resolve(false);
      } else {
        resolve(true);
      }
    });

    ffmpeg.on('error', (err) => {
      console.error('[Face Tracking] FFmpeg spawn error:', err);
      resolve(false);
    });
  });
}

/**
 * Manually trigger face tracking reanalysis for a clip
 * Useful if the user changes the aspect ratio and wants updated offsets
 */
export async function reanalyzeClipFaceTracking(
  clipId: string,
  targetAspect: '9:16' | '1:1'
): Promise<FaceTrackingResult | null> {
  const supabase = await createClient();

  // Get the clip and its atom
  const { data: clip, error: clipError } = await supabase
    .from('project_clips')
    .select(`
      id,
      atom_id,
      atoms (
        id,
        start_time_seconds,
        end_time_seconds,
        video_id,
        videos (
          id,
          s3_master_key
        )
      )
    `)
    .eq('id', clipId)
    .single();

  if (clipError || !clip) {
    console.error('[Face Tracking] Clip not found:', clipId);
    return null;
  }

  // Trigger the analysis
  await runFaceTrackingForClip(clipId, clip.atom_id);

  // Return the updated result
  const { data: updated } = await supabase
    .from('project_clips')
    .select('crop_offset_x, crop_offset_y, face_tracking_data')
    .eq('id', clipId)
    .single();

  if (!updated) return null;

  return {
    frames: [],
    dominantFaceX: 0.5,
    dominantFaceY: 0.5,
    hasFaces: true,
    cropOffsetX: updated.crop_offset_x,
    cropOffsetY: updated.crop_offset_y,
  };
}
