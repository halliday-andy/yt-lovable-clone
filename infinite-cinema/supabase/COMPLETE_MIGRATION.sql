-- ============================================================================
-- INFINITE CINEMA - COMPLETE DATABASE MIGRATION
-- ============================================================================
-- Instructions:
-- 1. Go to: https://supabase.com/dashboard/project/fijyqvfjmegunhagbetf/sql/new
-- 2. Copy this ENTIRE file
-- 3. Paste into the SQL Editor
-- 4. Click "Run" (or press Ctrl+Enter)
-- 5. Then create storage buckets manually (see bottom of file)
-- ============================================================================

-- ==================================================
-- STEP 1: EXTENSIONS
-- ==================================================

-- Enable vector extension for embeddings (1536-dimension vectors)
CREATE EXTENSION IF NOT EXISTS vector;

-- Enable trigram extension for fuzzy text search
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- ==================================================
-- STEP 2: CORE TABLES
-- ==================================================

-- ENTITIES (The Knowledge Graph Nodes)
CREATE TABLE entities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,

    name TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('PERSON', 'LOCATION', 'OBJECT', 'CONCEPT')),
    description TEXT,
    aliases TEXT[] DEFAULT '{}',
    attributes JSONB DEFAULT '{}',

    first_seen_video_id UUID,
    embedding vector(1536),

    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    UNIQUE(user_id, name, type)
);

CREATE INDEX idx_entities_user ON entities(user_id);
CREATE INDEX idx_entities_name ON entities USING gin(name gin_trgm_ops);
CREATE INDEX idx_entities_type ON entities(type);
CREATE INDEX idx_entities_embedding ON entities USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);

-- VIDEOS (The Source Files)
CREATE TABLE videos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,

    title TEXT NOT NULL,
    description TEXT,

    youtube_url TEXT,
    channel_id TEXT,
    publish_date DATE,

    s3_master_key TEXT NOT NULL,
    supabase_proxy_path TEXT,
    thumbnail_path TEXT,

    duration_seconds FLOAT,
    resolution_width INTEGER,
    resolution_height INTEGER,
    file_size_bytes BIGINT,
    codec TEXT,

    transcript_json JSONB,

    status TEXT DEFAULT 'UPLOADED' CHECK (status IN (
        'UPLOADED', 'PROXY_GENERATING', 'PROXY_READY', 'TRANSCRIBING',
        'ANALYZING', 'INDEXING', 'READY', 'ERROR'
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

-- VIDEO_ENTITIES (Junction Table)
CREATE TABLE video_entities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    video_id UUID REFERENCES videos(id) ON DELETE CASCADE NOT NULL,
    entity_id UUID REFERENCES entities(id) ON DELETE CASCADE NOT NULL,

    role TEXT,
    first_appearance_seconds FLOAT,
    mention_count INTEGER DEFAULT 1,
    confidence FLOAT DEFAULT 1.0,

    created_at TIMESTAMPTZ DEFAULT NOW(),

    UNIQUE(video_id, entity_id)
);

CREATE INDEX idx_video_entities_video ON video_entities(video_id);
CREATE INDEX idx_video_entities_entity ON video_entities(entity_id);

-- NARRATIVE_BLOCKS (The Semantic Chapters)
CREATE TABLE narrative_blocks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    video_id UUID REFERENCES videos(id) ON DELETE CASCADE NOT NULL,

    title TEXT NOT NULL,
    description TEXT,
    semantic_label TEXT,

    start_time_seconds FLOAT NOT NULL,
    end_time_seconds FLOAT NOT NULL,

    themes TEXT[] DEFAULT '{}',
    mood TEXT,

    sequence_order INTEGER NOT NULL,
    embedding vector(1536),

    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_narrative_blocks_video ON narrative_blocks(video_id);
CREATE INDEX idx_narrative_blocks_time ON narrative_blocks(video_id, start_time_seconds);
CREATE INDEX idx_narrative_blocks_embedding ON narrative_blocks USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);

