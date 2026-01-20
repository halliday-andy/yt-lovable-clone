# End-to-End Flow: MP4 Upload → Highlight Video Download

**Complete user journey from video upload to downloading a highlight clip**

---

## Flow Overview

```
1. User uploads MP4 + YouTube metadata
2. Master file stored in S3 Glacier
3. Background worker processes video:
   - Downloads from S3 (streaming)
   - Generates 480p proxy segments
   - Transcribes audio with speaker diarization
   - AI analyzes and extracts "atoms" (searchable moments)
   - Generates embeddings for semantic search
4. User searches: "funny moment where Kara eats weird food"
5. System returns matching atoms with timestamps
6. User selects clip and customizes (aspect ratio, captions)
7. System extracts clip from S3 master (conform)
8. User downloads final highlight video
```

---

## Detailed Step-by-Step Flow

### **PHASE 1: UPLOAD**

#### Step 1.1: User submits upload form
**Location:** Frontend upload page

**User inputs:**
- MP4 file
- YouTube URL
- YouTube Channel ID
- Publish date
- Title
- Description

**Frontend action:**
```typescript
const formData = new FormData();
formData.append('file', videoFile);
formData.append('metadata', JSON.stringify({
  youtube_url: 'https://youtube.com/watch?v=abc123',
  youtube_channel_id: 'UCxxx',
  publish_date: '2024-01-15',
  title: 'My Video',
  description: 'Description'
}));

const response = await fetch('/api/videos/upload', {
  method: 'POST',
  body: formData
});
```

---

#### Step 1.2: API receives upload
**File:** `src/app/api/videos/upload/route.ts`

**Process:**
1. Authenticate user (Supabase Auth)
2. Validate file type (must be MP4)
3. Create video record in database (status: UPLOADED)
4. Upload master file to S3 Glacier
5. Update video record with S3 key
6. **Enqueue processing job** (BullMQ)
7. Return success to user immediately

**Database state after upload:**
```sql
INSERT INTO videos (
  id,              -- UUID generated
  user_id,         -- From auth
  title,           -- From metadata
  youtube_url,     -- From metadata
  s3_master_key,   -- S3 path: "userId/videoId/master.mp4"
  file_size_bytes, -- File size
  status           -- 'UPLOADED'
)
```

**S3 state:**
```
Bucket: infinite-cinema-masters
Key: {userId}/{videoId}/master.mp4
Size: 150MB - 10GB (original 1080p/720p)
Storage Class: Glacier Instant Retrieval
```

**Job queue:**
```
Redis Queue: video-processing
Job ID: {videoId}
Job Data: {
  videoId: 'uuid',
  userId: 'uuid',
  s3MasterKey: 'userId/videoId/master.mp4'
}
```

**User sees:** "Video uploaded successfully and queued for processing"

---

### **PHASE 2: BACKGROUND PROCESSING**

**Requirements:**
- Redis running: `docker run -p 6379:6379 redis`
- Worker running: `npm run worker`

---

#### Step 2.1: Worker picks up job
**File:** `src/workers/video-processing-worker.ts`

**Worker pulls job from Redis queue and begins processing**

---

#### Step 2.2: Download master from S3 (streaming)
**File:** `src/lib/storage/s3-stream.ts`

**Process:**
1. Stream download from S3 (chunk-by-chunk, no full file in memory)
2. Write to temp file: `/tmp/worker-{videoId}/master.mp4`
3. Track progress: 10%, 20%, ..., 100%

**Why streaming?**
- 10GB file would crash if loaded entirely to Node.js memory
- Streams write directly to disk

---

#### Step 2.3: Get video metadata
**File:** `src/lib/processing/ffmpeg.ts` → `getVideoMetadata()`

**Process:**
```bash
ffprobe master.mp4
```

**Extracts:**
- Duration: 7200 seconds (120 minutes)
- Resolution: 1920x1080
- Codec: h264
- Frame rate: 30fps

**Database update:**
```sql
UPDATE videos SET
  duration_seconds = 7200,
  resolution_width = 1920,
  resolution_height = 1080,
  codec = 'h264'
WHERE id = {videoId}
```

---

#### Step 2.4: Calculate segments
**File:** `src/lib/processing/segment-processor.ts` → `calculateSegments()`

**Process:**
- Total duration: 7200 seconds (120 minutes)
- Segment duration: 300 seconds (5 minutes)
- **Result: 24 segments**

**Segments:**
```
Segment 0: 0s - 300s (5 min)
Segment 1: 300s - 600s (5 min)
Segment 2: 600s - 900s (5 min)
...
Segment 23: 6900s - 7200s (5 min)
```

