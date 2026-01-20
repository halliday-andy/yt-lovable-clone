# Integration Testing Guide

## Overview
This document outlines the integration tests required to verify all refactored features work correctly end-to-end.

## Prerequisites

### Required Services
- [ ] Redis running on port 6379 (`redis-server`)
- [ ] Supabase project configured with all migrations
- [ ] FFmpeg installed and in PATH
- [ ] Node.js environment with all dependencies (`npm install`)

### Required Environment Variables
```bash
# Supabase
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# AWS S3
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
AWS_REGION=
AWS_S3_BUCKET=

# AI Services
GOOGLE_AI_API_KEY=
ELEVENLABS_API_KEY=
OPENAI_API_KEY=

# Application
NEXT_PUBLIC_APP_URL=http://localhost:3000
NODE_ENV=development
```

### Test Videos Required
- [ ] Test video with clear facial expressions (for visual search)
- [ ] Test video with multiple speakers (for audio event detection)
- [ ] Long test video (2+ hours, for performance testing)
- [ ] Multiple short clips (for multi-clip compilation)

## Test Cases

### 1. Visual Search with Gemini Video Analysis

**Objective**: Verify Gemini is watching videos and extracting visual cues

**Test Steps**:
1. Upload a video with clear emotions/actions (person laughing, crying, angry, etc.)
2. Wait for processing to complete
3. Search for emotion: "find moments where someone is laughing"
4. Verify results include visual_cues field with emotion data
5. Verify results match actual video content (not just transcript)

**Expected Results**:
- Atoms include `visual_cues` field with detected emotions
- Search returns relevant moments even if emotion isn't mentioned in transcript
- `emotional_valence` is correctly classified

**SQL Verification**:
```sql
SELECT id, subject, action, visual_cues, emotional_valence
FROM atoms
WHERE video_id = 'YOUR_VIDEO_ID'
LIMIT 10;
```

**Pass Criteria**:
- ✅ visual_cues contains emotion keywords
- ✅ emotional_valence is not null
- ✅ Search finds moments based on visual content

---

### 2. Full Video Processing (No Chunking)

**Objective**: Verify videos are processed as complete files, not arbitrary chunks

**Test Steps**:
1. Upload a 30-minute video
2. Monitor processing logs
3. Check narrative_blocks table
4. Verify blocks span natural scene boundaries

**Expected Results**:
- No arbitrary 5-minute segment breaks
- Narrative blocks follow semantic boundaries (scene changes, topic shifts)
- All atoms reference correct narrative block IDs

**SQL Verification**:
```sql
-- Check narrative blocks span reasonable durations
SELECT
  id,
  title,
  start_time,
  end_time,
  (end_time - start_time) as duration_seconds,
  description
FROM narrative_blocks
WHERE video_id = 'YOUR_VIDEO_ID'
ORDER BY start_time;

-- Verify atoms reference valid blocks
SELECT COUNT(*)
FROM atoms
WHERE video_id = 'YOUR_VIDEO_ID'
AND narrative_block_id IS NULL;  -- Should be 0
```

**Pass Criteria**:
- ✅ No blocks with exactly 300s (5 min) duration unless semantically justified
- ✅ Block boundaries align with scene changes
- ✅ All atoms have valid narrative_block_id

---

### 3. Export Engine - Single Clip Extraction

**Objective**: Verify clips are extracted correctly from S3 masters

**Test Steps**:
1. Find a saved clip in the database
2. Open Ghost Editor for that clip
3. Set custom trim points (adjust start/end by ±5 seconds)
4. Set aspect ratio to 16:9
5. Disable captions
6. Click "Export Clip"
7. Download and verify output

**Expected Results**:
- Clip duration matches requested timestamps
- Video quality is high (from S3 master, not proxy)
- Aspect ratio is correct
- No captions burned in

**Manual Verification**:
- Open downloaded clip in media player
- Verify duration matches expected value
- Verify visual quality (should be crisp, not pixelated)
- Verify aspect ratio dimensions

**Pass Criteria**:
- ✅ Clip plays without errors
- ✅ Duration is accurate (±0.5s acceptable)
- ✅ Quality matches master source
- ✅ Aspect ratio is correct

---

### 4. Multi-Clip Compilation

**Objective**: Verify multiple clips can be combined into a single compilation

**Test Steps**:
1. Go to Clips page
2. Select 3-5 clips using checkboxes
3. Click "Edit Selected" button
4. Ghost Editor opens with timeline showing all clips
5. Reorder clips by dragging in timeline
6. Remove one clip using × button
7. Adjust trim handles on remaining clips
8. Set aspect ratio to 1:1 for all clips
9. Enable captions on all clips
10. Click "Export Compilation"
11. Download and verify output

