/**
 * Timestamp Diagnostic Tool
 * Investigates timing differences between video and MP3 conversion
 *
 * Usage: npx ts-node scripts/diagnose-timestamps.ts <video-file-path>
 */

import { spawn } from 'child_process';
import { promises as fs } from 'fs';
import path from 'path';
import os from 'os';

const isWindows = process.platform === 'win32';
const FFPROBE_PATH = isWindows ? 'C:/ffmpeg/bin/ffprobe.exe' : 'ffprobe';
const FFMPEG_PATH = isWindows ? 'C:/ffmpeg/bin/ffmpeg.exe' : 'ffmpeg';

interface StreamInfo {
  codec_type: string;
  codec_name: string;
  start_time?: string;
  start_pts?: number;
  duration?: string;
  time_base?: string;
}

interface FormatInfo {
  filename: string;
  format_name: string;
  duration: string;
  start_time?: string;
  size: string;
}

interface ProbeResult {
  streams: StreamInfo[];
  format: FormatInfo;
}

/**
 * Run ffprobe on a file and get detailed metadata
 */
async function probeFile(filePath: string): Promise<ProbeResult> {
  return new Promise((resolve, reject) => {
    const ffprobe = spawn(FFPROBE_PATH, [
      '-v', 'quiet',
      '-print_format', 'json',
      '-show_format',
      '-show_streams',
      '-show_entries', 'stream=codec_type,codec_name,start_time,start_pts,duration,time_base:format=filename,format_name,duration,start_time,size',
      filePath,
    ]);

    let stdout = '';
    let stderr = '';

    ffprobe.stdout.on('data', (data) => {
      stdout += data.toString();
    });

    ffprobe.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    ffprobe.on('error', (error) => {
      reject(new Error(`FFprobe error: ${error.message}`));
    });

    ffprobe.on('close', (code) => {
      if (code !== 0) {
        reject(new Error(`FFprobe exited with code ${code}\nStderr: ${stderr}`));
        return;
      }

      try {
        const data = JSON.parse(stdout);
        resolve(data);
      } catch (error) {
        reject(new Error(`Failed to parse FFprobe output: ${error instanceof Error ? error.message : 'Unknown error'}`));
      }
    });
  });
}

/**
 * Convert video to MP3 using the same command as production
 */
async function convertToMP3(inputPath: string, outputPath: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const args = [
      '-i', inputPath,
      '-vn', // No video
      '-acodec', 'libmp3lame',
      '-b:a', '128k',
      '-ar', '44100',
      '-y', // Overwrite
      outputPath,
    ];

    const ffmpeg = spawn(FFMPEG_PATH, args);
    let stderr = '';

    ffmpeg.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    ffmpeg.on('error', (error) => {
      reject(new Error(`FFmpeg error: ${error.message}`));
    });

    ffmpeg.on('close', (code) => {
      if (code !== 0) {
        reject(new Error(`FFmpeg exited with code ${code}\nStderr: ${stderr}`));
      } else {
        resolve();
      }
    });
  });
}

/**
 * Format time in seconds to HH:MM:SS.mmm
 */
