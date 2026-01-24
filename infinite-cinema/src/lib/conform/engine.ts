/**
 * Conform Engine
 *
 * Extracts clips from master files using FFmpeg.
 * Uses proxy timestamps to conform from high-quality masters.
 */

import { streamDownloadFromS3 } from '@/lib/storage/s3-stream';
import { createClient } from '@/lib/supabase/server';
import { createTempDir, cleanupTempDir } from '@/lib/processing/ffmpeg';
import { buildDynamicCropFilter, type CropWindow } from '@/lib/processing/face-detection';
import path from 'path';
import { promises as fs } from 'fs';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

// FFmpeg paths for Windows/Linux
const isWindows = process.platform === 'win32';
const FFMPEG_PATH = isWindows ? 'C:/ffmpeg/bin/ffmpeg.exe' : 'ffmpeg';

export interface ConformMetadata {
  title?: string;
  author?: string;
  description?: string;
  date?: string;
  keywords?: string[];
}

export interface ConformRequest {
  s3MasterKey: string;
  userId: string;
  masterUrl: string; // Keep for backwards compat
  startTime: number;
  endTime: number;
  aspectRatio: '16:9' | '9:16' | '1:1';
  includeCaptions: boolean;
  captionText?: string;
  metadata?: ConformMetadata;
  enableFaceTracking?: boolean;
  faceTrackingData?: CropWindow[];
  cropOffsetX?: number; // -100 to +100
  cropOffsetY?: number; // -100 to +100
}

export interface ConformResult {
  outputUrl: string;
  duration: number;
  fileSize: number;
}

/**
 * Conform a clip from master footage
 * 1. Download master from S3 Glacier
 * 2. Use FFmpeg to extract clip
 * 3. Apply aspect ratio crop/scale
 * 4. Burn in captions if requested
 * 5. Upload result to storage
 * 6. Return download URL
 */
export async function conformClip(request: ConformRequest): Promise<ConformResult> {
  let tempDir: string | null = null;

  try {
    // Validate input
    if (!request.s3MasterKey) {
      throw new Error('Missing s3MasterKey in conform request');
    }
    if (!request.userId) {
      throw new Error('Missing userId in conform request');
    }
    if (request.startTime < 0 || request.endTime <= request.startTime) {
      throw new Error(`Invalid time range: ${request.startTime} - ${request.endTime}`);
    }

    // Create temp directory
    tempDir = await createTempDir(`conform-${Date.now()}`);

    // Step 1: Download master from S3
    console.log(`[Conform] Downloading master from S3: ${request.s3MasterKey}`);
    const masterPath = path.join(tempDir, 'master.mp4');
    await streamDownloadFromS3(request.s3MasterKey, masterPath);

    // Step 2: Build FFmpeg command
    const outputPath = path.join(tempDir, 'output.mp4');
    const command = buildFFmpegCommand(request);

    // Replace input/output placeholders
    const finalCommand = command
      .replace('input.mp4', `"${masterPath}"`)
      .replace('output.mp4', `"${outputPath}"`);

    // Step 3: Execute FFmpeg
    console.log(`[Conform] Extracting clip: ${request.startTime}s - ${request.endTime}s`);
    await execAsync(finalCommand);

    // Step 4: Get file stats
    const stats = await fs.stat(outputPath);
    const fileSize = stats.size;

    // Step 5: Upload to Supabase Storage
    const supabase = await createClient();
    const fileName = `conformed-${Date.now()}.mp4`;
    const storagePath = `${request.userId}/conformed/${fileName}`;

    console.log(`[Conform] Uploading to Supabase Storage: ${storagePath}`);
    const fileBuffer = await fs.readFile(outputPath);
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from('videos')
      .upload(storagePath, fileBuffer, {
        contentType: 'video/mp4',
      });

    if (uploadError) {
      throw new Error(`Upload failed: ${uploadError.message}`);
    }

    // Step 6: Get public URL
    const { data: urlData } = supabase.storage.from('videos').getPublicUrl(storagePath);

    // Cleanup
    await cleanupTempDir(tempDir);

    console.log(`[Conform] Complete! URL: ${urlData.publicUrl}`);

    return {
      outputUrl: urlData.publicUrl,
      duration: request.endTime - request.startTime,
      fileSize,
    };
  } catch (error) {
    if (tempDir) {
      await cleanupTempDir(tempDir);
    }
    throw error;
  }
}

/**
 * FFmpeg command builder for conform operations
 */
