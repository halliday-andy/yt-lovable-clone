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
