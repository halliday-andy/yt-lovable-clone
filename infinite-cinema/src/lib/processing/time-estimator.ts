/**
 * Processing Time Estimator
 *
 * Estimates processing time based on video duration
 * Used to show users expected wait times
 */

export interface ProcessingStage {
  name: string;
  estimatedSeconds: number;
  description: string;
}

export interface ProcessingEstimate {
  totalSeconds: number;
  totalMinutes: number;
  stages: ProcessingStage[];
}

/**
 * Calculate processing time estimate for a video
 * Based on video duration (in seconds)
 *
 * Processing stages:
 * 1. Proxy Generation: ~0.5x video duration (FFmpeg encoding)
 * 2. Transcription: ~0.3x video duration (ElevenLabs Scribe)
 * 3. Segmentation: ~30 seconds (Gemini analysis)
 * 4. Atomization: ~1-3 atoms per minute, ~10s per atom
 * 5. Safety Check: ~0.2x atomization time (Gemini Flash)
 * 6. Embedding: ~5s per atom (OpenAI API)
 */
export function estimateProcessingTime(
  videoDurationSeconds: number
): ProcessingEstimate {
  const durationMinutes = videoDurationSeconds / 60;

  // Stage 1: Proxy generation (FFmpeg)
  const proxyTime = videoDurationSeconds * 0.5;

  // Stage 2: Transcription (ElevenLabs Scribe v2)
  const transcriptionTime = videoDurationSeconds * 0.3;

  // Stage 3: Segmentation (Gemini)
  const segmentationTime = 30;

  // Stage 4: Atomization (Gemini)
  // Assume 2 atoms per minute average
  const estimatedAtoms = Math.ceil(durationMinutes * 2);
  const atomizationTime = estimatedAtoms * 10;

  // Stage 5: Safety check (Gemini Flash)
  const safetyTime = atomizationTime * 0.2;

  // Stage 6: Embedding generation (OpenAI)
  const embeddingTime = estimatedAtoms * 5;

  const totalSeconds =
    proxyTime +
    transcriptionTime +
    segmentationTime +
    atomizationTime +
    safetyTime +
    embeddingTime;

  return {
    totalSeconds: Math.round(totalSeconds),
    totalMinutes: Math.round(totalSeconds / 60),
    stages: [
      {
        name: 'Proxy Generation',
        estimatedSeconds: Math.round(proxyTime),
        description: 'Creating 480p proxy for processing',
      },
      {
        name: 'Transcription',
        estimatedSeconds: Math.round(transcriptionTime),
        description: 'Transcribing audio with speaker diarization',
      },
      {
        name: 'Segmentation',
        estimatedSeconds: Math.round(segmentationTime),
        description: 'Breaking video into narrative blocks',
      },
      {
        name: 'Atomization',
        estimatedSeconds: Math.round(atomizationTime),
        description: `Extracting ~${estimatedAtoms} searchable moments`,
      },
      {
        name: 'Safety Check',
        estimatedSeconds: Math.round(safetyTime),
        description: 'Checking for copyright and brand content',
      },
      {
        name: 'Embedding',
        estimatedSeconds: Math.round(embeddingTime),
        description: 'Generating search embeddings',
      },
    ],
  };
}

/**
 * Format seconds into human-readable time
 */
export function formatEstimatedTime(seconds: number): string {
  if (seconds < 60) {
    return `~${seconds} seconds`;
  }

  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;

  if (minutes < 60) {
    return remainingSeconds > 0
      ? `~${minutes}m ${remainingSeconds}s`
      : `~${minutes} minutes`;
  }

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  return remainingMinutes > 0
    ? `~${hours}h ${remainingMinutes}m`
    : `~${hours} hours`;
}

/**
 * Get current stage based on elapsed time
 */
export function getCurrentStage(
  estimate: ProcessingEstimate,
  elapsedSeconds: number
): { stage: ProcessingStage; index: number } | null {
  let cumulativeTime = 0;

  for (let i = 0; i < estimate.stages.length; i++) {
    const stage = estimate.stages[i];
    cumulativeTime += stage.estimatedSeconds;

    if (elapsedSeconds < cumulativeTime) {
      return { stage, index: i };
    }
  }

  // If elapsed time exceeds estimate, return last stage
  return {
    stage: estimate.stages[estimate.stages.length - 1],
    index: estimate.stages.length - 1,
  };
}

/**
 * Calculate progress percentage
 */
export function calculateProgress(
  estimate: ProcessingEstimate,
  elapsedSeconds: number
): number {
  const progress = (elapsedSeconds / estimate.totalSeconds) * 100;
  return Math.min(Math.round(progress), 99); // Cap at 99% until actually complete
}
