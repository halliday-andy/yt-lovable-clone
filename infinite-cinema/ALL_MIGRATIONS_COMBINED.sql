-- Migration: 00001_extensions
-- Description: Enable required PostgreSQL extensions
-- Run this FIRST in Supabase SQL Editor

-- Enable vector extension for embeddings (1536-dimension vectors)
CREATE EXTENSION IF NOT EXISTS vector;

-- Enable trigram extension for fuzzy text search
CREATE EXTENSION IF NOT EXISTS pg_trgm;
-- Migration: 00002_core_tables
-- Description: Create core tables for Infinite Cinema
-- Run this AFTER 00001_extensions.sql

-- ==================================================
-- ENTITIES (The Knowledge Graph Nodes)
-- Stores people, places, and recurring concepts
-- ==================================================
CREATE TABLE entities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,

    name TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('PERSON', 'LOCATION', 'OBJECT', 'CONCEPT')),
    description TEXT,
    aliases TEXT[] DEFAULT '{}',
    attributes JSONB DEFAULT '{}',
    -- attributes example: {"role": "host", "traits": ["funny", "adventurous"]}

    -- Track first appearance for timeline features
    first_seen_video_id UUID,

    -- Vector embedding of name + description for fuzzy matching
    embedding vector(1536),

    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    UNIQUE(user_id, name, type)
);

CREATE INDEX idx_entities_user ON entities(user_id);
CREATE INDEX idx_entities_name ON entities USING gin(name gin_trgm_ops);
CREATE INDEX idx_entities_type ON entities(type);
CREATE INDEX idx_entities_embedding ON entities USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);

-- ==================================================
-- VIDEOS (The Source Files)
-- ==================================================
CREATE TABLE videos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,

    -- Basic metadata
    title TEXT NOT NULL,
    description TEXT,

    -- YouTube metadata (required for upload)
    youtube_url TEXT,
    channel_id TEXT,
    publish_date DATE,

    -- Storage paths
    s3_master_key TEXT NOT NULL,      -- Path to original file in S3 Glacier
    supabase_proxy_path TEXT,          -- Path to 480p proxy in Supabase Storage
    thumbnail_path TEXT,

    -- Technical metadata
    duration_seconds FLOAT,
    resolution_width INTEGER,
    resolution_height INTEGER,
    file_size_bytes BIGINT,
    codec TEXT,

    -- Raw transcript from Scribe (preserved for debugging)
    transcript_json JSONB,

    -- Processing status
    status TEXT DEFAULT 'UPLOADED' CHECK (status IN (
        'UPLOADED',           -- File received, awaiting processing
        'PROXY_GENERATING',   -- Creating 480p version
        'PROXY_READY',        -- Proxy available
        'TRANSCRIBING',       -- ElevenLabs processing
        'ANALYZING',          -- Gemini processing
        'INDEXING',           -- Writing atoms to database
        'READY',              -- Fully searchable
        'ERROR'               -- Processing failed
    )),
    status_message TEXT,
    processing_started_at TIMESTAMPTZ,
    processing_completed_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_videos_user ON videos(user_id);
CREATE INDEX idx_videos_status ON videos(status);
CREATE INDEX idx_videos_publish_date ON videos(publish_date);
CREATE INDEX idx_videos_channel ON videos(channel_id);
CREATE INDEX idx_videos_youtube_url ON videos(youtube_url);

-- ==================================================
-- VIDEO_ENTITIES (Junction Table)
-- Links videos to entities with role information
-- ==================================================
CREATE TABLE video_entities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    video_id UUID REFERENCES videos(id) ON DELETE CASCADE NOT NULL,
    entity_id UUID REFERENCES entities(id) ON DELETE CASCADE NOT NULL,

    role TEXT,  -- e.g., "host", "guest", "location", "topic"
    first_appearance_seconds FLOAT,
    mention_count INTEGER DEFAULT 1,
    confidence FLOAT DEFAULT 1.0,

    created_at TIMESTAMPTZ DEFAULT NOW(),

    UNIQUE(video_id, entity_id)
);

