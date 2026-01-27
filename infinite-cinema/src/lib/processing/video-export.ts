import { createReadStream, createWriteStream, promises as fs } from 'fs';
import { join } from 'path';
import { spawn } from 'child_process';
import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import type { AspectRatio } from '@/lib/types/projects';
import type { CaptionMode, CaptionStyle } from '@/components/project/CaptionControls';

const s3Client = new S3Client({
  region: process.env.AWS_REGION || 'us-east-1',
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
  },
});

const TEMP_DIR = join(process.cwd(), 'tmp', 'exports');
const BUCKET_NAME = process.env.AWS_S3_BUCKET || '';

interface ClipSegment {
  s3_key: string;
  start_time: number;
  end_time: number;
  trim_start?: number;
  trim_end?: number;
  transcript_excerpt?: string;
  crop_offset_x?: number;  // Face-aware crop offset (-100 to 100)
  crop_offset_y?: number;  // Face-aware crop offset (-100 to 100)
}

interface ExportOptions {
  clips: ClipSegment[];
  aspectRatio: AspectRatio;
  captionMode: CaptionMode;
  captionStyle: CaptionStyle;
  outputPath: string;
  defaultCropOffsetX?: number;  // Default offset if clip doesn't have one
  defaultCropOffsetY?: number;
  crf?: number;                 // Quality setting (18=high, 23=medium, 28=low)
}

/**
 * Download a video segment from S3 to local temp file
 */
async function downloadFromS3(s3Key: string, localPath: string): Promise<void> {
  console.log(`[Export S3] Downloading: ${s3Key} from bucket: ${BUCKET_NAME}`);

  if (!BUCKET_NAME) {
    throw new Error('AWS_S3_BUCKET environment variable not set');
  }

  const command = new GetObjectCommand({
    Bucket: BUCKET_NAME,
    Key: s3Key,
  });

  try {
    const response = await s3Client.send(command);
    const writeStream = createWriteStream(localPath);

    if (!response.Body) {
      throw new Error('No body in S3 response');
    }

    // Cast Body to NodeJS.ReadableStream
    const body = response.Body as NodeJS.ReadableStream;

    return new Promise((resolve, reject) => {
      body.pipe(writeStream);
      body.on('error', (err) => {
        console.error('[Export S3] Stream error:', err);
        reject(err);
      });
      writeStream.on('finish', () => {
        console.log(`[Export S3] Download complete: ${localPath}`);
        resolve();
      });
      writeStream.on('error', (err) => {
        console.error('[Export S3] Write error:', err);
        reject(err);
      });
    });
  } catch (error: any) {
    console.error('[Export S3] Failed to download:', error.message);
    throw new Error(`S3 download failed for ${s3Key}: ${error.message}`);
  }
}

/**
 * Extract a specific time range from a video using FFmpeg
 */
async function extractClipSegment(
  inputPath: string,
  outputPath: string,
  startTime: number,
  duration: number
): Promise<void> {
  console.log(`[Export FFmpeg] Extracting segment: ${startTime}s for ${duration}s from ${inputPath}`);

  return new Promise((resolve, reject) => {
    const args = [
      '-i', inputPath,
      '-ss', startTime.toString(),
      '-t', duration.toString(),
      '-c:v', 'libx264',
      '-c:a', 'aac',
      '-y', // Overwrite output file
      outputPath,
    ];

    const ffmpeg = spawn('ffmpeg', args);

    let stderr = '';
    ffmpeg.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    ffmpeg.on('error', (err) => {
      console.error('[Export FFmpeg] Spawn error:', err);
      reject(new Error(`FFmpeg failed to start: ${err.message}`));
    });

    ffmpeg.on('close', (code) => {
      if (code !== 0) {
        console.error('[Export FFmpeg] Extract failed:', stderr.slice(-500));
        reject(new Error(`FFmpeg extract failed with code ${code}`));
      } else {
        console.log(`[Export FFmpeg] Extracted to: ${outputPath}`);
        resolve();
      }
    });
  });
}