-- ATOMS (The Searchable Moments)
CREATE TABLE atoms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    video_id UUID REFERENCES videos(id) ON DELETE CASCADE NOT NULL,
    block_id UUID REFERENCES narrative_blocks(id) ON DELETE SET NULL,

    subject_entity_id UUID REFERENCES entities(id) ON DELETE SET NULL,
    subject_text TEXT,

    action TEXT NOT NULL,
    object_text TEXT,
    object_entity_id UUID REFERENCES entities(id) ON DELETE SET NULL,

    thought_signature TEXT,
    visual_cue_prediction TEXT,

    emotion TEXT,
    emotional_valence TEXT CHECK (emotional_valence IN ('positive', 'negative', 'neutral', 'mixed')),
    emotion_intensity FLOAT,

    shot_type TEXT,
    camera_movement TEXT,
    camera_angle TEXT,
    lighting TEXT,
    audio_texture TEXT,

    start_time_seconds FLOAT NOT NULL,
    end_time_seconds FLOAT NOT NULL,

    transcript_excerpt TEXT,
    search_keywords TEXT[] DEFAULT '{}',
    embedding vector(1536),
    confidence FLOAT DEFAULT 1.0,

    safety_score FLOAT,
    copyright_flag BOOLEAN DEFAULT false,
    copyright_reason TEXT,
    brand_flag BOOLEAN DEFAULT false,
    brand_reason TEXT,

    is_user_verified BOOLEAN DEFAULT false,
    corrected_at TIMESTAMPTZ,
    corrected_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,

    created_at TIMESTAMPTZ DEFAULT NOW()
);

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

-- TRANSCRIPTS (Structured Transcript Data)
CREATE TABLE transcripts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    video_id UUID REFERENCES videos(id) ON DELETE CASCADE NOT NULL UNIQUE,

    full_text TEXT NOT NULL,
    segments JSONB NOT NULL DEFAULT '[]',
    language TEXT DEFAULT 'en',

    service_used TEXT DEFAULT 'elevenlabs_scribe_v2',
    processing_duration_seconds INTEGER,
    word_count INTEGER,

    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_transcripts_video ON transcripts(video_id);
CREATE INDEX idx_transcripts_fulltext ON transcripts USING gin(to_tsvector('english', full_text));

-- UPLOAD_BATCHES (Bulk Upload Tracking)
CREATE TABLE upload_batches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,

    total_files INTEGER NOT NULL,
    completed_files INTEGER DEFAULT 0,
    failed_files INTEGER DEFAULT 0,

    status TEXT DEFAULT 'IN_PROGRESS' CHECK (status IN (
        'IN_PROGRESS', 'COMPLETED', 'COMPLETED_WITH_ERRORS', 'FAILED'
    )),

    created_at TIMESTAMPTZ DEFAULT NOW(),
    completed_at TIMESTAMPTZ
);

CREATE INDEX idx_upload_batches_user ON upload_batches(user_id);
CREATE INDEX idx_upload_batches_status ON upload_batches(status);

-- UPLOAD_BATCH_ITEMS
CREATE TABLE upload_batch_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    batch_id UUID REFERENCES upload_batches(id) ON DELETE CASCADE NOT NULL,
    video_id UUID REFERENCES videos(id) ON DELETE SET NULL,

    original_filename TEXT NOT NULL,
    youtube_url TEXT,
    channel_id TEXT,
    publish_date DATE,

    status TEXT DEFAULT 'PENDING' CHECK (status IN (
        'PENDING', 'UPLOADING', 'UPLOADED', 'FAILED'
    )),
    error_message TEXT,

    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_batch_items_batch ON upload_batch_items(batch_id);
CREATE INDEX idx_batch_items_status ON upload_batch_items(status);

-- Add foreign key for entities.first_seen_video_id
ALTER TABLE entities
ADD CONSTRAINT fk_entities_first_seen_video
FOREIGN KEY (first_seen_video_id) REFERENCES videos(id) ON DELETE SET NULL;

-- ==================================================
-- STEP 3: ROW LEVEL SECURITY POLICIES
-- ==================================================

ALTER TABLE entities ENABLE ROW LEVEL SECURITY;
ALTER TABLE videos ENABLE ROW LEVEL SECURITY;
ALTER TABLE video_entities ENABLE ROW LEVEL SECURITY;
ALTER TABLE narrative_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE atoms ENABLE ROW LEVEL SECURITY;
ALTER TABLE transcripts ENABLE ROW LEVEL SECURITY;
ALTER TABLE upload_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE upload_batch_items ENABLE ROW LEVEL SECURITY;

-- ENTITIES policies
CREATE POLICY "Users can view own entities" ON entities FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own entities" ON entities FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own entities" ON entities FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own entities" ON entities FOR DELETE USING (auth.uid() = user_id);

-- VIDEOS policies
CREATE POLICY "Users can view own videos" ON videos FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own videos" ON videos FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own videos" ON videos FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own videos" ON videos FOR DELETE USING (auth.uid() = user_id);

-- VIDEO_ENTITIES policies
CREATE POLICY "Users can view own video_entities" ON video_entities FOR SELECT USING (
    EXISTS (SELECT 1 FROM videos WHERE videos.id = video_entities.video_id AND videos.user_id = auth.uid())
);
CREATE POLICY "Users can insert own video_entities" ON video_entities FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM videos WHERE videos.id = video_entities.video_id AND videos.user_id = auth.uid())
);
CREATE POLICY "Users can delete own video_entities" ON video_entities FOR DELETE USING (
    EXISTS (SELECT 1 FROM videos WHERE videos.id = video_entities.video_id AND videos.user_id = auth.uid())
);

