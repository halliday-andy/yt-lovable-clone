# Database Schema - Infinite Cinema

> **IMPORTANT**: This is the authoritative SQL schema. Run this in Supabase SQL Editor.

## Prerequisites

```sql
-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pg_trgm;  -- For text search
```

## Core Tables

### 1. ENTITIES (The Knowledge Graph Nodes)

Stores people, places, and recurring concepts. This is the "Cast List" that grows over time.

```sql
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
```

### 2. VIDEOS (The Source Files)

```sql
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
```

### 3. VIDEO_ENTITIES (Junction Table)

Links videos to entities with role information.

```sql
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
```

### 4. NARRATIVE_BLOCKS (The Semantic Chapters)

Videos broken into logical scenes/segments (30s - 5 mins each).

```sql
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
```

### 5. ATOMS (The Searchable Moments)

The core table for vector search. Each atom is a specific, searchable moment.

```sql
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
    emotion TEXT,                   -- Primary emotion: "disgust", "joy", "fear", "surprise", "anger", "sadness"
    emotional_valence TEXT CHECK (emotional_valence IN ('positive', 'negative', 'neutral', 'mixed')),
    emotion_intensity FLOAT,        -- 0.0 to 1.0

    -- Technical/Cinematographic (The "Cinematographer" Analysis)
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
    copyright_reason TEXT,              -- e.g., "Detected: 'Shake it Off' by Taylor Swift"
    brand_flag BOOLEAN DEFAULT false,
    brand_reason TEXT,                  -- e.g., "Nike logo visible on shirt"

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

-- Vector similarity search index
CREATE INDEX idx_atoms_embedding ON atoms USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);
```

### 6. TRANSCRIPTS (Structured Transcript Data)

Separate table for queryable transcript segments.

```sql
CREATE TABLE transcripts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    video_id UUID REFERENCES videos(id) ON DELETE CASCADE NOT NULL UNIQUE,

    full_text TEXT NOT NULL,

    -- Structured segments with speaker and timing
    segments JSONB NOT NULL DEFAULT '[]',
    -- segments format: [{"start": 0.0, "end": 5.2, "speaker": "Kara", "text": "Hello!", "confidence": 0.95}]

    language TEXT DEFAULT 'en',

    -- Processing metadata
    service_used TEXT DEFAULT 'elevenlabs_scribe_v2',
    processing_duration_seconds INTEGER,
    word_count INTEGER,

    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_transcripts_video ON transcripts(video_id);
CREATE INDEX idx_transcripts_fulltext ON transcripts USING gin(to_tsvector('english', full_text));
```

### 7. UPLOAD_BATCHES (Bulk Upload Tracking)

```sql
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
```

### 8. UPLOAD_BATCH_ITEMS

```sql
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
```

---

## Row Level Security (RLS) Policies

```sql
-- Enable RLS on all tables
ALTER TABLE entities ENABLE ROW LEVEL SECURITY;
ALTER TABLE videos ENABLE ROW LEVEL SECURITY;
ALTER TABLE video_entities ENABLE ROW LEVEL SECURITY;
ALTER TABLE narrative_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE atoms ENABLE ROW LEVEL SECURITY;
ALTER TABLE transcripts ENABLE ROW LEVEL SECURITY;
ALTER TABLE upload_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE upload_batch_items ENABLE ROW LEVEL SECURITY;

-- ENTITIES policies
CREATE POLICY "Users can view own entities" ON entities
    FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own entities" ON entities
    FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own entities" ON entities
    FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own entities" ON entities
    FOR DELETE USING (auth.uid() = user_id);

-- VIDEOS policies
CREATE POLICY "Users can view own videos" ON videos
    FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own videos" ON videos
    FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own videos" ON videos
    FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own videos" ON videos
    FOR DELETE USING (auth.uid() = user_id);

-- VIDEO_ENTITIES policies (check via video ownership)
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

-- NARRATIVE_BLOCKS policies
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

-- ATOMS policies
CREATE POLICY "Users can view own atoms" ON atoms
    FOR SELECT USING (
        EXISTS (SELECT 1 FROM videos WHERE videos.id = atoms.video_id AND videos.user_id = auth.uid())
    );
CREATE POLICY "Users can insert own atoms" ON atoms
    FOR INSERT WITH CHECK (
        EXISTS (SELECT 1 FROM videos WHERE videos.id = atoms.video_id AND videos.user_id = auth.uid())
    );
CREATE POLICY "Users can delete own atoms" ON atoms
    FOR DELETE USING (
        EXISTS (SELECT 1 FROM videos WHERE videos.id = atoms.video_id AND videos.user_id = auth.uid())
    );

-- TRANSCRIPTS policies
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

-- UPLOAD_BATCHES policies
CREATE POLICY "Users can view own upload_batches" ON upload_batches
    FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own upload_batches" ON upload_batches
    FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own upload_batches" ON upload_batches
    FOR UPDATE USING (auth.uid() = user_id);

-- UPLOAD_BATCH_ITEMS policies
CREATE POLICY "Users can view own upload_batch_items" ON upload_batch_items
    FOR SELECT USING (
        EXISTS (SELECT 1 FROM upload_batches WHERE upload_batches.id = upload_batch_items.batch_id AND upload_batches.user_id = auth.uid())
    );
CREATE POLICY "Users can insert own upload_batch_items" ON upload_batch_items
    FOR INSERT WITH CHECK (
        EXISTS (SELECT 1 FROM upload_batches WHERE upload_batches.id = upload_batch_items.batch_id AND upload_batches.user_id = auth.uid())
    );
```

---

## Utility Functions

```sql
-- Function to update updated_at timestamp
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

-- Function for semantic search on atoms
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
```

---

## Storage Buckets (Supabase)

Create these buckets in Supabase Dashboard > Storage:

1. **`video-proxies`** - Public bucket for 480p proxy files
   - Policy: Users can upload to `{user_id}/*`
   - Policy: Users can read their own files

2. **`thumbnails`** - Public bucket for video thumbnails
   - Policy: Users can upload to `{user_id}/*`
   - Policy: Public read access

```sql
-- Storage policies (run in SQL editor)
-- Note: Replace with actual bucket IDs after creation

-- video-proxies bucket policies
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

-- thumbnails bucket policies
CREATE POLICY "Users can upload thumbnails"
ON storage.objects FOR INSERT
WITH CHECK (
    bucket_id = 'thumbnails'
    AND auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Anyone can view thumbnails"
ON storage.objects FOR SELECT
USING (bucket_id = 'thumbnails');
```
