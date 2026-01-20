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