function formatTime(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toFixed(3).padStart(6, '0')}`;
}

/**
 * Main diagnostic function
 */
async function diagnose(videoPath: string) {
  console.log('='.repeat(80));
  console.log('TIMESTAMP DIAGNOSTIC TOOL');
  console.log('='.repeat(80));
  console.log();

  // Check if file exists
  try {
    await fs.access(videoPath);
  } catch (error) {
    console.error(`❌ Error: File not found: ${videoPath}`);
    process.exit(1);
  }

  console.log(`📹 Analyzing video: ${path.basename(videoPath)}`);
  console.log();

  // Probe original video
  console.log('🔍 STEP 1: Probing original video file...');
  const videoProbe = await probeFile(videoPath);

  const videoStream = videoProbe.streams.find(s => s.codec_type === 'video');
  const audioStream = videoProbe.streams.find(s => s.codec_type === 'audio');

  console.log('\n📊 VIDEO STREAM METADATA:');
  console.log(`   Codec: ${videoStream?.codec_name || 'N/A'}`);
  console.log(`   Start Time: ${videoStream?.start_time || '0.000000'} seconds`);
  console.log(`   Start PTS: ${videoStream?.start_pts || 0}`);
  console.log(`   Time Base: ${videoStream?.time_base || 'N/A'}`);
  console.log(`   Duration: ${videoStream?.duration || 'N/A'} seconds`);

  console.log('\n🔊 AUDIO STREAM METADATA:');
  console.log(`   Codec: ${audioStream?.codec_name || 'N/A'}`);
  console.log(`   Start Time: ${audioStream?.start_time || '0.000000'} seconds`);
  console.log(`   Start PTS: ${audioStream?.start_pts || 0}`);
  console.log(`   Time Base: ${audioStream?.time_base || 'N/A'}`);
  console.log(`   Duration: ${audioStream?.duration || 'N/A'} seconds`);

  console.log('\n📦 CONTAINER FORMAT:');
  console.log(`   Format: ${videoProbe.format.format_name}`);
  console.log(`   Start Time: ${videoProbe.format.start_time || '0.000000'} seconds`);
  console.log(`   Duration: ${videoProbe.format.duration} seconds`);
  console.log(`   Size: ${(parseInt(videoProbe.format.size) / 1024 / 1024).toFixed(2)} MB`);

  // Calculate potential offset
  const videoStartTime = parseFloat(videoStream?.start_time || '0');
  const audioStartTime = parseFloat(audioStream?.start_time || '0');
  const formatStartTime = parseFloat(videoProbe.format.start_time || '0');

  console.log('\n⚠️  POTENTIAL TIMING ISSUES:');
  if (videoStartTime !== 0) {
    console.log(`   ⚠️  Video stream has non-zero start_time: ${videoStartTime}s`);
  }
  if (audioStartTime !== 0) {
    console.log(`   ⚠️  Audio stream has non-zero start_time: ${audioStartTime}s`);
  }
  if (formatStartTime !== 0) {
    console.log(`   ⚠️  Container has non-zero start_time: ${formatStartTime}s`);
  }
  if (videoStartTime === 0 && audioStartTime === 0 && formatStartTime === 0) {
    console.log(`   ✅ All streams start at 0:00:00.000`);
  }

  // Create temp directory
  const tempDir = path.join(os.tmpdir(), `timestamp-diag-${Date.now()}`);
  await fs.mkdir(tempDir, { recursive: true });

  try {
    // Convert to MP3
    console.log('\n🔄 STEP 2: Converting to MP3 (same as production)...');
    const mp3Path = path.join(tempDir, 'audio.mp3');
    await convertToMP3(videoPath, mp3Path);
    console.log(`   ✅ MP3 created: ${path.basename(mp3Path)}`);

    // Probe MP3
    console.log('\n🔍 STEP 3: Probing MP3 file...');
    const mp3Probe = await probeFile(mp3Path);
    const mp3Stream = mp3Probe.streams.find(s => s.codec_type === 'audio');

    console.log('\n🔊 MP3 STREAM METADATA:');
    console.log(`   Codec: ${mp3Stream?.codec_name || 'N/A'}`);
    console.log(`   Start Time: ${mp3Stream?.start_time || '0.000000'} seconds`);
    console.log(`   Start PTS: ${mp3Stream?.start_pts || 0}`);
    console.log(`   Time Base: ${mp3Stream?.time_base || 'N/A'}`);
    console.log(`   Duration: ${mp3Stream?.duration || 'N/A'} seconds`);

    console.log('\n📦 MP3 FORMAT:');
    console.log(`   Format: ${mp3Probe.format.format_name}`);
    console.log(`   Start Time: ${mp3Probe.format.start_time || '0.000000'} seconds`);
    console.log(`   Duration: ${mp3Probe.format.duration} seconds`);
    console.log(`   Size: ${(parseInt(mp3Probe.format.size) / 1024 / 1024).toFixed(2)} MB`);

    const mp3StartTime = parseFloat(mp3Stream?.start_time || '0');
    const mp3FormatStartTime = parseFloat(mp3Probe.format.start_time || '0');

    console.log('\n🔢 TIMESTAMP OFFSET ANALYSIS:');

    // Calculate various potential offsets
    const videoAudioOffset = videoStartTime - audioStartTime;
    const mp3VideoOffset = videoStartTime - mp3StartTime;
    const mp3AudioOffset = audioStartTime - mp3StartTime;

    console.log(`   Video Start Time:     ${formatTime(videoStartTime)}`);
    console.log(`   Audio Start Time:     ${formatTime(audioStartTime)}`);
    console.log(`   MP3 Start Time:       ${formatTime(mp3StartTime)}`);
    console.log();
    console.log(`   Offset (Video - Audio):     ${videoAudioOffset.toFixed(3)}s`);
    console.log(`   Offset (Video - MP3):       ${mp3VideoOffset.toFixed(3)}s`);
    console.log(`   Offset (Audio - MP3):       ${mp3AudioOffset.toFixed(3)}s`);

    console.log('\n💡 DIAGNOSIS:');

    if (Math.abs(mp3VideoOffset) > 0.1) {
      console.log(`   🔴 ISSUE FOUND: MP3 timestamps are offset by ${mp3VideoOffset.toFixed(3)}s from video`);
      console.log(`   📝 Recommendation: Add ${mp3VideoOffset.toFixed(3)}s to all ElevenLabs timestamps`);
      console.log(`   📝 Or use this FFmpeg command to fix MP3 conversion:`);
      console.log(`      ffmpeg -ss ${videoStartTime} -i input.mp4 -vn -acodec libmp3lame -b:a 128k output.mp3`);
    } else if (Math.abs(mp3AudioOffset) > 0.1) {
      console.log(`   🔴 ISSUE FOUND: MP3 timestamps are offset by ${mp3AudioOffset.toFixed(3)}s from audio`);
      console.log(`   📝 Recommendation: Add ${mp3AudioOffset.toFixed(3)}s to all ElevenLabs timestamps`);
    } else {
      console.log(`   ✅ No significant timing offset detected (< 0.1s)`);
      console.log(`   📝 The 30-90s issue may be caused by a different factor:`);
      console.log(`      - ElevenLabs timestamp format interpretation`);
      console.log(`      - Gemini atomization timestamp calculation`);
      console.log(`      - Browser video player seeking behavior`);
    }

    // Check if this is a known problematic offset
    if (Math.abs(mp3VideoOffset - 90) < 5) {
      console.log(`   🎯 MATCHED KNOWN ISSUE: ~90 second offset (Glühwein clip)`);
    } else if (Math.abs(mp3VideoOffset - 30) < 5) {
      console.log(`   🎯 MATCHED KNOWN ISSUE: ~30 second offset (Generic clip)`);
    }

  } finally {
    // Cleanup
    console.log('\n🧹 Cleaning up temporary files...');
    await fs.rm(tempDir, { recursive: true, force: true });
  }

  console.log('\n' + '='.repeat(80));
  console.log('✅ DIAGNOSTIC COMPLETE');
  console.log('='.repeat(80));
}

// Run diagnostic
const videoPath = process.argv[2];

if (!videoPath) {
  console.error('Usage: npx ts-node scripts/diagnose-timestamps.ts <video-file-path>');
  process.exit(1);
}

diagnose(videoPath)
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('\n❌ Error:', error.message);
    process.exit(1);
  });
