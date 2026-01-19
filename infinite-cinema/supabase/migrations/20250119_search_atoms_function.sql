-- Create function for vector similarity search
-- This uses pgvector's cosine similarity operator (<=>)

CREATE OR REPLACE FUNCTION search_atoms_by_embedding(
  query_embedding vector(1536),
  match_threshold float DEFAULT 0.5,
  match_count int DEFAULT 20,
  p_user_id uuid DEFAULT NULL
)
RETURNS TABLE (
  id uuid,
  video_id uuid,
  block_id uuid,
  subject_entity_id uuid,
  subject_text text,
  object_entity_id uuid,
  object_text text,
  action text,
  thought_signature text,
  visual_cue_prediction text,
  emotion text,
  emotional_valence text,
  emotion_intensity float,
  shot_type text,
  camera_movement text,
  camera_angle text,
  lighting text,
  audio_texture text,
  start_time_seconds float,
  end_time_seconds float,
  transcript_excerpt text,
  search_keywords text[],
  safety_score float,
  copyright_flag boolean,
  copyright_reason text,
  brand_flag boolean,
  brand_reason text,
  confidence float,
  is_user_verified boolean,
  similarity float
)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  SELECT
    a.id,
    a.video_id,
    a.block_id,
    a.subject_entity_id,
    a.subject_text,
    a.object_entity_id,
    a.object_text,
    a.action,
    a.thought_signature,
    a.visual_cue_prediction,
    a.emotion,
    a.emotional_valence,
    a.emotion_intensity,
    a.shot_type,
    a.camera_movement,
    a.camera_angle,
    a.lighting,
    a.audio_texture,
    a.start_time_seconds,
    a.end_time_seconds,
    a.transcript_excerpt,
    a.search_keywords,
    a.safety_score,
    a.copyright_flag,
    a.copyright_reason,
    a.brand_flag,
    a.brand_reason,
    a.confidence,
    a.is_user_verified,
    -- Cosine similarity (1 - cosine distance)
    1 - (a.embedding <=> query_embedding) as similarity
  FROM atoms a
  INNER JOIN videos v ON v.id = a.video_id
  WHERE
    -- Only return user's own atoms (RLS enforcement)
    (p_user_id IS NULL OR v.user_id = p_user_id)
    -- Only return atoms above similarity threshold
    AND (1 - (a.embedding <=> query_embedding)) >= match_threshold
    -- Only return atoms with embeddings
    AND a.embedding IS NOT NULL
  ORDER BY a.embedding <=> query_embedding
  LIMIT match_count;
END;
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION search_atoms_by_embedding TO authenticated;

-- Create index if it doesn't exist (should already exist from schema)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes WHERE indexname = 'idx_atoms_embedding'
  ) THEN
    CREATE INDEX idx_atoms_embedding ON atoms USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);
  END IF;
END
$$;

COMMENT ON FUNCTION search_atoms_by_embedding IS 'Performs vector similarity search on atoms using cosine distance. Returns atoms ranked by similarity to the query embedding.';
