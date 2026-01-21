-- Missing tables that need to be created
-- Run this in Supabase SQL Editor: https://supabase.com/dashboard/project/fijyqvfjmegunhagbetf/sql/new

-- ========================================
-- SAVED CLIPS TABLES
-- ========================================

-- Clip Folders
CREATE TABLE IF NOT EXISTS clip_folders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    color TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_clip_folders_user ON clip_folders(user_id);

-- Saved Clips
CREATE TABLE IF NOT EXISTS saved_clips (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    atom_id UUID REFERENCES atoms(id) ON DELETE CASCADE NOT NULL,
    folder_id UUID REFERENCES clip_folders(id) ON DELETE SET NULL,
    custom_start_seconds FLOAT,
    custom_end_seconds FLOAT,
    notes TEXT,
    tags TEXT[] DEFAULT '{}',
    aspect_ratio TEXT DEFAULT '16:9',
    include_captions BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, atom_id)
);

CREATE INDEX IF NOT EXISTS idx_saved_clips_user ON saved_clips(user_id);
CREATE INDEX IF NOT EXISTS idx_saved_clips_atom ON saved_clips(atom_id);
CREATE INDEX IF NOT EXISTS idx_saved_clips_folder ON saved_clips(folder_id);
CREATE INDEX IF NOT EXISTS idx_saved_clips_created ON saved_clips(created_at DESC);

-- RLS Policies
ALTER TABLE clip_folders ENABLE ROW LEVEL SECURITY;
ALTER TABLE saved_clips ENABLE ROW LEVEL SECURITY;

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

-- ========================================
-- AUDIO EVENTS TABLE
-- ========================================

CREATE TABLE IF NOT EXISTS audio_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  video_id UUID NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  start_time FLOAT NOT NULL,
  end_time FLOAT NOT NULL,
  confidence FLOAT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audio_events_video ON audio_events(video_id);
CREATE INDEX IF NOT EXISTS idx_audio_events_type ON audio_events(event_type);
CREATE INDEX IF NOT EXISTS idx_audio_events_time ON audio_events(start_time, end_time);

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

-- Comments
COMMENT ON TABLE clip_folders IS 'Folders for organizing saved clips';
COMMENT ON TABLE saved_clips IS 'User-saved clips with optional custom trimming and export settings';
COMMENT ON TABLE audio_events IS 'Audio events detected by ElevenLabs Scribe (music, applause, laughter, silence)';