**Database:**
```sql
INSERT INTO processing_segments (
  video_id, segment_number, start_time, end_time, duration, status
) VALUES
  ({videoId}, 0, 0, 300, 300, 'PENDING'),
  ({videoId}, 1, 300, 600, 300, 'PENDING'),
  ...
  ({videoId}, 23, 6900, 7200, 300, 'PENDING');

INSERT INTO processing_checkpoints (
  video_id, current_step, total_segments, completed_segments, progress_percentage
) VALUES
  ({videoId}, 'PROXY', 24, 0, 15);
```

---

#### Step 2.5: Process each segment
**File:** `src/lib/processing/segment-processor.ts` → `processVideoSegment()`

**For each segment (0-23):**

1. **Extract segment from master with FFmpeg**
   ```bash
   ffmpeg -ss {startTime} -t 300 -i master.mp4 \
     -vf "scale=-2:480" \
     -c:v libx264 -crf 23 -preset fast \
     -c:a aac -b:a 128k \
     segment-{n}.mp4
   ```

2. **Upload segment to Supabase Storage**
   ```
   Bucket: video-proxies
   Path: {userId}/{videoId}/segments/segment-{n}.mp4
   Size: ~20-40MB (480p, 5 minutes)
   ```

3. **Update database**
   ```sql
   UPDATE processing_segments SET
     status = 'COMPLETED',
     proxy_path = '{userId}/{videoId}/segments/segment-{n}.mp4',
     completed_at = NOW()
   WHERE video_id = {videoId} AND segment_number = {n};

   UPDATE processing_checkpoints SET
     completed_segments = completed_segments + 1,
     last_segment_processed = {n},
     progress_percentage = 15 + (completed_segments / total_segments * 30)
   WHERE video_id = {videoId};
   ```

**Repeat for all 24 segments (~20-40 minutes total)**

**Supabase Storage after segment processing:**
```
video-proxies/
  {userId}/
    {videoId}/
      segments/
        segment-0.mp4  (480p, 5min, ~25MB)
        segment-1.mp4  (480p, 5min, ~25MB)
        ...
        segment-23.mp4 (480p, 5min, ~25MB)
```

**Master file cleanup:**
- Delete `/tmp/worker-{videoId}/master.mp4` (no longer needed)
- Master stays in S3 Glacier (cold storage)

---

#### Step 2.6: Transcription (ElevenLabs Scribe)
**File:** `src/lib/processing/transcription.ts` → `downloadAndTranscribe()`

**Process:**
1. Download proxy segments from Supabase (or use local if still available)
2. Concatenate segments into single proxy file
3. Submit to ElevenLabs Scribe v2 API with Cast List

**ElevenLabs API Request:**
```typescript
POST https://api.elevenlabs.io/v1/audio/transcription

{
  audio_file: proxyFile,
  keyterms: ['Kara', 'Brian', 'Guest Name'], // From Cast List
  speaker_detection: true,
  language: 'en'
}
```

**Response:**
```json
{
  "transcript": "full text...",
  "segments": [
    {
      "speaker": "Kara",
      "start": 0.5,
      "end": 3.2,
      "text": "Hey everyone, welcome back!"
    },
    ...
  ],
  "word_count": 15234,
  "speakers": ["Kara", "Brian", "Unknown"]
}
```

**Database:**
```sql
INSERT INTO transcripts (
  video_id,
  full_text,      -- Complete transcript
  word_count,     -- 15234
  speaker_count,  -- 3
  segments        -- JSONB array of segments
)
```

**Progress update:**
```sql
UPDATE processing_checkpoints SET
  current_step = 'TRANSCRIPTION',
  progress_percentage = 50
WHERE video_id = {videoId};
```

---

#### Step 2.7: Segmentation (Gemini 3 Pro)
**File:** `src/lib/processing/segmentation.ts` → `segmentVideo()`

**Purpose:** Break video into narrative blocks (scenes)

**Gemini API Request:**
```typescript
POST https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-thinking-exp:generateContent

Prompt: "Analyze this transcript and break it into narrative blocks..."
Transcript: {full_text}
Duration: {duration_seconds}
```

**Gemini Response:**
```json
{
  "blocks": [
    {
      "title": "Introduction",
      "start_time": 0,
      "end_time": 45,
      "description": "Kara introduces the topic",
      "themes": ["greeting", "introduction"],
      "mood": "upbeat"
    },
    {
      "title": "Main Discussion",
      "start_time": 45,
      "end_time": 320,
      ...
    },
    ...
  ]
}
```

