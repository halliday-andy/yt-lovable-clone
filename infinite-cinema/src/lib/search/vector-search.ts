/**
 * Vector Similarity Search
 *
 * Implements semantic search using pgvector cosine similarity.
 * Searches atoms by embedding proximity with optional filters.
 */

import { createClient } from '@supabase/supabase-js';
import { generateEmbedding } from '@/lib/ai/openai';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export interface SearchFilters {
  entityIds?: string[];           // Filter by entity (subject or object)
  emotions?: string[];            // Filter by emotion
  emotionalValence?: string[];   // positive, negative, neutral, mixed
  shotTypes?: string[];          // Close Up, Wide, etc.
  cameraMovements?: string[];    // Static, Pan, etc.
  videoIds?: string[];           // Filter by specific videos
  dateFrom?: Date;               // Video publish date range
  dateTo?: Date;
  safetySafeOnly?: boolean;      // Exclude copyright/brand flagged
  minConfidence?: number;        // Minimum AI confidence
}

export interface SearchOptions {
  limit?: number;
  offset?: number;
  threshold?: number;  // Minimum similarity score (0-1)
}

export interface AtomSearchResult {
  id: string;
  video_id: string;
  block_id: string | null;

  // Entity Relations
  subject_entity_id: string | null;
  subject_text: string | null;
  object_entity_id: string | null;
  object_text: string | null;

  // Content
  action: string;
  thought_signature: string | null;
  visual_cue_prediction: string | null;

  // Emotion
  emotion: string | null;
  emotional_valence: string | null;
  emotion_intensity: number | null;

  // Cinematography
  shot_type: string | null;
  camera_movement: string | null;
  camera_angle: string | null;
  lighting: string | null;
  audio_texture: string | null;

  // Timing
  start_time_seconds: number;
  end_time_seconds: number;

  // Transcript
  transcript_excerpt: string | null;

  // Search
  search_keywords: string[];

  // Safety
  safety_score: number | null;
  copyright_flag: boolean;
  copyright_reason: string | null;
  brand_flag: boolean;
  brand_reason: string | null;

  // Metadata
  confidence: number;
  is_user_verified: boolean;

  // Search relevance
  similarity: number;

  // Joined video data
  video?: {
    title: string;
    channel_id: string;
    publish_date: string;
    proxy_url: string | null;
  };

  // Joined entity data
  subject_entity?: {
    name: string;
    type: string;
  } | null;
  object_entity?: {
    name: string;
    type: string;
  } | null;
}

/**
 * Performs vector similarity search on atoms
 */
export async function searchAtoms(
  query: string,
  userId: string,
  filters: SearchFilters = {},
  options: SearchOptions = {}
): Promise<{ results: AtomSearchResult[]; total: number }> {
  const {
    limit = 20,
    offset = 0,
    threshold = 0.5, // Minimum 50% similarity
  } = options;

  // Generate embedding for search query
  const queryEmbedding = await generateEmbedding(query);

  // Build the base query
  let queryBuilder = supabase
    .rpc('search_atoms_by_embedding', {
      query_embedding: queryEmbedding,
      match_threshold: threshold,
      match_count: limit + offset,
      p_user_id: userId,
    });

  // Apply filters
  if (filters.entityIds && filters.entityIds.length > 0) {
    queryBuilder = queryBuilder.or(
      `subject_entity_id.in.(${filters.entityIds.join(',')}),object_entity_id.in.(${filters.entityIds.join(',')})`
    );
  }

  if (filters.emotions && filters.emotions.length > 0) {
    queryBuilder = queryBuilder.in('emotion', filters.emotions);
  }

  if (filters.emotionalValence && filters.emotionalValence.length > 0) {
    queryBuilder = queryBuilder.in('emotional_valence', filters.emotionalValence);
  }

  if (filters.shotTypes && filters.shotTypes.length > 0) {
    queryBuilder = queryBuilder.in('shot_type', filters.shotTypes);
  }

  if (filters.cameraMovements && filters.cameraMovements.length > 0) {
    queryBuilder = queryBuilder.in('camera_movement', filters.cameraMovements);
  }

  if (filters.videoIds && filters.videoIds.length > 0) {
    queryBuilder = queryBuilder.in('video_id', filters.videoIds);
  }

  if (filters.safetySafeOnly) {
    queryBuilder = queryBuilder
      .eq('copyright_flag', false)
      .eq('brand_flag', false);
  }

  if (filters.minConfidence !== undefined) {
    queryBuilder = queryBuilder.gte('confidence', filters.minConfidence);
  }

  // Execute query
  const { data, error, count } = await queryBuilder
    .range(offset, offset + limit - 1);

  if (error) {
    console.error('Search error:', error);
    throw new Error(`Search failed: ${error.message}`);
  }

  return {
    results: (data || []) as AtomSearchResult[],
    total: count || 0,
  };
}

/**
 * Performs hybrid search combining vector similarity with keyword matching
 */