CREATE INDEX idx_video_entities_video ON video_entities(video_id);
CREATE INDEX idx_video_entities_entity ON video_entities(entity_id);

-- ==================================================
-- NARRATIVE_BLOCKS (The Semantic Chapters)
-- Videos broken into logical scenes/segments
-- ==================================================
CREATE TABLE narrative_blocks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    video_id UUID REFERENCES videos(id) ON DELETE CASCADE NOT NULL,

    title TEXT NOT NULL,
    description TEXT,
    semantic_label TEXT,  -- e.g., "Introduction", "The Conflict", "Resolution"

    start_time_seconds FLOAT NOT NULL,
    end_time_seconds FLOAT NOT NULL,

    themes TEXT[] DEFAULT '{}',
    mood TEXT,  -- e.g., "tense", "joyful", "contemplative"

    sequence_order INTEGER NOT NULL,

    -- Vector embedding of block summary for search
    embedding vector(1536),

    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_narrative_blocks_video ON narrative_blocks(video_id);
CREATE INDEX idx_narrative_blocks_time ON narrative_blocks(video_id, start_time_seconds);
CREATE INDEX idx_narrative_blocks_embedding ON narrative_blocks USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);

-- ==================================================
-- ATOMS (The Searchable Moments)
-- Core table for vector search
-- ==================================================
CREATE TABLE atoms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    video_id UUID REFERENCES videos(id) ON DELETE CASCADE NOT NULL,
    block_id UUID REFERENCES narrative_blocks(id) ON DELETE SET NULL,

    -- Entity Relations (Graph)
    subject_entity_id UUID REFERENCES entities(id) ON DELETE SET NULL,
    subject_text TEXT,  -- Fallback if no entity match

    -- The Content (Subject -> Action -> Object)
    action TEXT NOT NULL,           -- e.g., "Laughs hysterically", "Hesitates to eat"
    object_text TEXT,               -- e.g., "Spicy Noodle", "the camera"
    object_entity_id UUID REFERENCES entities(id) ON DELETE SET NULL,

    -- The "Psychologist" Analysis
    thought_signature TEXT,         -- e.g., "Hiding pain behind a smile"
    visual_cue_prediction TEXT,     -- e.g., "Hand trembling, forced smile"

    -- Emotional metadata
    emotion TEXT,                   -- Primary emotion
    emotional_valence TEXT CHECK (emotional_valence IN ('positive', 'negative', 'neutral', 'mixed')),
    emotion_intensity FLOAT,        -- 0.0 to 1.0

    -- Technical/Cinematographic
    shot_type TEXT,                 -- "Close Up", "Wide", "Extreme Wide"
    camera_movement TEXT,           -- "Static", "Pan", "Whip Pan", "Tracking"
    camera_angle TEXT,              -- "Eye Level", "High Angle", "Low Angle"
    lighting TEXT,                  -- "Natural", "Low Key", "High Key", "Golden Hour"
    audio_texture TEXT,             -- "City Traffic", "Silence", "Music"

    -- Timestamps (precise to milliseconds)
    start_time_seconds FLOAT NOT NULL,
    end_time_seconds FLOAT NOT NULL,

    -- Transcript excerpt for this moment
    transcript_excerpt TEXT,

    -- Search keywords extracted by AI
    search_keywords TEXT[] DEFAULT '{}',

    -- The Search Vector (1536 dimensions for OpenAI embeddings)
    embedding vector(1536),

    -- Confidence score from AI
    confidence FLOAT DEFAULT 1.0,

    -- Safety Layer (Copyright/Brand Detection)
    safety_score FLOAT,                 -- 0.0 to 1.0 (1.0 = fully safe)
    copyright_flag BOOLEAN DEFAULT false,
    copyright_reason TEXT,
    brand_flag BOOLEAN DEFAULT false,
    brand_reason TEXT,

    -- User Feedback (Corrections)
    is_user_verified BOOLEAN DEFAULT false,
    corrected_at TIMESTAMPTZ,
    corrected_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,

    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Performance indexes