/**
 * Get FFmpeg filter for aspect ratio conversion
 * @param aspectRatio Target aspect ratio
 * @param cropOffsetX Horizontal crop offset (-100 to 100) for face-aware cropping
 * @param cropOffsetY Vertical crop offset (-100 to 100) for face-aware cropping
 */
function getAspectRatioFilter(
  aspectRatio: AspectRatio,
  cropOffsetX: number = 0,
  cropOffsetY: number = 0
): string {
  // Convert offset percentage to position adjustment
  // offset -100 = far left/top, 0 = center, +100 = far right/bottom
  const offsetFactorX = cropOffsetX / 100;
  const offsetFactorY = cropOffsetY / 100;

  switch (aspectRatio) {
    case '9:16':
      // Vertical: crop to 9:16 with face-aware horizontal offset
      // Scale to fit height, then crop width with offset
      // X position: center + offset adjustment
      // (iw-ow)/2 is center, we shift by offsetFactorX * (iw-ow)/2
      const xExpr916 = `(iw-ow)/2*(1+${offsetFactorX})`;
      return `scale=-1:1920,crop=1080:1920:${xExpr916}:0`;

    case '1:1':
      // Square: crop to 1:1 with face-aware offset
      // X position adjusted horizontally
      const xExpr11 = `(iw-ow)/2*(1+${offsetFactorX})`;
      const yExpr11 = `(ih-oh)/2*(1+${offsetFactorY})`;
      return `scale=1080:1080:force_original_aspect_ratio=increase,crop=1080:1080:${xExpr11}:${yExpr11}`;

    case '16:9':
    default:
      // Landscape: maintain 16:9 (no crop needed, just scale/pad)
      return 'scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2';
  }
}

/**
 * Get FFmpeg subtitle filter for caption burn-in
 */
function getCaptionFilter(style: CaptionStyle, srtPath: string): string {
  const escapedPath = srtPath.replace(/\\/g, '/').replace(/:/g, '\\:');

  switch (style) {
    case 'bold':
      // TikTok style: Large yellow text with black outline
      return `subtitles='${escapedPath}':force_style='FontSize=48,PrimaryColour=&H00FFFF,OutlineColour=&H000000,Outline=3,Bold=1,Alignment=2'`;
    case 'minimal':
      // Minimal style: Small white text, no background
      return `subtitles='${escapedPath}':force_style='FontSize=16,PrimaryColour=&HFFFFFF,Outline=0,Alignment=2'`;
    case 'clean':
    default:
      // YouTube style: White text on black background
      return `subtitles='${escapedPath}':force_style='FontSize=24,PrimaryColour=&HFFFFFF,BackColour=&H80000000,Outline=1,Alignment=2'`;
  }
}

/**
 * Generate SRT subtitle file from transcript segments
 */
async function generateSRTFile(clips: ClipSegment[], outputPath: string): Promise<void> {
  let srtContent = '';
  let index = 1;
  let cumulativeTime = 0;

  for (const clip of clips) {
    if (!clip.transcript_excerpt) continue;

    const duration = (clip.trim_end || clip.end_time) - (clip.trim_start || clip.start_time);

    // Format: HH:MM:SS,mmm
    const formatSRTTime = (seconds: number): string => {
      const hours = Math.floor(seconds / 3600);
      const minutes = Math.floor((seconds % 3600) / 60);
      const secs = Math.floor(seconds % 60);
      const millis = Math.floor((seconds % 1) * 1000);
      return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')},${millis.toString().padStart(3, '0')}`;
    };

    const startTimeSRT = formatSRTTime(cumulativeTime);
    const endTimeSRT = formatSRTTime(cumulativeTime + duration);

    srtContent += `${index}\n${startTimeSRT} --> ${endTimeSRT}\n${clip.transcript_excerpt}\n\n`;

    index++;
    cumulativeTime += duration;
  }

  await fs.writeFile(outputPath, srtContent, 'utf-8');
}

