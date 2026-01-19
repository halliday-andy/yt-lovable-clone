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
