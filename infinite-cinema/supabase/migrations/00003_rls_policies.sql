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