**Expected Results**:
- Clips are concatenated in correct order
- Each clip respects its individual trim points
- All clips are converted to 1:1 aspect ratio
- Captions are burned in from transcript excerpts
- Transitions are seamless (no black frames between clips)

**Manual Verification**:
- Play downloaded compilation
- Verify clip order matches timeline
- Check each clip duration
- Verify captions appear and are readable
- Look for smooth transitions between clips

**Pass Criteria**:
- ✅ Compilation contains correct clips in correct order
- ✅ Total duration = sum of individual clip durations
- ✅ All clips are 1:1 aspect ratio
- ✅ Captions appear for each clip
- ✅ No artifacts or black frames between clips

---

### 5. Face Tracking for Vertical Videos

**Objective**: Verify face tracking works for 9:16 exports

**Test Steps**:
1. Find a clip with a person's face clearly visible
2. Open Ghost Editor
3. Set aspect ratio to 9:16
4. Enable "Face Tracking" toggle
5. Export clip
6. Download and verify output

**Expected Results**:
- Crop window follows face throughout clip
- Face remains centered in 9:16 frame
- Tracking is smooth (no jittery movements)

**Fallback Behavior** (if no faces detected):
- Should fall back to active region detection
- Should use center crop if active region also fails

**Manual Verification**:
- Play exported 9:16 video
- Verify face is centered in frame
- Check for smooth panning (no sudden jumps)
- If person moves, crop should follow them

**Pass Criteria**:
- ✅ Face is visible and centered throughout clip
- ✅ Tracking is smooth and natural
- ✅ Crop stays within video boundaries (no black bars)
- ✅ Fallback works if face detection fails

**SQL Verification**:
```sql
-- Check if face tracking data was stored
SELECT * FROM saved_clips
WHERE id = 'YOUR_CLIP_ID';
-- face_tracking_data field should contain crop window array
```

---

### 6. Manual Face Tracking Override

**Objective**: Verify manual X/Y offset controls work

**Test Steps**:
1. Open Ghost Editor with 9:16 clip
2. Enable Face Tracking
3. Adjust "X Offset" slider to move crop left/right
4. Adjust "Y Offset" slider to move crop up/down
5. Export and verify crop position

**Expected Results**:
- Offset values shift crop window accordingly
- Face may be off-center but still in frame
- Offsets are applied relative to auto-detected position

**Pass Criteria**:
- ✅ X offset moves crop horizontally
- ✅ Y offset moves crop vertically
- ✅ Crop doesn't exceed video boundaries

---

### 7. Audio Event Detection

**Objective**: Verify ElevenLabs audio events are captured and searchable

**Test Steps**:
1. Upload video with clear music, applause, or laughter
2. Wait for processing
3. Check audio_events table
4. Search for audio events: "find moments with background music"

**Expected Results**:
- audio_events table populated with detected events
- Timestamps align with actual audio occurrences
- Search can find moments by audio characteristics

**SQL Verification**:
```sql
SELECT
  event_type,
  start_time,
  end_time,
  confidence
FROM audio_events
WHERE video_id = 'YOUR_VIDEO_ID';
```

**Pass Criteria**:
- ✅ Events are detected and stored
- ✅ Timestamps are accurate
- ✅ Confidence scores are present

---

### 8. Large Video Processing

**Objective**: Verify system can handle 2+ hour videos

**Test Steps**:
1. Upload a 2-hour video
2. Monitor processing time and memory usage
3. Verify all pipeline steps complete successfully
4. Check atom count (should be 120-360 atoms for 2 hours)

**Expected Results**:
- Processing completes without timeout errors
- Memory usage stays reasonable (< 4GB)
- All narrative blocks and atoms are created
- Embeddings are generated for all atoms

**SQL Verification**:
```sql
-- Check video status
SELECT status, status_message, duration_seconds
FROM videos
WHERE id = 'YOUR_VIDEO_ID';

-- Count atoms (should be ~1-3 per minute)
SELECT COUNT(*) as atom_count
FROM atoms
WHERE video_id = 'YOUR_VIDEO_ID';

-- Count narrative blocks
SELECT COUNT(*) as block_count
FROM narrative_blocks
WHERE video_id = 'YOUR_VIDEO_ID';
```

**Pass Criteria**:
- ✅ Processing completes successfully
- ✅ Status = 'READY'
- ✅ Atom count is reasonable (120-360 for 2 hours)
- ✅ No timeout or memory errors

---

### 9. Dashboard Processing Queue

**Objective**: Verify real-time processing status display

**Test Steps**:
1. Start uploading a video
2. Navigate to Dashboard
3. Watch Processing Queue component
4. Verify progress updates in real-time