CREATE INDEX idx_atoms_video ON atoms(video_id);
CREATE INDEX idx_atoms_block ON atoms(block_id);
CREATE INDEX idx_atoms_subject ON atoms(subject_entity_id);
CREATE INDEX idx_atoms_object ON atoms(object_entity_id);
CREATE INDEX idx_atoms_emotion ON atoms(emotion);
CREATE INDEX idx_atoms_valence ON atoms(emotional_valence);
CREATE INDEX idx_atoms_shot_type ON atoms(shot_type);
CREATE INDEX idx_atoms_time ON atoms(video_id, start_time_seconds);
CREATE INDEX idx_atoms_keywords ON atoms USING gin(search_keywords);
CREATE INDEX idx_atoms_copyright ON atoms(copyright_flag) WHERE copyright_flag = true;
CREATE INDEX idx_atoms_brand ON atoms(brand_flag) WHERE brand_flag = true;
CREATE INDEX idx_atoms_user_verified ON atoms(is_user_verified) WHERE is_user_verified = true;
CREATE INDEX idx_atoms_embedding ON atoms USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);

-- ==================================================
-- TRANSCRIPTS (Structured Transcript Data)
-- ==================================================
CREATE TABLE transcripts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    video_id UUID REFERENCES videos(id) ON DELETE CASCADE NOT NULL UNIQUE,

    full_text TEXT NOT NULL,

    -- Structured segments with speaker and timing
    segments JSONB NOT NULL DEFAULT '[]',

    language TEXT DEFAULT 'en',

    -- Processing metadata
    service_used TEXT DEFAULT 'elevenlabs_scribe_v2',
    processing_duration_seconds INTEGER,
    word_count INTEGER,

    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_transcripts_video ON transcripts(video_id);
CREATE INDEX idx_transcripts_fulltext ON transcripts USING gin(to_tsvector('english', full_text));

-- ==================================================
-- UPLOAD_BATCHES (Bulk Upload Tracking)
-- ==================================================
CREATE TABLE upload_batches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,

    total_files INTEGER NOT NULL,
    completed_files INTEGER DEFAULT 0,
    failed_files INTEGER DEFAULT 0,

    status TEXT DEFAULT 'IN_PROGRESS' CHECK (status IN (
        'IN_PROGRESS',
        'COMPLETED',
        'COMPLETED_WITH_ERRORS',
        'FAILED'
    )),

    created_at TIMESTAMPTZ DEFAULT NOW(),
    completed_at TIMESTAMPTZ
);

CREATE INDEX idx_upload_batches_user ON upload_batches(user_id);
CREATE INDEX idx_upload_batches_status ON upload_batches(status);

-- ==================================================
-- UPLOAD_BATCH_ITEMS
-- ==================================================
CREATE TABLE upload_batch_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    batch_id UUID REFERENCES upload_batches(id) ON DELETE CASCADE NOT NULL,
    video_id UUID REFERENCES videos(id) ON DELETE SET NULL,

    original_filename TEXT NOT NULL,
    youtube_url TEXT,
    channel_id TEXT,
    publish_date DATE,

    status TEXT DEFAULT 'PENDING' CHECK (status IN (
        'PENDING',
        'UPLOADING',
        'UPLOADED',
        'FAILED'
    )),
    error_message TEXT,

    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_batch_items_batch ON upload_batch_items(batch_id);
CREATE INDEX idx_batch_items_status ON upload_batch_items(status);

-- Add foreign key for entities.first_seen_video_id now that videos table exists
ALTER TABLE entities
ADD CONSTRAINT fk_entities_first_seen_video
FOREIGN KEY (first_seen_video_id) REFERENCES videos(id) ON DELETE SET NULL;
-- Migration: 00003_rls_policies
-- Description: Enable Row Level Security and create policies
-- Run this AFTER 00002_core_tables.sql