/**
 * Concatenate multiple video clips into a single output
 * @param clipPaths Array of paths to clip files
 * @param outputPath Output file path
 * @param aspectRatio Target aspect ratio
 * @param captionMode Caption mode
 * @param captionStyle Caption style
 * @param srtPath Path to SRT file (if captions enabled)
 * @param cropOffsets Per-clip crop offsets for face-aware cropping
 * @param crf Quality setting (lower = better, default 23)
 */
async function concatenateClips(
  clipPaths: string[],
  outputPath: string,
  aspectRatio: AspectRatio,
  captionMode: CaptionMode,
  captionStyle: CaptionStyle,
  srtPath?: string,
  cropOffsets?: Array<{ x: number; y: number }>,
  crf: number = 23
): Promise<void> {
  return new Promise((resolve, reject) => {
    let filterComplex = '';

    // Apply aspect ratio to each clip with individual crop offsets
    const filterParts: string[] = [];
    clipPaths.forEach((_, i) => {
      // Get crop offset for this clip (default to center if not specified)
      const offset = cropOffsets?.[i] || { x: 0, y: 0 };
      const aspectFilter = getAspectRatioFilter(aspectRatio, offset.x, offset.y);

      filterParts.push(`[${i}:v]${aspectFilter}[v${i}]`);
      // Use aresample to handle potential audio format differences
      filterParts.push(`[${i}:a]aresample=async=1:first_pts=0[a${i}]`);
    });

    const videoInputs = clipPaths.map((_, i) => `[v${i}]`).join('');
    const audioInputs = clipPaths.map((_, i) => `[a${i}]`).join('');
    filterParts.push(`${videoInputs}concat=n=${clipPaths.length}:v=1:a=0[vout]`);
    filterParts.push(`${audioInputs}concat=n=${clipPaths.length}:v=0:a=1[aout]`);

    filterComplex = filterParts.join(';');

    // Add caption filter if burned-in mode
    if (captionMode === 'burned' && srtPath) {
      filterComplex += `;[vout]${getCaptionFilter(captionStyle, srtPath)}[vfinal]`;
    } else {
      filterComplex += `;[vout]null[vfinal]`;
    }

    const args = [
      ...clipPaths.flatMap(path => ['-i', path]),
      '-filter_complex', filterComplex,
      '-map', '[vfinal]',
      '-map', '[aout]',
      '-c:v', 'libx264',
      '-preset', 'medium',
      '-crf', crf.toString(),
      '-c:a', 'aac',
      '-b:a', '128k',
      '-y',
      outputPath,
    ];

    console.log('[FFmpeg Export] Running:', 'ffmpeg', args.join(' '));

    const ffmpeg = spawn('ffmpeg', args);

    let stderr = '';
    ffmpeg.stderr.on('data', (data) => {
      stderr += data.toString();
      // Log progress
      const progressMatch = stderr.match(/time=(\d+:\d+:\d+\.\d+)/);
      if (progressMatch) {
        console.log('[FFmpeg Export] Progress:', progressMatch[1]);
      }
    });

    ffmpeg.on('error', (err) => {
      console.error('[FFmpeg Export] Spawn error:', err);
      reject(new Error(`FFmpeg failed to start: ${err.message}`));
    });

    ffmpeg.on('close', (code) => {
      if (code !== 0) {
        console.error('[FFmpeg Export] Error (last 1000 chars):', stderr.slice(-1000));
        reject(new Error(`FFmpeg concatenation failed with code ${code}: ${stderr.slice(-200)}`));
      } else {
        console.log('[FFmpeg Export] Success!');
        resolve();
      }
    });
  });
}