**Database:**
```sql
INSERT INTO narrative_blocks (
  video_id, title, start_time, end_time, description, themes, mood
) VALUES ...
```

**Progress:**
```sql
UPDATE processing_checkpoints SET
  current_step = 'SEGMENTATION',
  progress_percentage = 60
WHERE video_id = {videoId};
```

---

#### Step 2.8: Atomization (Gemini 3 Pro)
**File:** `src/lib/processing/atomization.ts` → `atomizeVideo()`

**Purpose:** Extract searchable moments (atoms)

**For each narrative block:**

**Gemini API Request:**
```typescript
Prompt: "Extract searchable atoms from this transcript segment..."
Block: {title, transcript_segment, start_time, end_time}
```

**Gemini Response:**
```json
{
  "atoms": [
    {
      "subject": "Kara",
      "action": "eats",
      "object": "weird food",
      "thought_signature": "Experiencing disgust mixed with curiosity",
      "emotion": "mixed",
      "emotional_valence": "negative",
      "start_time": 125.3,
      "end_time": 142.7,
      "transcript_excerpt": "Oh my god, this is so weird but... actually kind of good?",
      "search_keywords": ["eating", "weird food", "taste test", "reaction"]
    },
    ...
  ]
}
```

**Database:**
```sql
INSERT INTO atoms (
  video_id,
  narrative_block_id,
  subject,
  action,
  object,
  thought_signature,
  emotion,
  emotional_valence,
  start_time,
  end_time,
  transcript_excerpt,
  search_keywords
) VALUES ...
```

**Typical output:** 1-3 atoms per minute → 120-min video = 120-360 atoms

**Progress:**
```sql
UPDATE processing_checkpoints SET
  current_step = 'ATOMIZATION',
  progress_percentage = 70
WHERE video_id = {videoId};
```

---

#### Step 2.9: Safety Audit (Gemini Flash)
**File:** `src/lib/processing/safety-audit.ts` → `runSafetyAudit()`

**Purpose:** Detect copyright music and brand logos

**For each atom:**

**Gemini Flash Request:**
```typescript
Prompt: "Analyze this moment for copyright content..."
Atom: {transcript_excerpt, context}
```

**Response:**
```json
{
  "copyright_flag": true,
  "copyright_reason": "Background music detected: copyrighted song",
  "brand_flag": false,
  "brand_reason": null,
  "safety_score": 0.3
}
```

**Database:**
```sql
UPDATE atoms SET
  copyright_flag = true,
  copyright_reason = '...',
  brand_flag = false,
  safety_score = 0.3
WHERE id = {atomId};
```

**Progress:**
```sql
UPDATE processing_checkpoints SET
  current_step = 'SAFETY',
  progress_percentage = 80
WHERE video_id = {videoId};
```

---

#### Step 2.10: Generate Embeddings (OpenAI)
**File:** `src/lib/processing/embeddings.ts` → `generateAllEmbeddings()`

**Purpose:** Create vector embeddings for semantic search

**For each atom:**
1. Format atom to searchable text:
   ```
   "Kara eats weird food. Experiencing disgust mixed with curiosity. Emotion: mixed. \"Oh my god, this is so weird but... actually kind of good?\" Keywords: eating, weird food, taste test, reaction"
   ```

2. **OpenAI API Request:**
   ```typescript
   POST https://api.openai.com/v1/embeddings

   {
     model: "text-embedding-3-small",
     input: [formatted_atom_text]
   }
   ```

3. **Response:**
   ```json
   {
     "data": [{
       "embedding": [0.123, -0.456, 0.789, ...], // 1536 dimensions
       "index": 0
     }]
   }
   ```

4. **Database:**
   ```sql
   UPDATE atoms SET
     embedding = '[0.123, -0.456, ...]'::vector(1536)
   WHERE id = {atomId};
   ```

**Repeat for narrative blocks and entities**

**Progress:**
```sql
UPDATE processing_checkpoints SET
  current_step = 'EMBEDDINGS',
  progress_percentage = 90
WHERE video_id = {videoId};
```

---

#### Step 2.11: Mark video READY
**File:** `src/workers/video-processing-worker.ts`

**Final database updates:**
```sql
UPDATE videos SET
  status = 'READY',
  status_message = 'Processing complete'
WHERE id = {videoId};

UPDATE processing_checkpoints SET
  current_step = 'COMPLETE',
  progress_percentage = 100
WHERE video_id = {videoId};
```