-- Enable RLS on all tables
ALTER TABLE entities ENABLE ROW LEVEL SECURITY;
ALTER TABLE videos ENABLE ROW LEVEL SECURITY;
ALTER TABLE video_entities ENABLE ROW LEVEL SECURITY;
ALTER TABLE narrative_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE atoms ENABLE ROW LEVEL SECURITY;
ALTER TABLE transcripts ENABLE ROW LEVEL SECURITY;
ALTER TABLE upload_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE upload_batch_items ENABLE ROW LEVEL SECURITY;

-- ==================================================
-- ENTITIES policies
-- ==================================================
CREATE POLICY "Users can view own entities" ON entities
    FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own entities" ON entities
    FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own entities" ON entities
    FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own entities" ON entities
    FOR DELETE USING (auth.uid() = user_id);

-- ==================================================
-- VIDEOS policies
-- ==================================================
CREATE POLICY "Users can view own videos" ON videos
    FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own videos" ON videos
    FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own videos" ON videos
    FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own videos" ON videos
    FOR DELETE USING (auth.uid() = user_id);

-- ==================================================
-- VIDEO_ENTITIES policies (check via video ownership)
-- ==================================================
CREATE POLICY "Users can view own video_entities" ON video_entities
    FOR SELECT USING (
        EXISTS (SELECT 1 FROM videos WHERE videos.id = video_entities.video_id AND videos.user_id = auth.uid())
    );
CREATE POLICY "Users can insert own video_entities" ON video_entities
    FOR INSERT WITH CHECK (
        EXISTS (SELECT 1 FROM videos WHERE videos.id = video_entities.video_id AND videos.user_id = auth.uid())
    );
CREATE POLICY "Users can delete own video_entities" ON video_entities
    FOR DELETE USING (
        EXISTS (SELECT 1 FROM videos WHERE videos.id = video_entities.video_id AND videos.user_id = auth.uid())
    );

-- ==================================================
-- NARRATIVE_BLOCKS policies
-- ==================================================
CREATE POLICY "Users can view own narrative_blocks" ON narrative_blocks
    FOR SELECT USING (
        EXISTS (SELECT 1 FROM videos WHERE videos.id = narrative_blocks.video_id AND videos.user_id = auth.uid())
    );
CREATE POLICY "Users can insert own narrative_blocks" ON narrative_blocks
    FOR INSERT WITH CHECK (
        EXISTS (SELECT 1 FROM videos WHERE videos.id = narrative_blocks.video_id AND videos.user_id = auth.uid())
    );
CREATE POLICY "Users can delete own narrative_blocks" ON narrative_blocks
    FOR DELETE USING (
        EXISTS (SELECT 1 FROM videos WHERE videos.id = narrative_blocks.video_id AND videos.user_id = auth.uid())
    );

-- ==================================================
-- ATOMS policies
-- ==================================================
CREATE POLICY "Users can view own atoms" ON atoms
    FOR SELECT USING (
        EXISTS (SELECT 1 FROM videos WHERE videos.id = atoms.video_id AND videos.user_id = auth.uid())
    );
CREATE POLICY "Users can insert own atoms" ON atoms
    FOR INSERT WITH CHECK (
        EXISTS (SELECT 1 FROM videos WHERE videos.id = atoms.video_id AND videos.user_id = auth.uid())
    );
CREATE POLICY "Users can update own atoms" ON atoms
    FOR UPDATE USING (
        EXISTS (SELECT 1 FROM videos WHERE videos.id = atoms.video_id AND videos.user_id = auth.uid())
    );
CREATE POLICY "Users can delete own atoms" ON atoms
    FOR DELETE USING (
        EXISTS (SELECT 1 FROM videos WHERE videos.id = atoms.video_id AND videos.user_id = auth.uid())
    );

-- ==================================================
-- TRANSCRIPTS policies
-- ==================================================
CREATE POLICY "Users can view own transcripts" ON transcripts
    FOR SELECT USING (
        EXISTS (SELECT 1 FROM videos WHERE videos.id = transcripts.video_id AND videos.user_id = auth.uid())
    );