**Expected Results**:
- Video appears in queue immediately after upload
- Progress bar updates as processing advances
- Current step label changes (TRANSCRIBING → ANALYZING → INDEXING)
- Video disappears from queue when status = READY

**Pass Criteria**:
- ✅ Queue shows uploading videos
- ✅ Progress bar updates (polls every 5s)
- ✅ Step labels are accurate
- ✅ Completed videos are removed

---

### 10. Search Functionality

**Objective**: Verify semantic search works across all atom types

**Test Steps**:
1. Process multiple videos with diverse content
2. Test various search queries:
   - Simple action: "person walking"
   - Emotion: "happy moment"
   - Location: "in the kitchen"
   - Object: "holding a book"
   - Complex: "emotional conversation between two people"
3. Verify results are relevant
4. Check result snippets include context

**Expected Results**:
- Search returns relevant atoms ranked by similarity
- Results include transcript excerpts
- Visual cues are displayed when available
- Clicking result navigates to correct timestamp

**Pass Criteria**:
- ✅ Search returns results
- ✅ Results are semantically relevant
- ✅ Ranking makes sense (best matches first)
- ✅ Result cards show useful context

---

## Performance Benchmarks

### Expected Processing Times (Approximate)

| Task | 10-min video | 1-hour video | 2-hour video |
|------|--------------|--------------|--------------|
| Upload | 2-5 min | 10-30 min | 20-60 min |
| Transcription | 1-2 min | 5-10 min | 10-20 min |
| Segmentation | 30s-1 min | 3-5 min | 6-10 min |
| Atomization | 2-4 min | 10-20 min | 20-40 min |
| Embeddings | 30s | 2-3 min | 4-6 min |
| **Total** | **6-12 min** | **30-68 min** | **60-136 min** |

*Note: Times vary based on video complexity, server load, and API rate limits*

### Expected Atom Counts

- **Target**: 1-3 atoms per minute of video
- **10-minute video**: 10-30 atoms
- **1-hour video**: 60-180 atoms
- **2-hour video**: 120-360 atoms

---

## Test Execution Checklist

### Setup Phase
- [ ] Start Redis server
- [ ] Configure all environment variables
- [ ] Run database migrations
- [ ] Install all dependencies
- [ ] Prepare test videos

### Execution Phase
- [ ] Test 1: Visual Search ✅/❌
- [ ] Test 2: Full Video Processing ✅/❌
- [ ] Test 3: Single Clip Export ✅/❌
- [ ] Test 4: Multi-Clip Compilation ✅/❌
- [ ] Test 5: Face Tracking ✅/❌
- [ ] Test 6: Manual Override ✅/❌
- [ ] Test 7: Audio Events ✅/❌
- [ ] Test 8: Large Video ✅/❌
- [ ] Test 9: Dashboard Queue ✅/❌
- [ ] Test 10: Search ✅/❌

### Results
- Total Tests Passed: __/10
- Critical Failures: ____
- Minor Issues: ____
- Notes: ____

---

## Known Limitations

1. **OpenCV in Node.js**: Face detection uses `@techstark/opencv-js` which is optimized for browsers. Node.js implementation may be slower or less accurate. Consider using `opencv4nodejs` for production.

2. **Redis Required**: Background processing requires Redis. If Redis is not running, videos will fail at the processing stage.

3. **FFmpeg Required**: All video operations require FFmpeg to be installed and in PATH.

4. **API Rate Limits**:
   - Gemini: 2 RPM for video uploads
   - ElevenLabs: Varies by plan
   - OpenAI: 3000 TPM (tokens per minute)

5. **Memory Usage**: Large videos (2+ hours) may require 4-8GB RAM during processing.

6. **S3 Glacier Retrieval**: First access to S3 Glacier Instant Retrieval may have ~10ms latency.

---

## Troubleshooting

### Build Errors
- **Redis ECONNREFUSED**: Expected during build if Redis not running. Only affects worker.
- **ESLint warnings**: Non-blocking. Can be fixed later.
- **TypeScript errors**: Must be resolved before deployment.

### Processing Failures
- **Video stuck in PROCESSING**: Check worker logs, restart worker
- **Transcription timeout**: ElevenLabs may be rate-limited, retry
- **Atomization empty results**: Check Gemini API key and quota

### Export Failures
- **S3 download fails**: Verify AWS credentials and bucket permissions
- **FFmpeg command error**: Check video format compatibility
- **Supabase upload fails**: Verify storage bucket exists and is configured

---

## Next Steps After Testing

1. **Bug Fixes** (Task 21): Address any issues found during integration testing
2. **Performance Optimization**: Improve slow operations identified
3. **Production Deployment**: Set up production environment
4. **User Acceptance Testing**: Get feedback from real users
