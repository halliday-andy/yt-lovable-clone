import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || '',
});

const EMBEDDING_CONFIG = {
  model: 'text-embedding-3-small',
  dimensions: 1536, // Match our vector columns
};

/**
 * Generate embedding for a single text
 * @param text Text to embed
 * @returns 1536-dimension embedding vector
 */
export async function generateEmbedding(text: string): Promise<number[]> {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error('OPENAI_API_KEY is not set');
  }

  const response = await openai.embeddings.create({
    model: EMBEDDING_CONFIG.model,
    input: text,
    dimensions: EMBEDDING_CONFIG.dimensions,
  });

  return response.data[0].embedding;
}

/**
 * Generate embeddings for multiple texts in batch
 * @param texts Array of texts to embed
 * @returns Array of 1536-dimension embedding vectors
 */
export async function generateEmbeddings(texts: string[]): Promise<number[][]> {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error('OPENAI_API_KEY is not set');
  }

  // OpenAI API has a limit on batch size, so we batch in groups
  const BATCH_SIZE = 100;
  const results: number[][] = [];

  for (let i = 0; i < texts.length; i += BATCH_SIZE) {
    const batch = texts.slice(i, i + BATCH_SIZE);

    const response = await openai.embeddings.create({
      model: EMBEDDING_CONFIG.model,
      input: batch,
      dimensions: EMBEDDING_CONFIG.dimensions,
    });

    results.push(...response.data.map((d) => d.embedding));
  }

  return results;
}

/**
 * Format atom data into text for embedding
 * Combines all searchable aspects of an atom
 * @param atom Atom data
 * @returns Formatted text for embedding
 */
export function atomToEmbeddingText(atom: {
  subject: string;
  action: string;
  object: string | null;
  thoughtSignature: string;
  emotion: string;
  transcriptExcerpt: string;
  searchKeywords?: string[];
}): string {
  const parts = [
    // Subject-Action-Object structure
    `${atom.subject} ${atom.action}${atom.object ? ` ${atom.object}` : ''}.`,
    // Psychological subtext
    atom.thoughtSignature,
    // Emotional context
    `Emotion: ${atom.emotion}.`,
    // Actual dialogue
    `"${atom.transcriptExcerpt}"`,
  ];

  // Add search keywords if available
  if (atom.searchKeywords && atom.searchKeywords.length > 0) {
    parts.push(`Keywords: ${atom.searchKeywords.join(', ')}`);
  }

  return parts.join(' ');
}

/**
 * Format narrative block data into text for embedding
 * @param block Narrative block data
 * @returns Formatted text for embedding
 */
export function blockToEmbeddingText(block: {
  title: string;
  description: string;
  themes: string[];
  mood: string;
}): string {
  return [
    block.title,
    block.description,
    `Themes: ${block.themes.join(', ')}.`,
    `Mood: ${block.mood}.`,
  ].join(' ');
}

/**
 * Format entity data into text for embedding
 * For entity matching and disambiguation
 * @param entity Entity data
 * @returns Formatted text for embedding
 */
export function entityToEmbeddingText(entity: {
  name: string;
  type: string;
  description: string | null;
  aliases: string[];
}): string {
  const parts = [
    `${entity.name} (${entity.type})`,
    entity.description || '',
  ];

  if (entity.aliases.length > 0) {
    parts.push(`Also known as: ${entity.aliases.join(', ')}`);
  }

  return parts.filter(Boolean).join('. ');
}