export async function hybridSearch(
  query: string,
  userId: string,
  filters: SearchFilters = {},
  options: SearchOptions = {}
): Promise<{ results: AtomSearchResult[]; total: number }> {
  const {
    limit = 20,
    offset = 0,
    threshold = 0.4, // Lower threshold for hybrid
  } = options;

  // Generate embedding for semantic search
  const queryEmbedding = await generateEmbedding(query);

  // Extract keywords from query for keyword search
  const keywords = query
    .toLowerCase()
    .split(/\s+/)
    .filter(word => word.length > 2);

  // Perform both searches in parallel
  const [vectorResults, keywordResults] = await Promise.all([
    // Vector search
    supabase.rpc('search_atoms_by_embedding', {
      query_embedding: queryEmbedding,
      match_threshold: threshold,
      match_count: limit * 2, // Get more for merging
      p_user_id: userId,
    }),

    // Keyword search
    keywords.length > 0
      ? supabase
          .from('atoms')
          .select('*')
          .overlaps('search_keywords', keywords)
          .limit(limit)
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (vectorResults.error) {
    throw new Error(`Vector search failed: ${vectorResults.error.message}`);
  }

  // Merge results and deduplicate
  const mergedMap = new Map<string, AtomSearchResult>();

  // Add vector results with their similarity scores
  (vectorResults.data || []).forEach((atom: AtomSearchResult) => {
    mergedMap.set(atom.id, { ...atom, similarity: atom.similarity });
  });

  // Boost keyword matches
  (keywordResults.data || []).forEach((atom: any) => {
    const existing = mergedMap.get(atom.id);
    if (existing) {
      // Boost similarity by 0.1 for keyword match
      existing.similarity = Math.min(1.0, existing.similarity + 0.1);
    } else {
      // Add with base similarity
      mergedMap.set(atom.id, { ...atom, similarity: 0.5 });
    }
  });

  // Convert to array and sort by similarity
  const merged = Array.from(mergedMap.values())
    .sort((a, b) => b.similarity - a.similarity);

  // Apply filters
  let filtered = merged;

  if (filters.entityIds && filters.entityIds.length > 0) {
    filtered = filtered.filter(atom =>
      filters.entityIds!.includes(atom.subject_entity_id || '') ||
      filters.entityIds!.includes(atom.object_entity_id || '')
    );
  }

  if (filters.emotions && filters.emotions.length > 0) {
    filtered = filtered.filter(atom =>
      atom.emotion && filters.emotions!.includes(atom.emotion)
    );
  }

  if (filters.emotionalValence && filters.emotionalValence.length > 0) {
    filtered = filtered.filter(atom =>
      atom.emotional_valence && filters.emotionalValence!.includes(atom.emotional_valence)
    );
  }

  if (filters.shotTypes && filters.shotTypes.length > 0) {
    filtered = filtered.filter(atom =>
      atom.shot_type && filters.shotTypes!.includes(atom.shot_type)
    );
  }

  if (filters.cameraMovements && filters.cameraMovements.length > 0) {
    filtered = filtered.filter(atom =>
      atom.camera_movement && filters.cameraMovements!.includes(atom.camera_movement)
    );
  }

  if (filters.videoIds && filters.videoIds.length > 0) {
    filtered = filtered.filter(atom =>
      filters.videoIds!.includes(atom.video_id)
    );
  }

  if (filters.safetySafeOnly) {
    filtered = filtered.filter(atom =>
      !atom.copyright_flag && !atom.brand_flag
    );
  }

  if (filters.minConfidence !== undefined) {
    filtered = filtered.filter(atom =>
      atom.confidence >= filters.minConfidence!
    );
  }

  // Apply pagination
  const paginated = filtered.slice(offset, offset + limit);

  return {
    results: paginated,
    total: filtered.length,
  };
}

/**
 * Search for atoms by specific entity
 */
export async function searchByEntity(
  entityId: string,
  userId: string,
  options: SearchOptions = {}
): Promise<{ results: AtomSearchResult[]; total: number }> {
  const {
    limit = 20,
    offset = 0,
  } = options;

  const { data, error, count } = await supabase
    .from('atoms')
    .select('*, videos!inner(*)', { count: 'exact' })
    .or(`subject_entity_id.eq.${entityId},object_entity_id.eq.${entityId}`)
    .eq('videos.user_id', userId)
    .order('start_time_seconds', { ascending: true })
    .range(offset, offset + limit - 1);

  if (error) {
    throw new Error(`Entity search failed: ${error.message}`);
  }

  return {
    results: (data || []).map(atom => ({ ...atom, similarity: 1.0 })),
    total: count || 0,
  };
}

/**
 * Get similar atoms (more like this)
 */
export async function getSimilarAtoms(
  atomId: string,
  userId: string,
  limit: number = 10
): Promise<AtomSearchResult[]> {
  // Get the source atom's embedding
  const { data: sourceAtom, error: sourceError } = await supabase
    .from('atoms')
    .select('embedding, videos!inner(user_id)')
    .eq('id', atomId)
    .eq('videos.user_id', userId)
    .single();

  if (sourceError || !sourceAtom) {
    throw new Error('Source atom not found');
  }

  // Find similar atoms
  const { data, error } = await supabase.rpc('search_atoms_by_embedding', {
    query_embedding: sourceAtom.embedding,
    match_threshold: 0.7,
    match_count: limit + 1, // +1 to exclude self
    p_user_id: userId,
  });

  if (error) {
    throw new Error(`Similar search failed: ${error.message}`);
  }

  // Filter out the source atom itself
  return ((data || []) as AtomSearchResult[])
    .filter(atom => atom.id !== atomId)
    .slice(0, limit);
}