/**
 * Export project as single video file
 *
 * Process:
 * 1. Download all clip segments from S3
 * 2. Extract trimmed portions
 * 3. Apply aspect ratio conversion
 * 4. Add captions if enabled
 * 5. Concatenate into single file
 * 6. Clean up temp files
 */
export async function exportProject(options: ExportOptions): Promise<void> {
  const { clips, aspectRatio, captionMode, captionStyle, outputPath, crf = 23 } = options;

  // Ensure temp directory exists
  await fs.mkdir(TEMP_DIR, { recursive: true });

  const timestamp = Date.now();
  const tempFiles: string[] = [];

  try {
    console.log(`[Export] Starting export of ${clips.length} clips`);

    // Step 1: Download and extract each clip segment
    const processedClipPaths: string[] = [];

    for (let i = 0; i < clips.length; i++) {
      const clip = clips[i];
      const masterPath = join(TEMP_DIR, `${timestamp}_master_${i}.mp4`);
      const segmentPath = join(TEMP_DIR, `${timestamp}_segment_${i}.mp4`);

      tempFiles.push(masterPath, segmentPath);

      // Download from S3
      console.log(`[Export] Downloading clip ${i + 1}/${clips.length} from S3...`);
      await downloadFromS3(clip.s3_key, masterPath);

      // Extract trimmed segment
      const startTime = clip.trim_start ?? clip.start_time;
      const endTime = clip.trim_end ?? clip.end_time;
      const duration = endTime - startTime;

      console.log(`[Export] Extracting segment: ${startTime}s - ${endTime}s (${duration}s)`);
      await extractClipSegment(masterPath, segmentPath, startTime, duration);

      processedClipPaths.push(segmentPath);
    }

    // Step 2: Generate SRT file if captions enabled
    let srtPath: string | undefined;
    if (captionMode === 'burned') {
      srtPath = join(TEMP_DIR, `${timestamp}_captions.srt`);
      tempFiles.push(srtPath);
      console.log('[Export] Generating SRT file...');
      await generateSRTFile(clips, srtPath);
    }

    // Step 3: Collect crop offsets for each clip
    const cropOffsets = clips.map((clip) => ({
      x: clip.crop_offset_x ?? options.defaultCropOffsetX ?? 0,
      y: clip.crop_offset_y ?? options.defaultCropOffsetY ?? 0,
    }));

    // Step 4: Concatenate all clips with aspect ratio, captions, and face-aware cropping
    console.log(`[Export] Concatenating clips with CRF=${crf}...`);
    await concatenateClips(
      processedClipPaths,
      outputPath,
      aspectRatio,
      captionMode,
      captionStyle,
      srtPath,
      cropOffsets,
      crf
    );

    console.log('[Export] Export complete:', outputPath);
  } catch (error) {
    console.error('[Export] Error:', error);
    throw error;
  } finally {
    // Cleanup temp files
    console.log('[Export] Cleaning up temp files...');
    for (const file of tempFiles) {
      try {
        await fs.unlink(file);
      } catch {
        // Ignore cleanup errors
      }
    }
  }
}

/**
 * Export project in multiple aspect ratios simultaneously
 */
export async function exportProjectBatch(
  clips: ClipSegment[],
  captionMode: CaptionMode,
  captionStyle: CaptionStyle,
  baseOutputPath: string
): Promise<{ '16:9': string; '9:16': string; '1:1': string }> {
  const ratios: AspectRatio[] = ['16:9', '9:16', '1:1'];
  const outputs: Record<string, string> = {};

  // Export all formats in parallel
  await Promise.all(
    ratios.map(async (ratio) => {
      const suffix = ratio.replace(':', 'x');
      const outputPath = baseOutputPath.replace('.mp4', `_${suffix}.mp4`);

      await exportProject({
        clips,
        aspectRatio: ratio,
        captionMode,
        captionStyle,
        outputPath,
      });

      outputs[ratio] = outputPath;
    })
  );

  return outputs as { '16:9': string; '9:16': string; '1:1': string };
}
