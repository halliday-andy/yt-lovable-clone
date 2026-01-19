-- Migration: 00004_functions
-- Description: Create utility functions and triggers
-- Run this AFTER 00003_rls_policies.sql

-- ==================================================
-- Function to update updated_at timestamp
-- ==================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply to tables with updated_at
CREATE TRIGGER update_entities_updated_at BEFORE UPDATE ON entities
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_videos_updated_at BEFORE UPDATE ON videos
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ==================================================
-- Function for semantic search on atoms
-- ==================================================
CREATE OR REPLACE FUNCTION search_atoms(
    query_embedding vector(1536),
    match_threshold FLOAT DEFAULT 0.7,
    match_count INT DEFAULT 20,
    filter_user_id UUID DEFAULT NULL
)
RETURNS TABLE (
    id UUID,
    video_id UUID,
    subject_text TEXT,
    action TEXT,
    object_text TEXT,
    thought_signature TEXT,
    emotion TEXT,
    start_time_seconds FLOAT,
    end_time_seconds FLOAT,
    similarity FLOAT
)
LANGUAGE plpgsql
AS $$
BEGIN
    RETURN QUERY
    SELECT
        a.id,
        a.video_id,
        COALESCE(e.name, a.subject_text) as subject_text,
        a.action,
        a.object_text,
        a.thought_signature,
        a.emotion,
        a.start_time_seconds,
        a.end_time_seconds,
        1 - (a.embedding <=> query_embedding) as similarity
    FROM atoms a
    LEFT JOIN entities e ON a.subject_entity_id = e.id
    JOIN videos v ON a.video_id = v.id
    WHERE
        a.embedding IS NOT NULL
        AND 1 - (a.embedding <=> query_embedding) > match_threshold
        AND (filter_user_id IS NULL OR v.user_id = filter_user_id)
    ORDER BY a.embedding <=> query_embedding
    LIMIT match_count;
END;
$$;

-- ==================================================
-- Function to get video statistics
-- ==================================================
CREATE OR REPLACE FUNCTION get_video_stats(p_user_id UUID)
RETURNS TABLE (
    total_videos BIGINT,
    total_atoms BIGINT,
    total_duration_hours FLOAT,
    processing_count BIGINT,
    ready_count BIGINT
)
LANGUAGE plpgsql
AS $$
BEGIN
    RETURN QUERY
    SELECT
        COUNT(DISTINCT v.id)::BIGINT as total_videos,
        COUNT(DISTINCT a.id)::BIGINT as total_atoms,
        COALESCE(SUM(v.duration_seconds) / 3600.0, 0)::FLOAT as total_duration_hours,
        COUNT(DISTINCT v.id) FILTER (WHERE v.status NOT IN ('READY', 'ERROR'))::BIGINT as processing_count,
        COUNT(DISTINCT v.id) FILTER (WHERE v.status = 'READY')::BIGINT as ready_count
    FROM videos v
    LEFT JOIN atoms a ON a.video_id = v.id
    WHERE v.user_id = p_user_id;
END;
$$;

-- ==================================================
-- Function to search entities by name (fuzzy)
-- ==================================================
CREATE OR REPLACE FUNCTION search_entities_by_name(
    p_user_id UUID,
    p_search_term TEXT,
    p_limit INT DEFAULT 10
)
RETURNS TABLE (
    id UUID,
    name TEXT,
    type TEXT,
    description TEXT,
    similarity FLOAT
)
LANGUAGE plpgsql
AS $$
BEGIN
    RETURN QUERY
    SELECT
        e.id,
        e.name,
        e.type,
        e.description,
        similarity(e.name, p_search_term) as similarity
    FROM entities e
    WHERE e.user_id = p_user_id
      AND e.name % p_search_term
    ORDER BY similarity DESC
    LIMIT p_limit;
END;
$$;
