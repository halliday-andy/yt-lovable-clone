/**
 * Utility functions for word-level transcript access
 * Used for real-time caption display synced to video playback
 */

export interface TranscriptWord {
  text: string;
  start: number;
  end: number;
  type?: string;  // 'word' or 'spacing'
  speaker_id?: string;
}

/**
 * Extract words within a specific time range from transcript JSON
 * @param transcriptJson Raw transcript data from videos.transcript_json
 * @param startTime Start time in seconds
 * @param endTime End time in seconds
 * @returns Array of words within the time range (excludes spacing)
 */
export function getWordsInTimeRange(
  transcriptJson: { words?: TranscriptWord[] } | null,
  startTime: number,
  endTime: number
): TranscriptWord[] {
  if (!transcriptJson?.words) return [];

  return transcriptJson.words.filter(
    (word) =>
      word.type !== 'spacing' &&  // Exclude spacing entries
      word.start >= startTime &&
      word.end <= endTime
  );
}

/**
 * Get the current word(s) that should be displayed at a given time
 * @param words Array of transcript words
 * @param currentTime Current video playback time in seconds
 * @param bufferMs How many ms before/after to include for smoother display
 * @returns Currently active word(s)
 */
export function getCurrentWords(
  words: TranscriptWord[],
  currentTime: number,
  bufferMs: number = 100
): TranscriptWord[] {
  const buffer = bufferMs / 1000;
  return words.filter(
    (word) => currentTime >= word.start - buffer && currentTime <= word.end + buffer
  );
}

/**
 * Group words into caption chunks of roughly N words
 * This creates more natural caption display (3-5 words at a time)
 * @param words Array of transcript words (should already exclude spacing)
 * @param wordsPerChunk Target words per chunk
 * @returns Array of caption chunks with combined timing
 */
export function groupWordsIntoChunks(
  words: TranscriptWord[],
  wordsPerChunk: number = 4
): Array<{ text: string; start: number; end: number }> {
  // Filter out any spacing that might have slipped through
  const actualWords = words.filter((w) => w.type !== 'spacing' && w.text.trim());
  const chunks: Array<{ text: string; start: number; end: number }> = [];

  for (let i = 0; i < actualWords.length; i += wordsPerChunk) {
    const chunkWords = actualWords.slice(i, i + wordsPerChunk);
    if (chunkWords.length > 0) {
      chunks.push({
        text: chunkWords.map((w) => w.text.trim()).join(' '),
        start: chunkWords[0].start,
        end: chunkWords[chunkWords.length - 1].end,
      });
    }
  }

  return chunks;
}

/**
 * Get the current caption chunk at a given time
 * @param chunks Array of caption chunks
 * @param currentTime Current video playback time
 * @returns Current chunk or null if none active
 */
export function getCurrentChunk(
  chunks: Array<{ text: string; start: number; end: number }>,
  currentTime: number
): { text: string; start: number; end: number } | null {
  return chunks.find(
    (chunk) => currentTime >= chunk.start && currentTime <= chunk.end
  ) || null;
}
