import { spawn } from 'child_process';
import { promises as fs } from 'fs';
import path from 'path';
import os from 'os';

// Helper to get FFmpeg/FFprobe paths
const isWindows = process.platform === 'win32';
const FFMPEG_PATH = isWindows ? 'C:/ffmpeg/bin/ffmpeg.exe' : 'ffmpeg';
const FFPROBE_PATH = isWindows ? 'C:/ffmpeg/bin/ffprobe.exe' : 'ffprobe';

export interface FFmpegProgress {
  frames: number;
  fps: number;
  time: string;
  bitrate: string;
  progress: number; // 0-100
}

export interface FFmpegOptions {
  onProgress?: (progress: FFmpegProgress) => void;
  onError?: (error: string) => void;
}

/**
 * Execute FFmpeg command with progress tracking
 * @param args FFmpeg arguments
 * @param options Progress and error callbacks
 * @returns Promise that resolves when FFmpeg completes
 */
export async function executeFFmpeg(
  args: string[],
  options: FFmpegOptions = {}
): Promise<void> {
  return new Promise((resolve, reject) => {
    const ffmpeg = spawn(FFMPEG_PATH, args);

    let stderrData = '';

    ffmpeg.stderr.on('data', (data: Buffer) => {
      const text = data.toString();
      stderrData += text;

      // Parse progress from FFmpeg stderr output
      if (options.onProgress) {
        const progressMatch = text.match(/time=(\d+:\d+:\d+\.\d+)/);
        const fpsMatch = text.match(/fps=\s*(\d+\.?\d*)/);
        const bitrateMatch = text.match(/bitrate=\s*(\S+)/);

        if (progressMatch) {
          const progress: FFmpegProgress = {
            frames: 0,
            fps: fpsMatch ? parseFloat(fpsMatch[1]) : 0,
            time: progressMatch[1],
            bitrate: bitrateMatch ? bitrateMatch[1] : '0',
            progress: 0, // This would need duration to calculate percentage
          };
          options.onProgress(progress);
        }
      }
    });

    ffmpeg.on('error', (error) => {
      if (options.onError) {
        options.onError(error.message);
      }
      reject(new Error(`FFmpeg spawn error: ${error.message}`));
    });

    ffmpeg.on('close', (code) => {
      if (code === 0) {
        resolve();
      } else {
        const errorMessage = `FFmpeg exited with code ${code}\n${stderrData}`;
        if (options.onError) {
          options.onError(errorMessage);
        }
        reject(new Error(errorMessage));
      }
    });
  });
}

/**
 * Generate 480p proxy video from master
 * Command: ffmpeg -i input.mp4 -vf scale=-2:480 -c:v libx264 -crf 23 -preset fast -c:a aac -b:a 128k proxy.mp4
 *
 * @param inputPath Path to master video file
 * @param outputPath Path to save proxy video
 * @param options Progress and error callbacks
 */
export async function generateProxy(
  inputPath: string,
  outputPath: string,
  options: FFmpegOptions = {}
): Promise<void> {
  const args = [
    '-i', inputPath,
    '-vf', 'scale=-2:480',
    '-c:v', 'libx264',
    '-crf', '23',
    '-preset', 'fast',
    '-c:a', 'aac',
    '-b:a', '128k',
    '-y', // Overwrite output file
    outputPath,
  ];

  await executeFFmpeg(args, options);
}

/**
 * Extract video metadata using FFprobe
 * @param videoPath Path to video file
 * @returns Video metadata including start_time offsets
 */