**Worker logs:**
```
✅ Video processing complete: {videoId}
Total time: 45 minutes
```

---

### **PHASE 3: SEARCH & DISCOVERY**

#### Step 3.1: User searches
**Frontend:** Search page

**User query:** "funny moment where Kara eats weird food"

**API Request:**
```typescript
POST /api/search

{
  query: "funny moment where Kara eats weird food",
  videoId: "{videoId}" // Optional: search within specific video
}
```

---

#### Step 3.2: Query expansion (Gemini)
**File:** `src/lib/search/query-expansion.ts`

**Gemini Request:**
```typescript
Prompt: "Expand this search query with synonyms and related terms..."
Query: "funny moment where Kara eats weird food"
```

**Response:**
```json
{
  "expanded_query": "funny moment where Kara eats weird food",
  "synonyms": ["humorous", "amusing", "comedic", "consumes", "tries", "tastes", "unusual", "strange", "bizarre"],
  "semantic_variations": [
    "Kara trying strange food",
    "Kara's funny reaction to eating",
    "comedic food tasting moment"
  ]
}
```

---

#### Step 3.3: Generate query embedding
**File:** `src/lib/search/vector-search.ts`

**OpenAI Request:**
```typescript
POST https://api.openai.com/v1/embeddings

{
  model: "text-embedding-3-small",
  input: "funny moment where Kara eats weird food Kara trying strange food..."
}
```

**Response:**
```json
{
  "embedding": [0.234, -0.567, ...]  // 1536 dimensions
}
```

---

#### Step 3.4: Vector similarity search
**File:** `src/lib/search/vector-search.ts`

**Database query:**
```sql
SELECT
  a.*,
  v.title,
  v.youtube_url,
  1 - (a.embedding <=> '[0.234,-0.567,...]'::vector(1536)) as similarity
FROM atoms a
JOIN videos v ON a.video_id = v.id
WHERE v.user_id = {userId}
  AND v.status = 'READY'
ORDER BY a.embedding <=> '[0.234,-0.567,...]'::vector(1536)
LIMIT 20;
```

**pgvector operator `<=>`:** Cosine distance (smaller = more similar)

**Results:**
```json
[
  {
    "id": "atom-uuid-1",
    "subject": "Kara",
    "action": "eats",
    "object": "weird food",
    "start_time": 125.3,
    "end_time": 142.7,
    "transcript_excerpt": "Oh my god, this is so weird...",
    "similarity": 0.87,  // 87% match
    "video_title": "My Video",
    "youtube_url": "https://youtube.com/watch?v=abc123"
  },
  ...
]
```

**Frontend displays:** List of matching moments with thumbnails, timestamps, similarity scores

---

### **PHASE 4: CLIP CREATION (GHOST EDITOR)**

#### Step 4.1: User selects atom and customizes
**Frontend:** Ghost Editor interface

**User selections:**
- Atom: "Kara eats weird food" (125.3s - 142.7s)
- **Trim handles:** User adjusts to 115.0s - 150.0s (uses Ghost Editor buffer ±10s)
- Aspect ratio: 9:16 (vertical for TikTok/Instagram)
- Include captions: Yes

**Why Ghost Editor buffer?**
- AI detected moment: 125.3s - 142.7s (17.4 seconds)
- Fetched with buffer: 115.3s - 152.7s (37.4 seconds)
- User can trim anywhere within the buffered range
- Prevents "perfect moment but cut off too early" problem

---

#### Step 4.2: Request clip creation
**API Request:**
```typescript
POST /api/clips/create

{
  videoId: "{videoId}",
  atomId: "{atomId}",
  startTime: 115.0,
  endTime: 150.0,
  aspectRatio: "9:16",
  includeCaptions: true,
  captionText: "Oh my god, this is so weird but... actually kind of good?"
}
```

---

#### Step 4.3: Conform clip from master
**File:** `src/lib/conform/engine.ts` → `buildFFmpegCommand()`

**Process:**
1. Download master from S3 Glacier (or use cached if recent)
2. Extract clip with FFmpeg
3. Apply aspect ratio transformation
4. Burn in captions (if requested)

**FFmpeg command:**
```bash
ffmpeg \
  -ss 115.0 \              # Start time
  -t 35.0 \                 # Duration (150-115)
  -i master.mp4 \           # Input from S3
  -vf "scale=1080:1920,crop=1080:1920,drawtext=fontfile=Arial.ttf:text='Oh my god...':fontsize=48:fontcolor=white:x=(w-text_w)/2:y=h-100" \
  -c:v libx264 \
  -crf 23 \
  -preset fast \
  -c:a aac \
  -b:a 128k \
  -movflags +faststart \
  clip-output.mp4
```

