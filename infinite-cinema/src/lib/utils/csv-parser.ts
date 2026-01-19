export interface VideoMetadataRow {
  filename: string;
  title: string;
  youtube_url: string;
  youtube_channel_id: string;
  publish_date: string;
  description?: string;
}

export interface CSVParseResult {
  success: boolean;
  data: VideoMetadataRow[];
  errors: string[];
}

/**
 * Parse CSV file containing video metadata
 * Expected columns: filename, title, youtube_url, youtube_channel_id, publish_date, description (optional)
 */
export async function parseVideoMetadataCSV(file: File): Promise<CSVParseResult> {
  const errors: string[] = [];
  const data: VideoMetadataRow[] = [];

  try {
    const text = await file.text();
    const lines = text.split('\n').filter((line) => line.trim());

    if (lines.length === 0) {
      return {
        success: false,
        data: [],
        errors: ['CSV file is empty'],
      };
    }

    // Parse header
    const headerLine = lines[0];
    const headers = parseCSVLine(headerLine);

    // Validate required columns
    const requiredColumns = [
      'filename',
      'title',
      'youtube_url',
      'youtube_channel_id',
      'publish_date',
    ];

    const missingColumns = requiredColumns.filter(
      (col) => !headers.includes(col)
    );

    if (missingColumns.length > 0) {
      return {
        success: false,
        data: [],
        errors: [
          `Missing required columns: ${missingColumns.join(', ')}`,
          `Found columns: ${headers.join(', ')}`,
          `Required columns: ${requiredColumns.join(', ')}`,
        ],
      };
    }

    // Get column indices
    const columnIndices = {
      filename: headers.indexOf('filename'),
      title: headers.indexOf('title'),
      youtube_url: headers.indexOf('youtube_url'),
      youtube_channel_id: headers.indexOf('youtube_channel_id'),
      publish_date: headers.indexOf('publish_date'),
      description: headers.indexOf('description'),
    };

    // Parse data rows
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;

      const values = parseCSVLine(line);

      // Validate row has enough columns
      if (values.length < requiredColumns.length) {
        errors.push(`Row ${i + 1}: Not enough columns (expected at least ${requiredColumns.length})`);
        continue;
      }

      const row: VideoMetadataRow = {
        filename: values[columnIndices.filename]?.trim() || '',
        title: values[columnIndices.title]?.trim() || '',
        youtube_url: values[columnIndices.youtube_url]?.trim() || '',
        youtube_channel_id: values[columnIndices.youtube_channel_id]?.trim() || '',
        publish_date: values[columnIndices.publish_date]?.trim() || '',
        description:
          columnIndices.description >= 0
            ? values[columnIndices.description]?.trim()
            : undefined,
      };

      // Validate required fields
      const rowErrors: string[] = [];

      if (!row.filename) rowErrors.push('filename is required');
      if (!row.title) rowErrors.push('title is required');
      if (!row.youtube_url) rowErrors.push('youtube_url is required');
      if (!row.youtube_channel_id) rowErrors.push('youtube_channel_id is required');
      if (!row.publish_date) rowErrors.push('publish_date is required');

      // Validate date format (YYYY-MM-DD)
      if (row.publish_date && !isValidDate(row.publish_date)) {
        rowErrors.push('publish_date must be in YYYY-MM-DD format');
      }

      // Validate YouTube URL format
      if (row.youtube_url && !isValidYouTubeURL(row.youtube_url)) {
        rowErrors.push('youtube_url must be a valid YouTube URL');
      }

      if (rowErrors.length > 0) {
        errors.push(`Row ${i + 1} (${row.filename}): ${rowErrors.join(', ')}`);
        continue;
      }

      data.push(row);
    }

    return {
      success: errors.length === 0,
      data,
      errors,
    };
  } catch (error) {
    return {
      success: false,
      data: [],
      errors: [
        `Failed to parse CSV: ${error instanceof Error ? error.message : 'Unknown error'}`,
      ],
    };
  }
}

/**
 * Parse a single CSV line, handling quoted values
 */
function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];

    if (char === '"') {
      // Check for escaped quote
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++; // Skip next quote
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current);
      current = '';
    } else {
      current += char;
    }
  }

  // Push the last value
  result.push(current);

  return result;
}

/**
 * Validate date format (YYYY-MM-DD)
 */
function isValidDate(dateString: string): boolean {
  const regex = /^\d{4}-\d{2}-\d{2}$/;
  if (!regex.test(dateString)) return false;

  const date = new Date(dateString);
  return date instanceof Date && !isNaN(date.getTime());
}

/**
 * Validate YouTube URL format
 */
function isValidYouTubeURL(url: string): boolean {
  try {
    const urlObj = new URL(url);
    return (
      (urlObj.hostname === 'www.youtube.com' ||
        urlObj.hostname === 'youtube.com' ||
        urlObj.hostname === 'youtu.be') &&
      (urlObj.pathname.includes('/watch') ||
        urlObj.pathname.includes('/v/') ||
        urlObj.hostname === 'youtu.be')
    );
  } catch {
    return false;
  }
}

/**
 * Generate example CSV template
 */
export function generateCSVTemplate(): string {
  const headers = [
    'filename',
    'title',
    'youtube_url',
    'youtube_channel_id',
    'publish_date',
    'description',
  ];
  const example = [
    'my-video.mp4',
    'My Awesome Video',
    'https://youtube.com/watch?v=dQw4w9WgXcQ',
    'UCuAXFkgsw1L7xaCfnd5JJOw',
    '2024-01-15',
    'A great video about something interesting',
  ];

  return `${headers.join(',')}\n${example.join(',')}`;
}