export async function getVideoMetadata(videoPath: string): Promise<{
  duration: number;
  width: number;
  height: number;
  codec: string;
  fileSize: number;
  videoStartTime: number;
  audioStartTime: number;
  formatStartTime: number;
}> {
  return new Promise((resolve, reject) => {
    const ffprobe = spawn(FFPROBE_PATH, [
      '-v', 'quiet',
      '-print_format', 'json',
      '-show_format',
      '-show_streams',
      videoPath,
    ]);

    let stdout = '';
    ffprobe.stdout.on('data', (data) => {
      stdout += data.toString();
    });

    ffprobe.on('error', (error) => {
      reject(new Error(`FFprobe error: ${error.message}`));
    });

    ffprobe.on('close', async (code) => {
      if (code !== 0) {
        reject(new Error(`FFprobe exited with code ${code}`));
        return;
      }

      try {
        const data = JSON.parse(stdout);
        const videoStream = data.streams.find((s: { codec_type: string }) => s.codec_type === 'video');
        const audioStream = data.streams.find((s: { codec_type: string }) => s.codec_type === 'audio');

        if (!videoStream) {
          reject(new Error('No video stream found'));
          return;
        }

        const stats = await fs.stat(videoPath);

        // Extract start_time from streams and format
        const videoStartTime = parseFloat(videoStream.start_time || '0');
        const audioStartTime = parseFloat(audioStream?.start_time || '0');
        const formatStartTime = parseFloat(data.format.start_time || '0');

        resolve({
          duration: parseFloat(data.format.duration) || 0,
          width: videoStream.width || 0,
          height: videoStream.height || 0,
          codec: videoStream.codec_name || 'unknown',
          fileSize: stats.size,
          videoStartTime,
          audioStartTime,
          formatStartTime,
        });
      } catch (error) {
        reject(new Error(`Failed to parse FFprobe output: ${error instanceof Error ? error.message : 'Unknown error'}`));
      }
    });
  });
}

/**
 * Extract a clip from video file
 * @param inputPath Source video
 * @param outputPath Destination file
 * @param startTime Start time in seconds
 * @param duration Duration in seconds
 * @param options Progress and error callbacks
 */
export async function extractClip(
  inputPath: string,
  outputPath: string,
  startTime: number,
  duration: number,
  options: FFmpegOptions = {}
): Promise<void> {
  const args = [
    '-ss', startTime.toString(),
    '-i', inputPath,
    '-t', duration.toString(),
    '-c:v', 'libx264',
    '-c:a', 'aac',
    '-y',
    outputPath,
  ];

  await executeFFmpeg(args, options);
}

/**
 * Create a temporary directory for processing
 */
export async function createTempDir(prefix: string = 'video-processing'): Promise<string> {
  const tempDir = path.join(os.tmpdir(), `${prefix}-${Date.now()}`);
  await fs.mkdir(tempDir, { recursive: true });
  return tempDir;
}

/**
 * Clean up temporary directory
 */
export async function cleanupTempDir(dirPath: string): Promise<void> {
  try {
    await fs.rm(dirPath, { recursive: true, force: true });
  } catch (error) {
    console.error(`Failed to cleanup temp directory ${dirPath}:`, error);
  }
}

/**
 * Convert video to MP3 audio for transcription
 * Command: ffmpeg -i input.mp4 -vn -acodec libmp3lame -b:a 128k -ar 44100 output.mp3
 * Reduces file size by ~90% while maintaining audio quality for transcription
 *
 * @param inputPath Path to video file
 * @param outputPath Path to save MP3 file
 * @param options Progress and error callbacks
 */
export async function convertToMP3(
  inputPath: string,
  outputPath: string,
  options: FFmpegOptions = {}
): Promise<void> {
  const args = [
    '-i', inputPath,
    '-vn', // No video
    '-acodec', 'libmp3lame',
    '-b:a', '128k', // 128 kbps audio bitrate
    '-ar', '44100', // 44.1 kHz sample rate
    '-y', // Overwrite output file
    outputPath,
  ];

  await executeFFmpeg(args, options);
}

/**
 * Check if FFmpeg is available
 */
export async function checkFFmpegAvailable(): Promise<boolean> {
  return new Promise((resolve) => {
    const ffmpeg = spawn('ffmpeg', ['-version']);

    ffmpeg.on('error', () => {
      resolve(false);
    });

    ffmpeg.on('close', (code) => {
      resolve(code === 0);
    });
  });
}
