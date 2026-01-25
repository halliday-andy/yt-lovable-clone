-- Create projects table
CREATE TABLE IF NOT EXISTS projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Create project_clips table (clips added to a project timeline)
CREATE TABLE IF NOT EXISTS project_clips (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  atom_id UUID NOT NULL REFERENCES atoms(id) ON DELETE CASCADE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  trim_start_seconds FLOAT,
  trim_end_seconds FLOAT,
  aspect_ratio TEXT NOT NULL DEFAULT '16:9' CHECK (aspect_ratio IN ('16:9', '9:16', '1:1')),
  crop_offset_x INTEGER DEFAULT 0 CHECK (crop_offset_x BETWEEN -100 AND 100),
  crop_offset_y INTEGER DEFAULT 0 CHECK (crop_offset_y BETWEEN -100 AND 100),
  face_tracking_data JSONB,
  transition_type TEXT DEFAULT 'none' CHECK (transition_type IN ('none', 'fade', 'crossfade')),
  transition_duration FLOAT DEFAULT 0.5,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Add indexes for performance
CREATE INDEX idx_projects_user_id ON projects(user_id);
CREATE INDEX idx_projects_created_at ON projects(created_at DESC);
CREATE INDEX idx_project_clips_project_id ON project_clips(project_id);
CREATE INDEX idx_project_clips_sort_order ON project_clips(project_id, sort_order);

-- Enable Row Level Security
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_clips ENABLE ROW LEVEL SECURITY;

-- RLS Policies for projects
CREATE POLICY "Users can view their own projects"
  ON projects FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own projects"
  ON projects FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own projects"
  ON projects FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own projects"
  ON projects FOR DELETE
  USING (auth.uid() = user_id);

-- RLS Policies for project_clips
CREATE POLICY "Users can view clips in their projects"
  ON project_clips FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM projects
      WHERE projects.id = project_clips.project_id
      AND projects.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can add clips to their projects"
  ON project_clips FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM projects
      WHERE projects.id = project_clips.project_id
      AND projects.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update clips in their projects"
  ON project_clips FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM projects
      WHERE projects.id = project_clips.project_id
      AND projects.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM projects
      WHERE projects.id = project_clips.project_id
      AND projects.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete clips from their projects"
  ON project_clips FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM projects
      WHERE projects.id = project_clips.project_id
      AND projects.user_id = auth.uid()
    )
  );

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to auto-update updated_at on projects
CREATE TRIGGER update_projects_updated_at
  BEFORE UPDATE ON projects
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
