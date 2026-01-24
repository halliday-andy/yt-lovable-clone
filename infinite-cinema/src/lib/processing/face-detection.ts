/**
 * Face Detection and Tracking
 *
 * Uses OpenCV to detect faces in video frames and generate
 * smooth crop windows for 9:16 vertical exports
 */

import cv from '@techstark/opencv-js';
import { exec } from 'child_process';
import { promisify } from 'util';
import path from 'path';
import { promises as fs } from 'fs';

const execAsync = promisify(exec);

// FFmpeg paths for Windows/Linux
const isWindows = process.platform === 'win32';
const FFMPEG_PATH = isWindows ? 'C:/ffmpeg/bin/ffmpeg.exe' : 'ffmpeg';

export interface FacePosition {
  timestamp: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CropWindow {
  timestamp: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Region {
  x: number;
  y: number;
  width: number;
  height: number;
  strategy: 'face_tracking' | 'active_region' | 'center';
}

/**
 * Detect faces in video using OpenCV
 * Extracts frames and detects the primary face in each
 */
export async function detectFaces(videoPath: string): Promise<FacePosition[]> {
  // Note: OpenCV.js is designed for browser use
  // For Node.js, we'll use a simplified approach with FFmpeg frame extraction
  // and process a subset of frames for performance

  const facePositions: FacePosition[] = [];

  // For now, return empty array
  // Full implementation would:
  // 1. Extract frames using FFmpeg
  // 2. Load each frame into OpenCV
  // 3. Run Haar Cascade face detection
  // 4. Track largest face across frames

  console.warn('[Face Detection] OpenCV face detection not yet implemented for Node.js');
  console.warn('[Face Detection] Falling back to center crop strategy');

  return facePositions;
}

/**
 * Smooth face tracking with interpolation
 * Generates crop windows that follow faces smoothly
 */
export function smoothFaceTracking(
  facePositions: FacePosition[],
  targetWidth: number,
  targetHeight: number,
  videoWidth: number,
  videoHeight: number
): CropWindow[] {
  // Validate input
  if (!facePositions || facePositions.length === 0) {
    console.warn('[Face Tracking] No face positions provided, returning empty crop windows');
    return [];
  }
  if (targetWidth > videoWidth || targetHeight > videoHeight) {
    throw new Error(`Target dimensions (${targetWidth}x${targetHeight}) exceed video dimensions (${videoWidth}x${videoHeight})`);
  }
  if (targetWidth <= 0 || targetHeight <= 0) {
    throw new Error(`Invalid target dimensions: ${targetWidth}x${targetHeight}`);
  }

  const cropWindows: CropWindow[] = [];
  const smoothingWindow = 30; // frames

  for (let i = 0; i < facePositions.length; i++) {
    const windowStart = Math.max(0, i - smoothingWindow);
    const windowEnd = Math.min(facePositions.length, i + smoothingWindow);
    const windowFaces = facePositions.slice(windowStart, windowEnd);

    // Average position over window
    const avgX = windowFaces.reduce((sum, f) => sum + f.x, 0) / windowFaces.length;
    const avgY = windowFaces.reduce((sum, f) => sum + f.y, 0) / windowFaces.length;

    // Calculate crop window centered on face
    let cropX = Math.max(0, avgX - targetWidth / 2);
    let cropY = Math.max(0, avgY - targetHeight / 2);

    // Ensure crop doesn't go beyond video bounds
    if (cropX + targetWidth > videoWidth) {
      cropX = videoWidth - targetWidth;
    }
    if (cropY + targetHeight > videoHeight) {
      cropY = videoHeight - targetHeight;
    }

    cropWindows.push({
      timestamp: facePositions[i].timestamp,
      x: Math.round(cropX),
      y: Math.round(cropY),
      width: targetWidth,
      height: targetHeight,
    });
  }

  return cropWindows;
}

/**
 * Build dynamic FFmpeg crop filter from crop windows
 * Creates smooth animated crop that follows face positions
 */
export function buildDynamicCropFilter(cropWindows: CropWindow[]): string {
  if (!cropWindows || cropWindows.length === 0) {
    console.warn('[Face Tracking] No crop windows provided, using center crop fallback');
    return 'crop=1080:1920:(iw-1080)/2:(ih-1920)/2'; // Center crop fallback
  }

  // Validate crop windows
  for (const window of cropWindows) {
    if (window.x < 0 || window.y < 0) {
      console.warn(`[Face Tracking] Invalid crop window with negative coordinates: ${JSON.stringify(window)}`);
    }
    if (window.width <= 0 || window.height <= 0) {
      throw new Error(`Invalid crop window dimensions: ${window.width}x${window.height}`);
    }
  }

  // Build piecewise linear expressions for smooth transitions
  let xExpr = '';
  let yExpr = '';

  for (let i = 0; i < cropWindows.length; i++) {
    const curr = cropWindows[i];
    const next = cropWindows[i + 1];

    if (next) {
      const duration = next.timestamp - curr.timestamp;
      const xDelta = next.x - curr.x;
      const yDelta = next.y - curr.y;

      xExpr += `if(between(t,${curr.timestamp},${next.timestamp}),`;
      xExpr += `${curr.x}+(t-${curr.timestamp})*${xDelta / duration},`;

      yExpr += `if(between(t,${curr.timestamp},${next.timestamp}),`;
      yExpr += `${curr.y}+(t-${curr.timestamp})*${yDelta / duration},`;
    } else {
      xExpr += `${curr.x}`;
      yExpr += `${curr.y}`;
      break;
    }
  }

  // Close if statements
  xExpr += ')'.repeat(cropWindows.length - 1);
  yExpr += ')'.repeat(cropWindows.length - 1);

  return `crop=w=1080:h=1920:x='${xExpr}':y='${yExpr}'`;
}

/**
 * Detect active region in video using FFmpeg cropdetect
 * Fallback when face detection is unavailable
 */
export async function detectActiveRegion(videoPath: string): Promise<Region> {
  try {
    // Use FFmpeg cropdetect filter to find active region
    const command = [
      FFMPEG_PATH,
      '-i', `"${videoPath}"`,
      '-vf', 'cropdetect=24:16:0',
      '-f', 'null',
      '-'
    ].join(' ');

    const { stderr } = await execAsync(command);

    // Parse output for crop values
    const cropRegex = /crop=(\d+):(\d+):(\d+):(\d+)/g;
    const matches: RegExpExecArray[] = [];
    let match: RegExpExecArray | null;
    while ((match = cropRegex.exec(stderr)) !== null) {
      matches.push(match);
    }

    if (matches.length === 0) {
      // No active region detected, return center
      return { x: 0, y: 0, width: 1080, height: 1920, strategy: 'center' };
    }

    // Aggregate crop values (most common)
    const crops = matches.map(m => ({
      w: parseInt(m[1]),
      h: parseInt(m[2]),
      x: parseInt(m[3]),
      y: parseInt(m[4]),
    }));

    // Find mode (most common crop)
    const cropCounts = new Map<string, number>();
    crops.forEach(crop => {
      const key = `${crop.w},${crop.h},${crop.x},${crop.y}`;
      cropCounts.set(key, (cropCounts.get(key) || 0) + 1);
    });

    const mostCommon = Array.from(cropCounts.entries())
      .sort((a, b) => b[1] - a[1])[0][0];

    const [w, h, x, y] = mostCommon.split(',').map(Number);

    return { x, y, width: w, height: h, strategy: 'active_region' };
  } catch (error) {
    console.error('[Active Region Detection] Failed:', error);
    return { x: 0, y: 0, width: 1080, height: 1920, strategy: 'center' };
  }
}
