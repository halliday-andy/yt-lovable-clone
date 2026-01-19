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
