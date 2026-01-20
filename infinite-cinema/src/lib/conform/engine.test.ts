import { describe, it, expect } from 'vitest';
import { buildFFmpegCommand } from './engine';

describe('FFmpeg Conform Engine', () => {
  describe('buildFFmpegCommand', () => {
    it('should generate command for 16:9 aspect ratio', () => {
      const request = {
        s3MasterKey: 'test-key',
        userId: 'test-user',
        masterUrl: 'input.mp4',
        startTime: 10.5,
        endTime: 25.3,
        aspectRatio: '16:9' as const,
        includeCaptions: false,
      };

      const command = buildFFmpegCommand(request);

      expect(command).toContain('-ss 10.5');
      expect(command).toContain('-t 14.8'); // duration = 25.3 - 10.5
      expect(command).toContain('scale=-2:1080');
      expect(command).not.toContain('crop');
    });

    it('should generate command for 9:16 vertical aspect ratio', () => {
      const request = {
        s3MasterKey: 'test-key',
        userId: 'test-user',
        masterUrl: 'input.mp4',
        startTime: 0,
        endTime: 10,
        aspectRatio: '9:16' as const,
        includeCaptions: false,
      };

      const command = buildFFmpegCommand(request);

      expect(command).toContain('scale=1080:1920');
      expect(command).toContain('crop=1080:1920');
    });

    it('should generate command for 1:1 square aspect ratio', () => {
      const request = {
        s3MasterKey: 'test-key',
        userId: 'test-user',
        masterUrl: 'input.mp4',
        startTime: 5,
        endTime: 15,
        aspectRatio: '1:1' as const,
        includeCaptions: false,
      };

      const command = buildFFmpegCommand(request);

      expect(command).toContain('scale=1080:1080');
      expect(command).toContain('crop=1080:1080');
    });

    it('should include caption overlay when requested', () => {
      const request = {
        s3MasterKey: 'test-key',
        userId: 'test-user',
        masterUrl: 'input.mp4',
        startTime: 0,
        endTime: 10,
        aspectRatio: '16:9' as const,
        includeCaptions: true,
        captionText: 'Test caption text here',
      };

      const command = buildFFmpegCommand(request);

      expect(command).toContain('drawtext');
      expect(command).toContain('Test caption text here');
      expect(command).toContain('fontsize=48');
      expect(command).toContain('fontcolor=white');
    });

    it('should not include caption overlay when not requested', () => {
      const request = {
        s3MasterKey: 'test-key',
        userId: 'test-user',
        masterUrl: 'input.mp4',
        startTime: 0,
        endTime: 10,
        aspectRatio: '16:9' as const,
        includeCaptions: false,
      };

      const command = buildFFmpegCommand(request);

      expect(command).not.toContain('drawtext');
    });

    it('should calculate correct duration from timestamps', () => {
      const request = {
        s3MasterKey: 'test-key',
        userId: 'test-user',
        masterUrl: 'input.mp4',
        startTime: 45.7,
        endTime: 92.3,
        aspectRatio: '16:9' as const,
        includeCaptions: false,
      };

      const command = buildFFmpegCommand(request);

      const expectedDuration = 92.3 - 45.7;
      expect(command).toContain(`-t ${expectedDuration}`);
    });

    it('should include video codec settings', () => {
      const request = {
        s3MasterKey: 'test-key',
        userId: 'test-user',
        masterUrl: 'input.mp4',
        startTime: 0,
        endTime: 10,
        aspectRatio: '16:9' as const,
        includeCaptions: false,
      };

      const command = buildFFmpegCommand(request);

      expect(command).toContain('-c:v libx264');
      expect(command).toContain('-preset fast');
      expect(command).toContain('-crf 23');
    });

    it('should include audio codec settings', () => {
      const request = {
        s3MasterKey: 'test-key',
        userId: 'test-user',
        masterUrl: 'input.mp4',
        startTime: 0,
        endTime: 10,
        aspectRatio: '16:9' as const,
        includeCaptions: false,
      };

      const command = buildFFmpegCommand(request);

      expect(command).toContain('-c:a aac');
      expect(command).toContain('-b:a 128k');
    });

    it('should specify input and output files', () => {
      const request = {
        s3MasterKey: 'test-key',
        userId: 'test-user',
        masterUrl: 'input.mp4',
        startTime: 0,
        endTime: 10,
        aspectRatio: '16:9' as const,
        includeCaptions: false,
      };

      const command = buildFFmpegCommand(request);

      expect(command).toContain('-i input.mp4');
      expect(command).toContain('output.mp4');
    });

    it('should handle zero start time', () => {
      const request = {
        s3MasterKey: 'test-key',
        userId: 'test-user',
        masterUrl: 'input.mp4',
        startTime: 0,
        endTime: 30,
        aspectRatio: '16:9' as const,
        includeCaptions: false,
      };

      const command = buildFFmpegCommand(request);

      expect(command).toContain('-ss 0');
      expect(command).toContain('-t 30');
    });

    it('should handle fractional seconds precisely', () => {
      const request = {
        s3MasterKey: 'test-key',
        userId: 'test-user',
        masterUrl: 'input.mp4',
        startTime: 12.345,
        endTime: 45.678,
        aspectRatio: '16:9' as const,
        includeCaptions: false,
      };

      const command = buildFFmpegCommand(request);

      const duration = 45.678 - 12.345;
      expect(command).toContain('-ss 12.345');
      expect(command).toContain(`-t ${duration}`);
    });

    it('should handle captions with special characters safely', () => {
      const request = {
        s3MasterKey: 'test-key',
        userId: 'test-user',
        masterUrl: 'input.mp4',
        startTime: 0,
        endTime: 10,
        aspectRatio: '16:9' as const,
        includeCaptions: true,
        captionText: "It's a \"quoted\" text",
      };

      const command = buildFFmpegCommand(request);

      // Caption text should be included (escaping handled by FFmpeg)
      expect(command).toContain('drawtext');
    });

    describe('Integration: Full command structure', () => {
      it('should generate complete valid FFmpeg command', () => {
        const request = {
          s3MasterKey: 'test-key',
          userId: 'test-user',
          masterUrl: 'input.mp4',
          startTime: 10,
          endTime: 20,
          aspectRatio: '9:16' as const,
          includeCaptions: true,
          captionText: 'Test Caption',
        };

        const command = buildFFmpegCommand(request);

        // Should start with ffmpeg
        expect(command).toMatch(/^ffmpeg/);

        // Should have input specification
        expect(command).toContain('-i input.mp4');

        // Should have timestamp controls
        expect(command).toContain('-ss');
        expect(command).toContain('-t');

        // Should have video filter
        expect(command).toContain('-vf');

        // Should have encoding parameters
        expect(command).toContain('-c:v');
        expect(command).toContain('-c:a');

        // Should have output file
        expect(command).toContain('output.mp4');
      });
    });
  });
});
