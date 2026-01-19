import { describe, it, expect } from 'vitest';
import {
  estimateProcessingTime,
  formatEstimatedTime,
  getCurrentStage,
  calculateProgress,
} from './time-estimator';

describe('time-estimator', () => {
  describe('estimateProcessingTime', () => {
    it('should calculate correct estimates for a 5-minute video', () => {
      const result = estimateProcessingTime(300); // 5 minutes = 300 seconds

      // Total should be sum of all stages
      const expectedTotal =
        150 + // proxy: 0.5x = 150s
        90 + // transcription: 0.3x = 90s
        30 + // segmentation: 30s fixed
        100 + // atomization: 10 atoms × 10s = 100s
        20 + // safety: 0.2 × 100s = 20s
        50; // embeddings: 10 atoms × 5s = 50s

      expect(result.totalSeconds).toBe(expectedTotal);
      expect(result.totalMinutes).toBe(Math.round(expectedTotal / 60));
      expect(result.stages).toHaveLength(6);
    });

    it('should handle very short videos (30 seconds)', () => {
      const result = estimateProcessingTime(30);

      expect(result.totalSeconds).toBeGreaterThan(0);
      expect(result.stages).toHaveLength(6);

      // Should still have minimal atoms (at least 1)
      const atomizationStage = result.stages.find(s => s.name === 'Atomization');
      expect(atomizationStage?.estimatedSeconds).toBeGreaterThan(0);
    });

    it('should scale linearly with video duration for proxy and transcription', () => {
      const result5min = estimateProcessingTime(300);
      const result10min = estimateProcessingTime(600);

      const proxy5 = result5min.stages[0].estimatedSeconds;
      const proxy10 = result10min.stages[0].estimatedSeconds;

      // Should be approximately 2x
      expect(proxy10 / proxy5).toBeCloseTo(2, 1);
    });

    it('should include correct stage descriptions', () => {
      const result = estimateProcessingTime(300);

      expect(result.stages[0].name).toBe('Proxy Generation');
      expect(result.stages[1].name).toBe('Transcription');
      expect(result.stages[2].name).toBe('Segmentation');
      expect(result.stages[3].name).toBe('Atomization');
      expect(result.stages[4].name).toBe('Safety Check');
      expect(result.stages[5].name).toBe('Embedding');

      // Descriptions should exist
      result.stages.forEach(stage => {
        expect(stage.description).toBeTruthy();
        expect(stage.description.length).toBeGreaterThan(10);
      });
    });
  });

  describe('formatEstimatedTime', () => {
    it('should format seconds correctly', () => {
      expect(formatEstimatedTime(30)).toBe('~30 seconds');
      expect(formatEstimatedTime(45)).toBe('~45 seconds');
    });

    it('should format minutes without seconds', () => {
      expect(formatEstimatedTime(60)).toBe('~1 minutes');
      expect(formatEstimatedTime(120)).toBe('~2 minutes');
      expect(formatEstimatedTime(180)).toBe('~3 minutes');
    });

    it('should format minutes with remaining seconds', () => {
      expect(formatEstimatedTime(90)).toBe('~1m 30s');
      expect(formatEstimatedTime(150)).toBe('~2m 30s');
    });

    it('should format hours without minutes', () => {
      expect(formatEstimatedTime(3600)).toBe('~1 hours');
      expect(formatEstimatedTime(7200)).toBe('~2 hours');
    });

    it('should format hours with remaining minutes', () => {
      expect(formatEstimatedTime(3660)).toBe('~1h 1m');
      expect(formatEstimatedTime(5400)).toBe('~1h 30m');
    });

    it('should handle edge case of 0 seconds', () => {
      expect(formatEstimatedTime(0)).toBe('~0 seconds');
    });
  });

  describe('getCurrentStage', () => {
    const estimate = estimateProcessingTime(300); // 5 min video

    it('should return first stage at start', () => {
      const current = getCurrentStage(estimate, 0);

      expect(current).not.toBeNull();
      expect(current?.index).toBe(0);
      expect(current?.stage.name).toBe('Proxy Generation');
    });

    it('should transition between stages correctly', () => {
      // After proxy completes (150s)
      const current = getCurrentStage(estimate, 151);

      expect(current?.index).toBe(1);
      expect(current?.stage.name).toBe('Transcription');
    });

    it('should return last stage if time exceeds total', () => {
      const current = getCurrentStage(estimate, estimate.totalSeconds + 100);

      expect(current?.index).toBe(estimate.stages.length - 1);
      expect(current?.stage.name).toBe('Embedding');
    });

    it('should accurately track midpoint of a stage', () => {
      // Middle of proxy generation (75s into 150s stage)
      const current = getCurrentStage(estimate, 75);

      expect(current?.index).toBe(0);
      expect(current?.stage.name).toBe('Proxy Generation');
    });
  });

  describe('calculateProgress', () => {
    const estimate = estimateProcessingTime(300);

    it('should return 0% at start', () => {
      expect(calculateProgress(estimate, 0)).toBe(0);
    });

    it('should return 50% at halfway point', () => {
      const halfway = estimate.totalSeconds / 2;
      const progress = calculateProgress(estimate, halfway);

      expect(progress).toBeCloseTo(50, 0); // Within 1% tolerance
    });

    it('should cap at 99% even if elapsed exceeds total', () => {
      const progress = calculateProgress(estimate, estimate.totalSeconds + 100);

      expect(progress).toBe(99);
    });

    it('should never exceed 99%', () => {
      const progress = calculateProgress(estimate, estimate.totalSeconds);

      expect(progress).toBeLessThanOrEqual(99);
    });

    it('should calculate linear progress', () => {
      const quarter = Math.round(estimate.totalSeconds * 0.25);
      const progress = calculateProgress(estimate, quarter);

      expect(progress).toBeGreaterThanOrEqual(24);
      expect(progress).toBeLessThanOrEqual(26);
    });
  });

  describe('Integration: Full processing simulation', () => {
    it('should provide consistent estimates throughout processing', () => {
      const videoDuration = 600; // 10 minutes
      const estimate = estimateProcessingTime(videoDuration);

      let currentTime = 0;
      let lastProgress = 0;

      // Simulate processing in 30-second increments
      while (currentTime <= estimate.totalSeconds) {
        const progress = calculateProgress(estimate, currentTime);
        const stage = getCurrentStage(estimate, currentTime);

        // Progress should never decrease
        expect(progress).toBeGreaterThanOrEqual(lastProgress);

        // Should always have a current stage
        expect(stage).not.toBeNull();

        lastProgress = progress;
        currentTime += 30;
      }

      // Final progress should be capped at 99%
      const finalProgress = calculateProgress(estimate, estimate.totalSeconds + 10);
      expect(finalProgress).toBe(99);
    });
  });
});
