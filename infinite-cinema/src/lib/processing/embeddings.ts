import { createClient } from '@/lib/supabase/server';
import { generateEmbeddings, atomToEmbeddingText, blockToEmbeddingText } from '@/lib/ai/openai';

/**
 * Generate and store embeddings for all atoms in a video
 * @param videoId Video UUID
 * @returns Count of atoms with embeddings generated
 */
export async function generateAtomEmbeddings(videoId: string): Promise<number> {
  const supabase = await createClient();

  if (!process.env.OPENAI_API_KEY) {
    console.warn('OPENAI_API_KEY not set, skipping embedding generation');
    return 0;
  }

  try {
    console.log(`[Embeddings ${videoId}] Starting atom embedding generation...`);

    // Update status
    await supabase
      .from('videos')
      .update({
        status_message: 'Generating search embeddings for atoms...',
      })
      .eq('id', videoId);

    // Get all atoms for this video
    const { data: atoms, error: fetchError } = await supabase
      .from('atoms')
      .select(
        `
        id,
        subject_text,
        action,
        object_text,
        thought_signature,
        emotion,
        transcript_excerpt,
        search_keywords
      `
      )
      .eq('video_id', videoId);

    if (fetchError || !atoms) {
      throw new Error(`Failed to fetch atoms: ${fetchError?.message}`);
    }

    console.log(`[Embeddings ${videoId}] Processing ${atoms.length} atoms`);

    // Format atoms for embedding
    const atomTexts = atoms.map((atom) =>
      atomToEmbeddingText({
        subject: atom.subject_text || 'Unknown',
        action: atom.action,
        object: atom.object_text,
        thoughtSignature: atom.thought_signature || '',
        emotion: atom.emotion || 'neutral',
        transcriptExcerpt: atom.transcript_excerpt || '',
        searchKeywords: atom.search_keywords || [],
      })
    );

    // Generate embeddings in batch
    const embeddings = await generateEmbeddings(atomTexts);

    // Store embeddings
    let updatedCount = 0;
    for (let i = 0; i < atoms.length; i++) {
      const { error: updateError } = await supabase
        .from('atoms')
        .update({
          embedding: JSON.stringify(embeddings[i]), // pgvector expects JSON array
        })
        .eq('id', atoms[i].id);

      if (updateError) {
        console.error(`Failed to update atom ${atoms[i].id}:`, updateError);
      } else {
        updatedCount++;
      }
    }

    console.log(`[Embeddings ${videoId}] Generated embeddings for ${updatedCount}/${atoms.length} atoms`);

    return updatedCount;
  } catch (error) {
    console.error(`[Embeddings ${videoId}] Error:`, error);

    await supabase
      .from('videos')
      .update({
        status_message: `Embedding generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      })
      .eq('id', videoId);

    throw error;
  }
}

/**
 * Generate and store embeddings for all narrative blocks in a video
 * @param videoId Video UUID
 * @returns Count of blocks with embeddings generated
 */
export async function generateBlockEmbeddings(videoId: string): Promise<number> {
  const supabase = await createClient();

  if (!process.env.OPENAI_API_KEY) {
    console.warn('OPENAI_API_KEY not set, skipping embedding generation');
    return 0;
  }

  try {
    console.log(`[Embeddings ${videoId}] Starting block embedding generation...`);

    // Get all narrative blocks for this video
    const { data: blocks, error: fetchError } = await supabase
      .from('narrative_blocks')
      .select('id, title, description, themes, mood')
      .eq('video_id', videoId);

    if (fetchError || !blocks) {
      throw new Error(`Failed to fetch blocks: ${fetchError?.message}`);
    }

    console.log(`[Embeddings ${videoId}] Processing ${blocks.length} narrative blocks`);

    // Format blocks for embedding
    const blockTexts = blocks.map((block) =>
      blockToEmbeddingText({
        title: block.title,
        description: block.description || '',
        themes: block.themes || [],
        mood: block.mood || 'neutral',
      })
    );

    // Generate embeddings in batch
    const embeddings = await generateEmbeddings(blockTexts);

    // Store embeddings
    let updatedCount = 0;
    for (let i = 0; i < blocks.length; i++) {
      const { error: updateError } = await supabase
        .from('narrative_blocks')
        .update({
          embedding: JSON.stringify(embeddings[i]),
        })
        .eq('id', blocks[i].id);

      if (updateError) {
        console.error(`Failed to update block ${blocks[i].id}:`, updateError);
      } else {
        updatedCount++;
      }
    }

    console.log(`[Embeddings ${videoId}] Generated embeddings for ${updatedCount}/${blocks.length} blocks`);

    return updatedCount;
  } catch (error) {
    console.error(`[Embeddings ${videoId}] Error:`, error);
    throw error;
  }
}

/**
 * Generate embeddings for all content in a video
 * Processes both atoms and narrative blocks
 * @param videoId Video UUID
 * @returns Total count of embeddings generated
 */
export async function generateAllEmbeddings(videoId: string): Promise<{
  atomsCount: number;
  blocksCount: number;
  total: number;
}> {
  const supabase = await createClient();

  try {
    // Generate atom embeddings
    const atomsCount = await generateAtomEmbeddings(videoId);

    // Generate block embeddings
    const blocksCount = await generateBlockEmbeddings(videoId);

    // Update video status to READY
    await supabase
      .from('videos')
      .update({
        status: 'READY',
        status_message: `Processing complete! ${atomsCount} searchable atoms created.`,
        processing_completed_at: new Date().toISOString(),
      })
      .eq('id', videoId);

    console.log(
      `[Embeddings ${videoId}] Complete! Atoms: ${atomsCount}, Blocks: ${blocksCount}, Total: ${atomsCount + blocksCount}`
    );

    return {
      atomsCount,
      blocksCount,
      total: atomsCount + blocksCount,
    };
  } catch (error) {
    await supabase
      .from('videos')
      .update({
        status: 'ERROR',
        status_message: `Embedding generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      })
      .eq('id', videoId);

    throw error;
  }
}