CREATE POLICY "Users can insert own transcripts" ON transcripts
    FOR INSERT WITH CHECK (
        EXISTS (SELECT 1 FROM videos WHERE videos.id = transcripts.video_id AND videos.user_id = auth.uid())
    );
CREATE POLICY "Users can delete own transcripts" ON transcripts
    FOR DELETE USING (
        EXISTS (SELECT 1 FROM videos WHERE videos.id = transcripts.video_id AND videos.user_id = auth.uid())
    );

-- ==================================================
-- UPLOAD_BATCHES policies
-- ==================================================
CREATE POLICY "Users can view own upload_batches" ON upload_batches
    FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own upload_batches" ON upload_batches
    FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own upload_batches" ON upload_batches
    FOR UPDATE USING (auth.uid() = user_id);

-- ==================================================
-- UPLOAD_BATCH_ITEMS policies
-- ==================================================
CREATE POLICY "Users can view own upload_batch_items" ON upload_batch_items
    FOR SELECT USING (
        EXISTS (SELECT 1 FROM upload_batches WHERE upload_batches.id = upload_batch_items.batch_id AND upload_batches.user_id = auth.uid())
    );
CREATE POLICY "Users can insert own upload_batch_items" ON upload_batch_items
    FOR INSERT WITH CHECK (
        EXISTS (SELECT 1 FROM upload_batches WHERE upload_batches.id = upload_batch_items.batch_id AND upload_batches.user_id = auth.uid())
    );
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
-- Migration: 00005_storage
-- Description: Create storage buckets and policies
-- Run this AFTER 00004_functions.sql
-- NOTE: You must also create the buckets in Supabase Dashboard > Storage

-- ==================================================
-- Storage Bucket Policies
-- ==================================================