export function buildFFmpegCommand(request: ConformRequest): string {
  const { startTime, endTime, aspectRatio, includeCaptions, captionText, metadata, enableFaceTracking, faceTrackingData } = request;
  const duration = endTime - startTime;

  // Base command: extract clip
  let command = `ffmpeg -ss ${startTime} -t ${duration} -i input.mp4`;

  // Apply aspect ratio scaling/cropping
  if (aspectRatio === '9:16') {
    // Check if face tracking is enabled and we have face data
    if (enableFaceTracking && faceTrackingData && faceTrackingData.length > 0) {
      const cropFilter = buildDynamicCropFilter(faceTrackingData);
      command += ` -vf "${cropFilter}"`;
    } else {
      // Fallback to center crop
      command += ` -vf "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920"`;
    }
  } else if (aspectRatio === '1:1') {
    command += ` -vf "scale=1080:1080:force_original_aspect_ratio=increase,crop=1080:1080"`;
  } else {
    // 16:9 default
    command += ` -vf "scale=-2:1080"`;
  }

  // Add captions if requested
  if (includeCaptions && captionText) {
    command += ` -vf "drawtext=text='${captionText}':fontsize=48:fontcolor=white:x=(w-text_w)/2:y=h-100"`;
  }

  // Add metadata if provided
  if (metadata) {
    if (metadata.title) {
      command += ` -metadata title="${metadata.title}"`;
    }
    if (metadata.author) {
      command += ` -metadata artist="${metadata.author}"`;
    }
    if (metadata.description) {
      command += ` -metadata comment="${metadata.description}"`;
    }
    if (metadata.date) {
      command += ` -metadata date="${metadata.date}"`;
    }
    if (metadata.keywords && metadata.keywords.length > 0) {
      command += ` -metadata keywords="${metadata.keywords.join(', ')}"`;
    }
  }

  // Output settings
  command += ` -c:v libx264 -preset fast -crf 23 -c:a aac -b:a 128k output.mp4`;

  return command;
}

/**
 * Conform multiple clips and concatenate them into a single compilation
 * @param clips Array of conform requests (one per clip)
 * @returns Result with compilation URL
 */
export async function conformMultipleClips(clips: ConformRequest[]): Promise<ConformResult> {
  let tempDir: string | null = null;

  try {
    // Validate input
    if (!clips || clips.length === 0) {
      throw new Error('No clips provided for compilation');
    }
    if (clips.length > 50) {
      throw new Error('Maximum 50 clips allowed per compilation');
    }

    // Validate all clips have required fields
    clips.forEach((clip, index) => {
      if (!clip.s3MasterKey) {
        throw new Error(`Clip ${index + 1} missing s3MasterKey`);
      }
      if (!clip.userId) {
        throw new Error(`Clip ${index + 1} missing userId`);
      }
      if (clip.startTime < 0 || clip.endTime <= clip.startTime) {
        throw new Error(`Clip ${index + 1} has invalid time range: ${clip.startTime} - ${clip.endTime}`);
      }
    });

    tempDir = await createTempDir(`conform-multi-${Date.now()}`);
    const extractedClips: string[] = [];

    console.log(`[Conform Multi] Processing ${clips.length} clips`);

    // Step 1: Extract each clip
    for (let i = 0; i < clips.length; i++) {
      const clip = clips[i];
      console.log(`[Conform Multi] Clip ${i + 1}/${clips.length}: ${clip.startTime}s - ${clip.endTime}s`);

      // Download master
      const masterPath = path.join(tempDir, `master-${i}.mp4`);
      await streamDownloadFromS3(clip.s3MasterKey, masterPath);

      // Extract and transform clip
      const clipPath = path.join(tempDir, `clip-${i}.mp4`);
      const command = buildFFmpegCommand(clip)
        .replace('input.mp4', `"${masterPath}"`)
        .replace('output.mp4', `"${clipPath}"`);

      await execAsync(command);
      extractedClips.push(clipPath);
    }

    // Step 2: Create concat list file
    const concatList = extractedClips.map(p => `file '${p}'`).join('\n');
    const concatListPath = path.join(tempDir, 'concat.txt');
    await fs.writeFile(concatListPath, concatList);

    // Step 3: Concatenate all clips
    const outputPath = path.join(tempDir, 'final.mp4');
    const concatCommand = [
      FFMPEG_PATH,
      '-f', 'concat',
      '-safe', '0',
      '-i', `"${concatListPath}"`,
      '-c:v', 'libx264',
      '-preset', 'fast',
      '-crf', '23',
      '-c:a', 'aac',
      '-b:a', '128k',
      `"${outputPath}"`
    ].join(' ');

    console.log(`[Conform Multi] Concatenating ${clips.length} clips...`);
    await execAsync(concatCommand);

    // Step 4: Get file stats
    const stats = await fs.stat(outputPath);

    // Step 5: Upload to Supabase Storage
    const supabase = await createClient();
    const fileName = `compilation-${Date.now()}.mp4`;
    const storagePath = `${clips[0].userId}/compilations/${fileName}`;

    console.log(`[Conform Multi] Uploading compilation: ${storagePath}`);
    const fileBuffer = await fs.readFile(outputPath);
    const { error: uploadError } = await supabase.storage
      .from('videos')
      .upload(storagePath, fileBuffer, { contentType: 'video/mp4' });

    if (uploadError) {
      throw new Error(`Upload failed: ${uploadError.message}`);
    }

    // Step 6: Get public URL
    const { data: urlData } = supabase.storage.from('videos').getPublicUrl(storagePath);

    // Cleanup
    await cleanupTempDir(tempDir);

    const totalDuration = clips.reduce((sum, c) => sum + (c.endTime - c.startTime), 0);
    console.log(`[Conform Multi] Complete! Duration: ${totalDuration}s, URL: ${urlData.publicUrl}`);

    return {
      outputUrl: urlData.publicUrl,
      duration: totalDuration,
      fileSize: stats.size,
    };
  } catch (error) {
    if (tempDir) {
      await cleanupTempDir(tempDir);
    }
    throw error;
  }
}