-- NARRATIVE_BLOCKS policies
CREATE POLICY "Users can view own narrative_blocks" ON narrative_blocks FOR SELECT USING (
    EXISTS (SELECT 1 FROM videos WHERE videos.id = narrative_blocks.video_id AND videos.user_id = auth.uid())
);
CREATE POLICY "Users can insert own narrative_blocks" ON narrative_blocks FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM videos WHERE videos.id = narrative_blocks.video_id AND videos.user_id = auth.uid())
);
CREATE POLICY "Users can delete own narrative_blocks" ON narrative_blocks FOR DELETE USING (
    EXISTS (SELECT 1 FROM videos WHERE videos.id = narrative_blocks.video_id AND videos.user_id = auth.uid())
);

-- ATOMS policies
CREATE POLICY "Users can view own atoms" ON atoms FOR SELECT USING (
    EXISTS (SELECT 1 FROM videos WHERE videos.id = atoms.video_id AND videos.user_id = auth.uid())
);
CREATE POLICY "Users can insert own atoms" ON atoms FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM videos WHERE videos.id = atoms.video_id AND videos.user_id = auth.uid())
);
CREATE POLICY "Users can update own atoms" ON atoms FOR UPDATE USING (
    EXISTS (SELECT 1 FROM videos WHERE videos.id = atoms.video_id AND videos.user_id = auth.uid())
);
CREATE POLICY "Users can delete own atoms" ON atoms FOR DELETE USING (
    EXISTS (SELECT 1 FROM videos WHERE videos.id = atoms.video_id AND videos.user_id = auth.uid())
);

-- TRANSCRIPTS policies
CREATE POLICY "Users can view own transcripts" ON transcripts FOR SELECT USING (
    EXISTS (SELECT 1 FROM videos WHERE videos.id = transcripts.video_id AND videos.user_id = auth.uid())
);
CREATE POLICY "Users can insert own transcripts" ON transcripts FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM videos WHERE videos.id = transcripts.video_id AND videos.user_id = auth.uid())
);
CREATE POLICY "Users can delete own transcripts" ON transcripts FOR DELETE USING (
    EXISTS (SELECT 1 FROM videos WHERE videos.id = transcripts.video_id AND videos.user_id = auth.uid())
);

-- UPLOAD_BATCHES policies
CREATE POLICY "Users can view own upload_batches" ON upload_batches FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own upload_batches" ON upload_batches FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own upload_batches" ON upload_batches FOR UPDATE USING (auth.uid() = user_id);

-- UPLOAD_BATCH_ITEMS policies
CREATE POLICY "Users can view own upload_batch_items" ON upload_batch_items FOR SELECT USING (
    EXISTS (SELECT 1 FROM upload_batches WHERE upload_batches.id = upload_batch_items.batch_id AND upload_batches.user_id = auth.uid())
);
CREATE POLICY "Users can insert own upload_batch_items" ON upload_batch_items FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM upload_batches WHERE upload_batches.id = upload_batch_items.batch_id AND upload_batches.user_id = auth.uid())
);

-- ==================================================
-- STEP 4: STORAGE POLICIES
-- ==================================================

-- video-proxies bucket policies
CREATE POLICY "Users can upload proxy videos" ON storage.objects FOR INSERT WITH CHECK (
    bucket_id = 'video-proxies' AND auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Users can view own proxy videos" ON storage.objects FOR SELECT USING (
    bucket_id = 'video-proxies' AND auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Users can delete own proxy videos" ON storage.objects FOR DELETE USING (
    bucket_id = 'video-proxies' AND auth.uid()::text = (storage.foldername(name))[1]
);

-- thumbnails bucket policies
CREATE POLICY "Users can upload thumbnails" ON storage.objects FOR INSERT WITH CHECK (
    bucket_id = 'thumbnails' AND auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Anyone can view thumbnails" ON storage.objects FOR SELECT USING (bucket_id = 'thumbnails');

CREATE POLICY "Users can delete own thumbnails" ON storage.objects FOR DELETE USING (
    bucket_id = 'thumbnails' AND auth.uid()::text = (storage.foldername(name))[1]
);

-- ============================================================================
-- MIGRATION COMPLETE!
-- ============================================================================
-- Now create storage buckets manually:
-- 1. Go to: https://supabase.com/dashboard/project/fijyqvfjmegunhagbetf/storage/buckets
-- 2. Click "New bucket"
-- 3. Create bucket: "video-proxies" (Private, uncheck "Public bucket")
-- 4. Create bucket: "thumbnails" (Public, check "Public bucket")
-- ============================================================================