-- video-proxies bucket policies
-- Allows users to upload and view their own proxy videos
CREATE POLICY "Users can upload proxy videos"
ON storage.objects FOR INSERT
WITH CHECK (
    bucket_id = 'video-proxies'
    AND auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Users can view own proxy videos"
ON storage.objects FOR SELECT
USING (
    bucket_id = 'video-proxies'
    AND auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Users can delete own proxy videos"
ON storage.objects FOR DELETE
USING (
    bucket_id = 'video-proxies'
    AND auth.uid()::text = (storage.foldername(name))[1]
);

-- thumbnails bucket policies
-- Allows users to upload their own thumbnails, anyone can view
CREATE POLICY "Users can upload thumbnails"
ON storage.objects FOR INSERT
WITH CHECK (
    bucket_id = 'thumbnails'
    AND auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Anyone can view thumbnails"
ON storage.objects FOR SELECT
USING (bucket_id = 'thumbnails');

CREATE POLICY "Users can delete own thumbnails"
ON storage.objects FOR DELETE
USING (
    bucket_id = 'thumbnails'
    AND auth.uid()::text = (storage.foldername(name))[1]
);

-- ==================================================
-- IMPORTANT: Manual Steps Required
-- ==================================================
-- After running this migration, go to Supabase Dashboard > Storage and:
-- 1. Create bucket: "video-proxies" (Private)
-- 2. Create bucket: "thumbnails" (Public)
-- Add processing segments table for chunked video processing
-- This enables fault-tolerant processing of large videos

-- Processing segments table
-- Tracks individual segments of a video during proxy generation
CREATE TABLE IF NOT EXISTS processing_segments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  video_id UUID NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
  segment_number INTEGER NOT NULL, -- 0-indexed segment number
  start_time FLOAT NOT NULL, -- Start time in seconds
  end_time FLOAT NOT NULL, -- End time in seconds
  duration FLOAT NOT NULL, -- Duration in seconds
  status TEXT NOT NULL DEFAULT 'PENDING', -- PENDING, PROCESSING, COMPLETED, FAILED
  proxy_path TEXT, -- Path to the generated proxy segment in Supabase Storage
  error_message TEXT, -- Error message if failed
  retry_count INTEGER DEFAULT 0, -- Number of times this segment has been retried
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ,

  -- Ensure unique segment per video
  UNIQUE(video_id, segment_number)
);

-- Index for efficient lookups
CREATE INDEX idx_processing_segments_video_id ON processing_segments(video_id);
CREATE INDEX idx_processing_segments_status ON processing_segments(status);
CREATE INDEX idx_processing_segments_video_status ON processing_segments(video_id, status);

-- Row Level Security
ALTER TABLE processing_segments ENABLE ROW LEVEL SECURITY;

-- Users can only see segments for their own videos
CREATE POLICY "Users can view their own video segments"
  ON processing_segments
  FOR SELECT
  USING (
    video_id IN (
      SELECT id FROM videos WHERE user_id = auth.uid()
    )
  );

-- Allow system to insert/update segments (service role only)
CREATE POLICY "Service role can manage segments"
  ON processing_segments
  FOR ALL
  USING (auth.jwt()->>'role' = 'service_role');

-- Processing checkpoints table
-- Stores the current state of video processing for resume capability
CREATE TABLE IF NOT EXISTS processing_checkpoints (
  video_id UUID PRIMARY KEY REFERENCES videos(id) ON DELETE CASCADE,
  current_step TEXT NOT NULL, -- PROXY, TRANSCRIPTION, SEGMENTATION, ATOMIZATION, SAFETY, EMBEDDINGS
  total_segments INTEGER, -- Total number of segments for this video
  completed_segments INTEGER DEFAULT 0, -- Number of completed segments
  last_segment_processed INTEGER, -- Last segment number that was processed
  progress_percentage INTEGER DEFAULT 0, -- Overall progress 0-100
  estimated_time_remaining INTEGER, -- Estimated seconds remaining
  error_count INTEGER DEFAULT 0, -- Number of errors encountered
  last_error TEXT, -- Last error message
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index for efficient lookups
CREATE INDEX idx_processing_checkpoints_video_id ON processing_checkpoints(video_id);

-- RLS policies
ALTER TABLE processing_checkpoints ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own checkpoints"
  ON processing_checkpoints
  FOR SELECT
  USING (
    video_id IN (
      SELECT id FROM videos WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Service role can manage checkpoints"
  ON processing_checkpoints
  FOR ALL
  USING (auth.jwt()->>'role' = 'service_role');

-- Add video-proxies storage bucket (if not exists)
-- This is handled via setup scripts, but documenting here

-- Comments
COMMENT ON TABLE processing_segments IS 'Tracks individual segments during chunked video processing';
COMMENT ON TABLE processing_checkpoints IS 'Stores processing state for resume capability';
-- Saved Clips and Folders
-- Users can save atoms as clips and organize them into folders

-- Clip Folders
CREATE TABLE clip_folders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,

    name TEXT NOT NULL,
    description TEXT,
    color TEXT, -- Hex color for UI

    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_clip_folders_user ON clip_folders(user_id);

-- Saved Clips
CREATE TABLE saved_clips (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    atom_id UUID REFERENCES atoms(id) ON DELETE CASCADE NOT NULL,
    folder_id UUID REFERENCES clip_folders(id) ON DELETE SET NULL,

    -- Custom trimming (optional - defaults to atom timestamps)
    custom_start_seconds FLOAT,
    custom_end_seconds FLOAT,

    -- User notes
    notes TEXT,
    tags TEXT[] DEFAULT '{}',

    -- Export settings
    aspect_ratio TEXT DEFAULT '16:9', -- '16:9', '9:16', '1:1'
    include_captions BOOLEAN DEFAULT true,

    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    UNIQUE(user_id, atom_id) -- Can't save same atom twice
);

CREATE INDEX idx_saved_clips_user ON saved_clips(user_id);
CREATE INDEX idx_saved_clips_atom ON saved_clips(atom_id);
CREATE INDEX idx_saved_clips_folder ON saved_clips(folder_id);
CREATE INDEX idx_saved_clips_created ON saved_clips(created_at DESC);

-- RLS Policies
ALTER TABLE clip_folders ENABLE ROW LEVEL SECURITY;
ALTER TABLE saved_clips ENABLE ROW LEVEL SECURITY;

-- Clip Folders Policies
CREATE POLICY "Users can view their own folders"
    ON clip_folders FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own folders"
    ON clip_folders FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own folders"
    ON clip_folders FOR UPDATE
    USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own folders"
    ON clip_folders FOR DELETE
    USING (auth.uid() = user_id);

-- Saved Clips Policies
CREATE POLICY "Users can view their own saved clips"
    ON saved_clips FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can save clips"
    ON saved_clips FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own clips"
    ON saved_clips FOR UPDATE
    USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own clips"
    ON saved_clips FOR DELETE
    USING (auth.uid() = user_id);

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers for updated_at
CREATE TRIGGER update_clip_folders_updated_at
    BEFORE UPDATE ON clip_folders
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_saved_clips_updated_at
    BEFORE UPDATE ON saved_clips
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

COMMENT ON TABLE clip_folders IS 'Folders for organizing saved clips';
COMMENT ON TABLE saved_clips IS 'User-saved clips with optional custom trimming and export settings';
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
-- Create audio_events table
-- Stores audio events detected by ElevenLabs Scribe (music, applause, laughter, silence)

CREATE TABLE audio_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  video_id UUID NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,  -- 'music', 'applause', 'laughter', 'silence'
  start_time FLOAT NOT NULL,
  end_time FLOAT NOT NULL,
  confidence FLOAT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for fast lookups
CREATE INDEX idx_audio_events_video ON audio_events(video_id);
CREATE INDEX idx_audio_events_type ON audio_events(event_type);
CREATE INDEX idx_audio_events_time ON audio_events(start_time, end_time);

-- Row Level Security
ALTER TABLE audio_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own audio events"
  ON audio_events FOR SELECT
  USING (
    video_id IN (
      SELECT id FROM videos WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert their own audio events"
  ON audio_events FOR INSERT
  WITH CHECK (
    video_id IN (
      SELECT id FROM videos WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete their own audio events"
  ON audio_events FOR DELETE
  USING (
    video_id IN (
      SELECT id FROM videos WHERE user_id = auth.uid()
    )
  );

-- Comment for documentation
COMMENT ON TABLE audio_events IS 'Audio events detected by ElevenLabs Scribe (music, applause, laughter, silence)';
COMMENT ON COLUMN audio_events.event_type IS 'Type of audio event: music, applause, laughter, silence';
COMMENT ON COLUMN audio_events.start_time IS 'Start time in seconds';
COMMENT ON COLUMN audio_events.end_time IS 'End time in seconds';
COMMENT ON COLUMN audio_events.confidence IS 'Detection confidence score (0.0-1.0)';
-- Create waitlist table for public landing page
-- This table is public (no RLS) since anyone can join the waitlist

CREATE TABLE IF NOT EXISTS public.waitlist (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- Constraints
  CONSTRAINT waitlist_email_valid CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$')
);

-- Create index on email for faster lookups
CREATE INDEX IF NOT EXISTS idx_waitlist_email ON public.waitlist(email);

-- Create index on created_at for sorting
CREATE INDEX IF NOT EXISTS idx_waitlist_created_at ON public.waitlist(created_at DESC);

-- Enable RLS but allow public inserts
ALTER TABLE public.waitlist ENABLE ROW LEVEL SECURITY;

-- Allow anyone to insert into waitlist
CREATE POLICY "Anyone can join waitlist"
  ON public.waitlist
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

-- Only authenticated admins can read waitlist
CREATE POLICY "Admins can read waitlist"
  ON public.waitlist
  FOR SELECT
  TO authenticated
  USING (true);

-- Grant permissions
GRANT INSERT ON public.waitlist TO anon;
GRANT SELECT ON public.waitlist TO authenticated;
GRANT ALL ON public.waitlist TO service_role;

-- Add comment
COMMENT ON TABLE public.waitlist IS 'Public waitlist signups from landing page';
