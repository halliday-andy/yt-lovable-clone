import { describe, it, expect } from 'vitest';
import { parseVideoMetadataCSV, generateCSVTemplate } from './csv-parser';

// Helper to create File objects from text
function createCSVFile(content: string): File {
  return new File([content], 'test.csv', { type: 'text/csv' });
}

describe('csv-parser', () => {
  describe('parseVideoMetadataCSV', () => {
    it('should parse valid CSV with all required columns', async () => {
      const csv = `filename,title,youtube_url,youtube_channel_id,publish_date,description
video1.mp4,Test Video,https://youtube.com/watch?v=abc123,UCtest123,2024-01-15,Test description`;

      const file = createCSVFile(csv);
      const result = await parseVideoMetadataCSV(file);

      expect(result.success).toBe(true);
      expect(result.data).toHaveLength(1);
      expect(result.errors).toHaveLength(0);

      const row = result.data[0];
      expect(row.filename).toBe('video1.mp4');
      expect(row.title).toBe('Test Video');
      expect(row.youtube_url).toBe('https://youtube.com/watch?v=abc123');
      expect(row.youtube_channel_id).toBe('UCtest123');
      expect(row.publish_date).toBe('2024-01-15');
      expect(row.description).toBe('Test description');
    });

    it('should parse CSV without optional description column', async () => {
      const csv = `filename,title,youtube_url,youtube_channel_id,publish_date
video1.mp4,Test Video,https://youtube.com/watch?v=abc123,UCtest123,2024-01-15`;

      const file = createCSVFile(csv);
      const result = await parseVideoMetadataCSV(file);

      expect(result.success).toBe(true);
      expect(result.data).toHaveLength(1);
      expect(result.data[0].description).toBeUndefined();
    });

    it('should handle quoted values with commas', async () => {
      const csv = `filename,title,youtube_url,youtube_channel_id,publish_date,description
video1.mp4,"Test, with comma",https://youtube.com/watch?v=abc123,UCtest123,2024-01-15,"Description, with, commas"`;

      const file = createCSVFile(csv);
      const result = await parseVideoMetadataCSV(file);

      expect(result.success).toBe(true);
      expect(result.data[0].title).toBe('Test, with comma');
      expect(result.data[0].description).toBe('Description, with, commas');
    });

    it('should handle escaped quotes within quoted values', async () => {
      const csv = `filename,title,youtube_url,youtube_channel_id,publish_date
video1.mp4,"Title with ""quotes""",https://youtube.com/watch?v=abc123,UCtest123,2024-01-15`;

      const file = createCSVFile(csv);
      const result = await parseVideoMetadataCSV(file);

      expect(result.success).toBe(true);
      expect(result.data[0].title).toBe('Title with "quotes"');
    });

    it('should handle multiple rows', async () => {
      const csv = `filename,title,youtube_url,youtube_channel_id,publish_date
video1.mp4,Video 1,https://youtube.com/watch?v=abc123,UCtest123,2024-01-15
video2.mp4,Video 2,https://youtube.com/watch?v=def456,UCtest456,2024-01-16
video3.mp4,Video 3,https://youtu.be/ghi789,UCtest789,2024-01-17`;

      const file = createCSVFile(csv);
      const result = await parseVideoMetadataCSV(file);

      expect(result.success).toBe(true);
      expect(result.data).toHaveLength(3);
      expect(result.data[0].filename).toBe('video1.mp4');
      expect(result.data[1].filename).toBe('video2.mp4');
      expect(result.data[2].filename).toBe('video3.mp4');
    });

    it('should reject empty CSV file', async () => {
      const file = createCSVFile('');
      const result = await parseVideoMetadataCSV(file);

      expect(result.success).toBe(false);
      expect(result.errors).toContain('CSV file is empty');
      expect(result.data).toHaveLength(0);
    });

    it('should reject CSV missing required columns', async () => {
      const csv = `filename,title,youtube_url
video1.mp4,Test,https://youtube.com/watch?v=abc123`;

      const file = createCSVFile(csv);
      const result = await parseVideoMetadataCSV(file);

      expect(result.success).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
      expect(result.errors[0]).toContain('Missing required columns');
    });

    it('should reject rows with missing required fields', async () => {
      const csv = `filename,title,youtube_url,youtube_channel_id,publish_date
video1.mp4,,https://youtube.com/watch?v=abc123,UCtest123,2024-01-15
,Test Video,https://youtube.com/watch?v=abc123,UCtest123,2024-01-15`;

      const file = createCSVFile(csv);
      const result = await parseVideoMetadataCSV(file);

      expect(result.success).toBe(false);
      expect(result.errors.length).toBe(2);
      expect(result.errors[0]).toContain('title is required');
      expect(result.errors[1]).toContain('filename is required');
    });

    it('should reject invalid date format', async () => {
      const csv = `filename,title,youtube_url,youtube_channel_id,publish_date
video1.mp4,Test,https://youtube.com/watch?v=abc123,UCtest123,2024/01/15
video2.mp4,Test,https://youtube.com/watch?v=abc123,UCtest123,01-15-2024`;

      const file = createCSVFile(csv);
      const result = await parseVideoMetadataCSV(file);

      expect(result.success).toBe(false);
      expect(result.errors.length).toBe(2);
      expect(result.errors[0]).toContain('YYYY-MM-DD format');
      expect(result.errors[1]).toContain('YYYY-MM-DD format');
    });

    it('should accept valid date formats', async () => {
      const csv = `filename,title,youtube_url,youtube_channel_id,publish_date
video1.mp4,Test,https://youtube.com/watch?v=abc123,UCtest123,2024-01-15
video2.mp4,Test,https://youtube.com/watch?v=abc123,UCtest123,2023-12-31`;

      const file = createCSVFile(csv);
      const result = await parseVideoMetadataCSV(file);

      expect(result.success).toBe(true);
      expect(result.data).toHaveLength(2);
    });

    it('should reject invalid YouTube URLs', async () => {
      const csv = `filename,title,youtube_url,youtube_channel_id,publish_date
video1.mp4,Test,https://vimeo.com/12345,UCtest123,2024-01-15
video2.mp4,Test,not-a-url,UCtest123,2024-01-15
video3.mp4,Test,https://google.com,UCtest123,2024-01-15`;

      const file = createCSVFile(csv);
      const result = await parseVideoMetadataCSV(file);

      expect(result.success).toBe(false);
      expect(result.errors.length).toBe(3);
      result.errors.forEach(error => {
        expect(error).toContain('valid YouTube URL');
      });
    });

    it('should accept various YouTube URL formats', async () => {
      const csv = `filename,title,youtube_url,youtube_channel_id,publish_date
video1.mp4,Test1,https://www.youtube.com/watch?v=abc123,UCtest123,2024-01-15
video2.mp4,Test2,https://youtube.com/watch?v=def456,UCtest456,2024-01-15
video3.mp4,Test3,https://youtu.be/ghi789,UCtest789,2024-01-15
video4.mp4,Test4,https://www.youtube.com/v/jkl012,UCtest012,2024-01-15`;

      const file = createCSVFile(csv);
      const result = await parseVideoMetadataCSV(file);

      expect(result.success).toBe(true);
      expect(result.data).toHaveLength(4);
    });

    it('should skip empty lines', async () => {
      const csv = `filename,title,youtube_url,youtube_channel_id,publish_date

video1.mp4,Test1,https://youtube.com/watch?v=abc123,UCtest123,2024-01-15

video2.mp4,Test2,https://youtube.com/watch?v=def456,UCtest456,2024-01-15

`;

      const file = createCSVFile(csv);
      const result = await parseVideoMetadataCSV(file);

      expect(result.success).toBe(true);
      expect(result.data).toHaveLength(2);
    });

    it('should trim whitespace from values', async () => {
      const csv = `filename,title,youtube_url,youtube_channel_id,publish_date
  video1.mp4  ,  Test Video  ,  https://youtube.com/watch?v=abc123  ,  UCtest123  ,  2024-01-15  `;

      const file = createCSVFile(csv);
      const result = await parseVideoMetadataCSV(file);

      expect(result.success).toBe(true);
      expect(result.data[0].filename).toBe('video1.mp4');
      expect(result.data[0].title).toBe('Test Video');
      expect(result.data[0].youtube_url).toBe('https://youtube.com/watch?v=abc123');
    });

    it('should continue processing after encountering invalid rows', async () => {
      const csv = `filename,title,youtube_url,youtube_channel_id,publish_date
video1.mp4,Valid,https://youtube.com/watch?v=abc123,UCtest123,2024-01-15
,,,,
video2.mp4,Also Valid,https://youtube.com/watch?v=def456,UCtest456,2024-01-16`;

      const file = createCSVFile(csv);
      const result = await parseVideoMetadataCSV(file);

      expect(result.success).toBe(false); // Has errors
      expect(result.data).toHaveLength(2); // But parsed valid rows
      expect(result.errors.length).toBeGreaterThan(0);
    });
  });

  describe('generateCSVTemplate', () => {
    it('should generate valid CSV template', () => {
      const template = generateCSVTemplate();

      expect(template).toBeTruthy();
      expect(template).toContain('filename,title,youtube_url');
      expect(template).toContain('my-video.mp4');
    });

    it('should be parseable by the parser', async () => {
      const template = generateCSVTemplate();
      const file = createCSVFile(template);
      const result = await parseVideoMetadataCSV(file);

      expect(result.success).toBe(true);
      expect(result.data).toHaveLength(1);
    });
  });

  describe('Edge Cases', () => {
    it('should handle very long values', async () => {
      const longDescription = 'A'.repeat(5000);
      const csv = `filename,title,youtube_url,youtube_channel_id,publish_date,description
video1.mp4,Test,https://youtube.com/watch?v=abc123,UCtest123,2024-01-15,"${longDescription}"`;

      const file = createCSVFile(csv);
      const result = await parseVideoMetadataCSV(file);

      expect(result.success).toBe(true);
      expect(result.data[0].description).toBe(longDescription);
    });

    it('should handle special characters in values', async () => {
      const csv = `filename,title,youtube_url,youtube_channel_id,publish_date,description
video1.mp4,"Title with @#$%^&*()[]{}",https://youtube.com/watch?v=abc123,UCtest123,2024-01-15,"Desc with 🎉 emojis"`;

      const file = createCSVFile(csv);
      const result = await parseVideoMetadataCSV(file);

      expect(result.success).toBe(true);
      expect(result.data[0].title).toContain('@#$%^&*()[]{}');
    });

    it('should handle rows with more columns than header', async () => {
      const csv = `filename,title,youtube_url,youtube_channel_id,publish_date
video1.mp4,Test,https://youtube.com/watch?v=abc123,UCtest123,2024-01-15,extra,column,values`;

      const file = createCSVFile(csv);
      const result = await parseVideoMetadataCSV(file);

      // Should still parse successfully, ignoring extra columns
      expect(result.success).toBe(true);
      expect(result.data).toHaveLength(1);
    });
  });
});