**Result:** `clip-output.mp4` (9:16 vertical, 35 seconds, with captions)

---

#### Step 4.4: Upload clip to storage
**File:** `src/lib/storage/supabase-storage.ts`

**Upload to Supabase:**
```
Bucket: videos
Path: {userId}/clips/{clipId}.mp4
Size: ~15-30MB (short clip)
```

**Database:**
```sql
INSERT INTO clips (
  id,
  user_id,
  video_id,
  atom_id,
  start_time,
  end_time,
  aspect_ratio,
  include_captions,
  storage_path,
  file_size_bytes,
  status
) VALUES (
  {clipId},
  {userId},
  {videoId},
  {atomId},
  115.0,
  150.0,
  '9:16',
  true,
  '{userId}/clips/{clipId}.mp4',
  25600000,
  'READY'
);
```

---

#### Step 4.5: Return download URL
**API Response:**
```json
{
  "success": true,
  "clipId": "{clipId}",
  "downloadUrl": "https://{supabase-url}/storage/v1/object/public/videos/{userId}/clips/{clipId}.mp4",
  "duration": 35.0,
  "aspectRatio": "9:16",
  "fileSize": 25600000
}
```

---

### **PHASE 5: DOWNLOAD**

#### Step 5.1: User downloads clip
**Frontend:** Download button

**Action:**
```typescript
window.open(downloadUrl, '_blank');
// Or
const a = document.createElement('a');
a.href = downloadUrl;
a.download = 'kara-weird-food-9x16.mp4';
a.click();
```

**User receives:** `kara-weird-food-9x16.mp4` (vertical video, 35 seconds, with captions)

---

## Summary of Data Flow

### **Files Storage:**
```
S3 Glacier:
  └─ {userId}/{videoId}/master.mp4 (original 1080p/720p, 150MB-10GB)

Supabase Storage:
  └─ video-proxies/
      └─ {userId}/{videoId}/segments/
          ├─ segment-0.mp4 (480p, 5min, ~25MB)
          ├─ segment-1.mp4
          └─ ...
  └─ videos/
      └─ {userId}/clips/
          ├─ {clipId1}.mp4 (final export)
          └─ {clipId2}.mp4
```

### **Database Tables (Data Flow):**
```
1. videos → Master video metadata
2. processing_segments → Segment-level tracking (PENDING → COMPLETED)
3. processing_checkpoints → Overall progress (15% → 100%)
4. transcripts → Full transcript with speaker segments
5. narrative_blocks → Scene segmentation
6. atoms → Searchable moments with embeddings
7. clips → Exported highlight videos
```

### **External APIs Used:**
1. **AWS S3** - Master file storage
2. **ElevenLabs Scribe v2** - Transcription with speaker diarization
3. **Google Gemini 3 Pro** - Segmentation, atomization
4. **Google Gemini Flash** - Safety audit (cheaper for simple task)
5. **OpenAI text-embedding-3-small** - Embeddings for search

---

## Critical Checkpoints

### ✅ Must be running:
1. **Next.js server:** `npm run dev`
2. **Background worker:** `npm run worker`
3. **Redis:** `docker run -p 6379:6379 redis`

### ✅ Must exist:
1. **S3 bucket:** `infinite-cinema-masters`
2. **Supabase buckets:** `video-proxies`, `videos`
3. **Supabase RLS policies:** Storage access policies applied
4. **Database tables:** All migrations run (`supabase db push`)

### ✅ Environment variables:
- AWS S3 credentials
- Supabase credentials
- OpenAI API key
- ElevenLabs API key
- Google AI API key
- Redis URL

---

## Error Scenarios & Recovery

### Scenario 1: Segment processing fails
**What happens:** Worker marks segment as FAILED, continues with other segments

**Recovery:**
```sql
-- Retry failed segment
UPDATE processing_segments SET status='PENDING', retry_count=retry_count+1
WHERE video_id={videoId} AND status='FAILED';
```

### Scenario 2: Worker crashes during processing
**What happens:** BullMQ automatically retries job (up to 3 attempts)

**Recovery:** Worker restarts, picks up job from queue, resumes from last checkpoint

### Scenario 3: S3 download fails
**What happens:** Worker retries download with exponential backoff

**Recovery:** After 3 failures, job marked as failed, user notified

---

**End of Flow Documentation**
**Last Updated:** 2025-01-19
