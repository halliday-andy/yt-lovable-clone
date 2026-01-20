# Ralph Refactoring Plan - Critical Fixes for Infinite Cinema

**Date:** 2025-01-19
**Status:** 🔴 CRITICAL REFACTORING REQUIRED
**Context:** Complete audit revealed 55% of critical features are broken or missing
**Total Work:** 47 hours core development + 8 hours testing = 55 hours

---

## CRITICAL CONTEXT FOR NEXT SESSION

### What Happened
1. Built 45 tasks, marked them all "complete"
2. User tested and found critical features missing:
   - Gemini never watches videos (only reads transcripts)
   - Export engine is a stub (returns full video instead of clip)
   - No multi-clip assembly (required for compilations)
   - No face tracking for 9:16 (required for professional output)
3. Completed full audit - documented in these files:
   - `CRITICAL_FAILURE_ANALYSIS.md`
   - `COMPLETE_MISSING_FEATURES.md`
   - `ARCHITECTURE_GAPS_ANALYSIS.md`
   - `FINAL_COMPLETE_AUDIT.md`
   - `CORRECTED_SCOPE.md`

### User Requirements
**Standard:** "Absolute best result. Nothing less will do."

**User Workflow:**
1. Search 100+ video library with detailed queries
2. Get enhanced results (visual + audio + cinematography)
3. Select multiple clips from search results
4. Assemble into compilation with multi-clip timeline
5. Apply face tracking for 9:16 vertical exports
6. Add captions to clips
7. Export as single MP4 with metadata

**Current Status:** 45% works, 55% broken

---

## PHASE 1: CORE SEARCH FIXES (19 hours)

### Task 1: Implement Video Analysis with Gemini
**Priority:** P0 - BLOCKS ALL VISUAL SEARCH
**Time:** 6 hours
**File:** `src/lib/ai/gemini.ts`

**What to Do:**
1. Install `@google/generative-ai` server components (should already be installed)
2. Import `GoogleAIFileManager` from `@google/generative-ai/server`
3. Create new function: `analyzeVideoWithHighThinking<T>(videoPath: string, prompt: string): Promise<T>`

**Implementation:**
```typescript
import { GoogleAIFileManager } from '@google/generative-ai/server';

export async function analyzeVideoWithHighThinking<T = unknown>(
  videoPath: string,
  prompt: string
): Promise<T> {
  if (!API_KEY) {
    throw new Error('GOOGLE_AI_API_KEY is not set');
  }

  // Upload video to Gemini File API
  const fileManager = new GoogleAIFileManager(API_KEY);

  const uploadResult = await fileManager.uploadFile(videoPath, {
    mimeType: 'video/mp4',
    displayName: path.basename(videoPath),
  });

  // Wait for processing
  let file = await fileManager.getFile(uploadResult.file.name);
  while (file.state === 'PROCESSING') {
    await new Promise(resolve => setTimeout(resolve, 5000));
    file = await fileManager.getFile(uploadResult.file.name);
  }

  if (file.state === 'FAILED') {
    throw new Error('Video processing failed');
  }

  // Analyze with vision model
  const model = genAI.getGenerativeModel({
    model: MODEL_NAME,
    generationConfig: {
      temperature: 0.7,
      topP: 0.95,
      topK: 64,
      maxOutputTokens: 8192,
      responseMimeType: 'application/json',
      thinkingConfig: THINKING_LEVELS.HIGH,
    },
  });

  const result = await model.generateContent([
    {
      fileData: {
        mimeType: file.mimeType,
        fileUri: file.uri,
      },
    },
    { text: prompt },
  ]);

  return JSON.parse(result.response.text()) as T;
}
```

**Reference:** `docs/03_API_SPECS.md` lines 222-268

**Testing:**
- Upload 5-minute test video with clear facial expressions
- Check atoms table for `visual_cue_prediction`
- Verify predictions match actual video (not hallucinated)

---

### Task 2: Fix Scene Segmentation (Full Video Processing)
**Priority:** P0 - CRITICAL
**Time:** 3 hours
**Files:**
- `src/workers/video-processing-worker.ts`
- `src/lib/processing/segmentation.ts`

**What to Do:**

**2A. Update Worker to Process Full Master (1 hour)**

Current (WRONG):
```typescript
// Worker splits video into 24 segments immediately
const segments = calculateSegments(videoMetadata.duration);
for (let i = 0; i < segments.length; i++) {
  await processVideoSegment(...);  // Processes chopped 5-min fragments
}
```

Fixed:
```typescript
// Worker processes FULL master video
const masterPath = path.join(tempDir, 'master.mp4');
await streamDownloadFromS3(s3MasterKey, masterPath);

// Pass FULL video to segmentation
const segmentationResult = await segmentVideo(
  videoId,
  masterPath,        // ✅ Full video file
  transcriptText,
  videoMetadata.duration
);

// AFTER atomization, generate proxy segments for storage
await generateProxySegments(videoId, userId, masterPath);
```

**2B. Update Segmentation to Accept Video File (1 hour)**

File: `src/lib/processing/segmentation.ts`

Current:
```typescript
export async function segmentVideo(
  videoId: string,
  transcriptText: string,  // ❌ Text only
  durationSeconds: number
): Promise<SegmentationResult>
```

Fixed:
```typescript
export async function segmentVideo(
  videoId: string,
  videoFilePath: string,   // ✅ Full video
  transcriptText: string,
  durationSeconds: number
): Promise<SegmentationResult> {
  const prompt = getSegmentationPrompt(transcriptText, durationSeconds);

  // ✅ Upload video to Gemini
  const result = await analyzeVideoWithLowThinking<SegmentationResult>(
    videoFilePath,
    prompt
  );

  return result;
}
```

**2C. Move Proxy Generation to AFTER Atomization (1 hour)**

Rename: `src/lib/processing/segment-processor.ts` → `src/lib/processing/proxy-segment-generator.ts`

Purpose: Generate 480p proxy segments for STORAGE, not for AI processing

Called AFTER atomization completes, not before.

**Testing:**
- Upload video with distinct scenes (cooking → eating → reaction)
- Check `narrative_blocks` table
- Verify blocks align with actual scene changes (not every 5 minutes)
- Check transcripts for NO mid-sentence cuts

---

### Task 3: Update Atomization to Use Video
**Priority:** P0 - CRITICAL
**Time:** 4 hours
**File:** `src/lib/processing/atomization.ts`

**What to Do:**

**3A. Extract Block Video Files (2 hours)**

After segmentation creates narrative blocks, extract each block as a video file:

```typescript
async function extractBlockVideo(
  masterPath: string,
  block: NarrativeBlock,
  outputPath: string
): Promise<void> {
  const duration = block.end_time - block.start_time;

  await execFFmpeg([
    '-ss', block.start_time.toString(),
    '-t', duration.toString(),
    '-i', masterPath,
    '-c', 'copy',  // Fast copy, no re-encoding
    outputPath
  ]);
}
```

**3B. Update Atomization Function (2 hours)**

Current:
```typescript
async function getTranscriptExcerpt(
  videoId: string,
  startTime: number,
  endTime: number
): Promise<string> {
  // Returns text only
}

export async function atomizeBlock(
  videoId: string,
  blockId: string,
  transcriptExcerpt: string,  // ❌ Text only
  // ...
): Promise<AtomizationResult>
```

Fixed:
```typescript
export async function atomizeBlock(
  videoId: string,
  blockId: string,
  blockVideoPath: string,      // ✅ Video file
  transcriptExcerpt: string,
  startTime: number,
  endTime: number,
  resolvedEntities: string,
  blockTitle: string,
  blockDescription: string
): Promise<AtomizationResult> {
  const prompt = getAtomizationPrompt(
    transcriptExcerpt,
    startTime,
    endTime,
    resolvedEntities,
    blockTitle,
    blockDescription
  );

  // ✅ Upload block video to Gemini
  const result = await analyzeVideoWithHighThinking<AtomizationResult>(
    blockVideoPath,
    prompt
  );

  return result;
}
```

**Worker Update:**
```typescript
// After segmentation
for (const block of segmentationResult.blocks) {
  // Extract block as video file
  const blockVideoPath = path.join(tempDir, `block-${block.id}.mp4`);
  await extractBlockVideo(masterPath, block, blockVideoPath);

  // Get transcript excerpt
  const transcriptExcerpt = await getTranscriptExcerpt(
    videoId,
    block.start_time,
    block.end_time
  );

  // Atomize with VIDEO + TRANSCRIPT
  await atomizeBlock(
    videoId,
    block.id,
    blockVideoPath,        // ✅ Gemini watches video
    transcriptExcerpt,
    block.start_time,
    block.end_time,
    resolvedEntities,
    block.title,
    block.description
  );
}
```

**Testing:**
- Check atoms for `visual_cue_prediction`
- Verify predictions match actual video content
- Example: If atom says "grimace, nose wrinkle", check video shows that
- If predictions are accurate → Gemini watched video ✅

---

### Task 4: Store Audio Events
**Priority:** P0 - SEARCH FEATURE
**Time:** 1 hour

**4A. Create Migration (15 min)**

File: `supabase/migrations/20250120_audio_events.sql`

```sql
CREATE TABLE audio_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  video_id UUID NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,  -- 'music', 'applause', 'laughter', 'silence'
  start_time FLOAT NOT NULL,
  end_time FLOAT NOT NULL,
  confidence FLOAT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_audio_events_video ON audio_events(video_id);
CREATE INDEX idx_audio_events_type ON audio_events(event_type);
CREATE INDEX idx_audio_events_time ON audio_events(start_time, end_time);

-- RLS policies
ALTER TABLE audio_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own audio events"
  ON audio_events FOR SELECT
  USING (
    video_id IN (
      SELECT id FROM videos WHERE user_id = auth.uid()
    )
  );

COMMENT ON TABLE audio_events IS 'Audio events detected by ElevenLabs Scribe (music, applause, laughter, silence)';
```

**4B. Store in Worker (15 min)**

File: `src/workers/video-processing-worker.ts`

```typescript
// After transcription
const transcriptionResult = await downloadAndTranscribe(
  videoId,
  userId,
  proxyUrl
);

// Store audio events
if (transcriptionResult.audioEvents.length > 0) {
  const { error: audioError } = await supabase
    .from('audio_events')
    .insert(
      transcriptionResult.audioEvents.map(event => ({
        video_id: videoId,
        event_type: event.type,
        start_time: event.start,
        end_time: event.end,
      }))
    );

  if (audioError) {
    console.error('Failed to store audio events:', audioError);
  }
}
```

**4C. Add to Search Filters (30 min)**

File: `src/lib/search/vector-search.ts`

```typescript
export interface SearchFilters {
  // ... existing filters
  audioEvents?: string[];  // ['music', 'applause', 'laughter']
}

// In searchAtoms function:
if (filters.audioEvents && filters.audioEvents.length > 0) {
  // Join with audio_events table
  queryBuilder = queryBuilder.in(
    'video_id',
    supabase
      .from('audio_events')
      .select('video_id')
      .in('event_type', filters.audioEvents)
  );
}
```

**Testing:**
- Upload video with background music
- Check `audio_events` table has entries
- Search with audio filter: "moments with music"
- Verify results have music timestamps

---

### Task 5: Dashboard Data Fetching
**Priority:** P1 - UI COMPLETENESS
**Time:** 2 hours

**5A. Processing Queue (1 hour)**

File: `src/components/dashboard/processing-queue.tsx`

Replace `// TODO: Fetch from Supabase` with:

```typescript
'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

interface ProcessingVideo {
  video_id: string;
  video_title: string;
  current_step: string;
  progress_percentage: number;
  completed_segments: number;
  total_segments: number;
}

export function ProcessingQueue() {
  const [processing, setProcessing] = useState<ProcessingVideo[]>([]);
  const supabase = createClient();

  useEffect(() => {
    async function fetchProcessing() {
      const { data } = await supabase
        .from('processing_checkpoints')
        .select(`
          video_id,
          current_step,
          progress_percentage,
          completed_segments,
          total_segments,
          videos!inner(title, user_id)
        `)
        .eq('videos.user_id', (await supabase.auth.getUser()).data.user?.id)
        .neq('current_step', 'COMPLETE')
        .order('created_at', { ascending: false });

      setProcessing(data || []);
    }

    fetchProcessing();
    const interval = setInterval(fetchProcessing, 5000);  // Poll every 5s
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="space-y-2">
      {processing.map(video => (
        <div key={video.video_id} className="flex items-center gap-4">
          <div className="flex-1">
            <p className="font-medium">{video.video_title}</p>
            <p className="text-sm text-muted-foreground">{video.current_step}</p>
          </div>
          <div className="w-32">
            <div className="h-2 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-primary transition-all"
                style={{ width: `${video.progress_percentage}%` }}
              />
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {video.progress_percentage}%
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}
```

**5B. Recent Videos (1 hour)**

File: `src/components/dashboard/recent-videos.tsx`

Replace `// TODO: Fetch from Supabase` with:

```typescript
'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

export function RecentVideos() {
  const [videos, setVideos] = useState([]);
  const supabase = createClient();

  useEffect(() => {
    async function fetchRecent() {
      const { data } = await supabase
        .from('videos')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(10);

      setVideos(data || []);
    }

    fetchRecent();
  }, []);

  return (
    <div className="grid grid-cols-4 gap-4">
      {videos.map(video => (
        <VideoCard key={video.id} video={video} />
      ))}
    </div>
  );
}
```

---

### Task 6: MP4 Metadata
**Priority:** P1 - EXPORT QUALITY
**Time:** 1 hour
**File:** `src/lib/conform/engine.ts`

**What to Do:**

Update `buildFFmpegCommand()`:

```typescript
export function buildFFmpegCommand(
  request: ConformRequest,
  metadata?: {
    title?: string;
    author?: string;
    description?: string;
    date?: string;
    keywords?: string[];
  }
): string {
  const { startTime, endTime, aspectRatio, includeCaptions, captionText } = request;
  const duration = endTime - startTime;

  let command = `ffmpeg -ss ${startTime} -t ${duration} -i input.mp4`;

  // Apply aspect ratio
  // ... existing code

  // Add captions
  // ... existing code

  // Add metadata
  if (metadata) {
    if (metadata.title) {
      command += ` -metadata title="${metadata.title}"`;
    }
    if (metadata.author) {
      command += ` -metadata artist="${metadata.author}"`;
    }
    if (metadata.description) {
      command += ` -metadata comment="${metadata.description}"`;
    }
    if (metadata.date) {
      command += ` -metadata date="${metadata.date}"`;
    }
    if (metadata.keywords && metadata.keywords.length > 0) {
      command += ` -metadata keywords="${metadata.keywords.join(', ')}"`;
    }
  }

  // Output settings
  command += ` -c:v libx264 -preset fast -crf 23 -c:a aac -b:a 128k output.mp4`;

  return command;
}
```

Update `conformClip()` to pass metadata from atom/video records.

---

## PHASE 2: EXPORT ENGINE (10 hours)

### Task 7: Implement Single-Clip Conform Engine
**Priority:** P0 - CRITICAL
**Time:** 6 hours
**File:** `src/lib/conform/engine.ts`

**What to Do:**

Replace stub with full implementation:

```typescript
import { streamDownloadFromS3 } from '@/lib/storage/s3-stream';
import { execFFmpeg } from '@/lib/processing/ffmpeg';
import { createClient } from '@/lib/supabase/server';
import { createTempDir, cleanupTempDir } from '@/lib/processing/ffmpeg';
import path from 'path';
import fs from 'fs/promises';

export async function conformClip(request: ConformRequest): Promise<ConformResult> {
  let tempDir: string | null = null;

  try {
    // Create temp directory
    tempDir = await createTempDir(`conform-${Date.now()}`);

    // Step 1: Download master from S3
    const masterPath = path.join(tempDir, 'master.mp4');
    await streamDownloadFromS3(
      request.s3MasterKey,  // Add this to ConformRequest interface
      masterPath
    );

    // Step 2: Build FFmpeg command
    const outputPath = path.join(tempDir, 'output.mp4');
    const command = buildFFmpegCommand(request);

    // Replace input/output placeholders
    const finalCommand = command
      .replace('input.mp4', masterPath)
      .replace('output.mp4', outputPath);

    // Step 3: Execute FFmpeg
    await execFFmpeg(finalCommand);

    // Step 4: Get file stats
    const stats = await fs.stat(outputPath);
    const fileSize = stats.size;

    // Step 5: Upload to Supabase Storage
    const supabase = await createClient();
    const fileName = `conformed-${Date.now()}.mp4`;
    const storagePath = `${request.userId}/conformed/${fileName}`;

    const fileBuffer = await fs.readFile(outputPath);
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from('videos')
      .upload(storagePath, fileBuffer, {
        contentType: 'video/mp4',
      });

    if (uploadError) {
      throw new Error(`Upload failed: ${uploadError.message}`);
    }

    // Step 6: Get public URL
    const { data: urlData } = supabase.storage
      .from('videos')
      .getPublicUrl(storagePath);

    // Cleanup
    await cleanupTempDir(tempDir);

    return {
      outputUrl: urlData.publicUrl,
      duration: request.endTime - request.startTime,
      fileSize,
    };
  } catch (error) {
    if (tempDir) {
      await cleanupTempDir(tempDir);
    }
    throw error;
  }
}
```

**Update ConformRequest interface:**
```typescript
export interface ConformRequest {
  s3MasterKey: string;     // ✅ Add this
  userId: string;           // ✅ Add this
  masterUrl: string;        // Keep for backwards compat
  startTime: number;
  endTime: number;
  aspectRatio: '16:9' | '9:16' | '1:1';
  includeCaptions: boolean;
  captionText?: string;
}
```

**Testing:**
- Save a clip (start: 3:24, end: 3:56)
- Click Export
- Download file
- Verify:
  - Duration is 32 seconds (not full 2 hours)
  - Aspect ratio correct
  - Captions present if requested
  - High quality from master

---

### Task 8: Add FFmpeg Execution Helper
**Priority:** P0 - REQUIRED FOR TASK 7
**Time:** 1 hour
**File:** `src/lib/processing/ffmpeg.ts`

**What to Do:**

Add function to execute FFmpeg commands:

```typescript
import { spawn } from 'child_process';

export async function execFFmpeg(command: string): Promise<void> {
  return new Promise((resolve, reject) => {
    // Parse command string into args
    const args = command.split(' ').filter(arg => arg.length > 0);

    // Remove 'ffmpeg' from start if present
    if (args[0] === 'ffmpeg') {
      args.shift();
    }

    const ffmpeg = spawn('ffmpeg', args);

    let stderr = '';

    ffmpeg.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    ffmpeg.on('close', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`FFmpeg failed with code ${code}: ${stderr}`));
      }
    });

    ffmpeg.on('error', (err) => {
      reject(new Error(`FFmpeg spawn error: ${err.message}`));
    });
  });
}
```

**Testing:**
- Run simple FFmpeg command
- Verify output file created
- Check error handling

---

### Task 9: Update Export API Route
**Priority:** P0 - INTEGRATION
**Time:** 1 hour
**File:** `src/app/api/clips/[id]/export/route.ts`

**What to Do:**

Update to pass `s3MasterKey` and `userId`:

```typescript
// Fetch clip with video data
const { data: clip } = await supabase
  .from('saved_clips')
  .select(`
    *,
    atom:atoms(
      start_time_seconds,
      end_time_seconds,
      transcript_excerpt,
      video_id
    ),
    video:atoms(
      videos(
        s3_master_key,  // ✅ Need this
        master_url,
        proxy_url
      )
    )
  `)
  .eq('id', params.id)
  .eq('user_id', user.id)
  .single();

// Trigger conform
const result = await conformClip({
  s3MasterKey: clip.video?.videos?.s3_master_key,  // ✅ Pass this
  userId: user.id,                                  // ✅ Pass this
  masterUrl: clip.video?.videos?.master_url,
  startTime: clip.custom_start_seconds ?? clip.atom?.start_time_seconds ?? 0,
  endTime: clip.custom_end_seconds ?? clip.atom?.end_time_seconds ?? 0,
  aspectRatio: clip.aspect_ratio,
  includeCaptions: clip.include_captions,
  captionText: clip.atom?.transcript_excerpt,
});
```

---

### Task 10: Database Schema Update
**Priority:** P0 - REQUIRED
**Time:** 30 min

**What to Do:**

Verify `videos` table has `s3_master_key` column:

```sql
-- Should already exist from original schema
-- If not, add it:
ALTER TABLE videos ADD COLUMN IF NOT EXISTS s3_master_key TEXT;
```

---

## PHASE 3: MULTI-CLIP ASSEMBLY (14 hours)

### Task 11: Multi-Clip Timeline UI
**Priority:** P0 - CRITICAL
**Time:** 8 hours
**File:** `src/components/editor/GhostEditor.tsx`

**What to Do:**

**11A. Refactor to Accept Clip Array (2 hours)**

Current:
```typescript
interface GhostEditorProps {
  clip: SavedClipWithDetails;  // ❌ Single clip
  onClose: () => void;
  onSave: (clipId: string, startTime: number, endTime: number) => void;
}
```

New:
```typescript
interface GhostEditorProps {
  clips: SavedClipWithDetails[];  // ✅ Array of clips
  onClose: () => void;
  onSave: (clips: ClipSettings[]) => void;
  onExport: (clips: ClipSettings[]) => void;
}

interface ClipSettings {
  clipId: string;
  startTime: number;
  endTime: number;
  aspectRatio: AspectRatio;
  includeCaptions: boolean;
}
```

**11B. Timeline Component (3 hours)**

Create: `src/components/editor/Timeline.tsx`

```typescript
interface TimelineProps {
  clips: ClipWithBuffer[];
  selectedClipIndex: number;
  onClipSelect: (index: number) => void;
  onClipReorder: (fromIndex: number, toIndex: number) => void;
  onClipRemove: (index: number) => void;
}

export function Timeline({ clips, selectedClipIndex, onClipSelect, onClipReorder, onClipRemove }: TimelineProps) {
  // Drag-and-drop reordering with react-dnd or @dnd-kit/core
  // Visual timeline with clip thumbnails
  // Duration display for each clip
  // Total duration calculation

  return (
    <div className="flex gap-2 p-4 bg-muted rounded-lg overflow-x-auto">
      {clips.map((clip, index) => (
        <TimelineClip
          key={clip.id}
          clip={clip}
          isSelected={index === selectedClipIndex}
          onSelect={() => onClipSelect(index)}
          onRemove={() => onClipRemove(index)}
        />
      ))}
    </div>
  );
}
```

**11C. Individual Clip Editing (2 hours)**

Update GhostEditor to show currently selected clip:

```typescript
const [clips, setClips] = useState(props.clips);
const [selectedIndex, setSelectedIndex] = useState(0);
const currentClip = clips[selectedIndex];

// Trim handles affect only current clip
const handleTrimChange = (start: number, end: number) => {
  const updated = [...clips];
  updated[selectedIndex].trimStart = start;
  updated[selectedIndex].trimEnd = end;
  setClips(updated);
};
```

**11D. Export Button (1 hour)**

```typescript
const handleExportAll = async () => {
  setIsExporting(true);

  const clipSettings: ClipSettings[] = clips.map(clip => ({
    clipId: clip.id,
    startTime: clip.trimStart,
    endTime: clip.trimEnd,
    aspectRatio: clip.aspectRatio,
    includeCaptions: clip.includeCaptions,
  }));

  try {
    const response = await fetch('/api/clips/export-compilation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clips: clipSettings }),
    });

    const result = await response.json();
    // Download or show link
  } finally {
    setIsExporting(false);
  }
};
```

**Testing:**
- Open Ghost Editor with 5 clips
- Drag to reorder
- Trim each clip individually
- Verify total duration updates
- Click Export

---

### Task 12: FFmpeg Concatenation
**Priority:** P0 - CRITICAL
**Time:** 4 hours
**File:** `src/lib/conform/engine.ts`

**What to Do:**

Add multi-clip conform function:

```typescript
export async function conformMultipleClips(
  clips: ConformRequest[]
): Promise<ConformResult> {
  let tempDir: string | null = null;

  try {
    tempDir = await createTempDir(`conform-multi-${Date.now()}`);
    const extractedClips: string[] = [];

    // Step 1: Extract each clip
    for (let i = 0; i < clips.length; i++) {
      const clip = clips[i];

      // Download master
      const masterPath = path.join(tempDir, `master-${i}.mp4`);
      await streamDownloadFromS3(clip.s3MasterKey, masterPath);

      // Extract and transform clip
      const clipPath = path.join(tempDir, `clip-${i}.mp4`);
      const command = buildFFmpegCommand(clip)
        .replace('input.mp4', masterPath)
        .replace('output.mp4', clipPath);

      await execFFmpeg(command);
      extractedClips.push(clipPath);
    }

    // Step 2: Create concat list
    const concatList = extractedClips.map(p => `file '${p}'`).join('\n');
    const concatListPath = path.join(tempDir, 'concat.txt');
    await fs.writeFile(concatListPath, concatList);

    // Step 3: Concatenate
    const outputPath = path.join(tempDir, 'final.mp4');
    await execFFmpeg([
      '-f', 'concat',
      '-safe', '0',
      '-i', concatListPath,
      '-c:v', 'libx264',
      '-preset', 'fast',
      '-crf', '23',
      '-c:a', 'aac',
      '-b:a', '128k',
      outputPath
    ].join(' '));

    // Step 4: Upload
    const supabase = await createClient();
    const fileName = `compilation-${Date.now()}.mp4`;
    const storagePath = `${clips[0].userId}/compilations/${fileName}`;

    const fileBuffer = await fs.readFile(outputPath);
    const { error: uploadError } = await supabase.storage
      .from('videos')
      .upload(storagePath, fileBuffer, { contentType: 'video/mp4' });

    if (uploadError) throw new Error(`Upload failed: ${uploadError.message}`);

    const { data: urlData } = supabase.storage
      .from('videos')
      .getPublicUrl(storagePath);

    const stats = await fs.stat(outputPath);

    await cleanupTempDir(tempDir);

    return {
      outputUrl: urlData.publicUrl,
      duration: clips.reduce((sum, c) => sum + (c.endTime - c.startTime), 0),
      fileSize: stats.size,
    };
  } catch (error) {
    if (tempDir) await cleanupTempDir(tempDir);
    throw error;
  }
}
```

**Testing:**
- Select 3 clips (30s, 45s, 20s each)
- Export compilation
- Download file
- Verify:
  - Duration is 1:35 (sum of clips)
  - All clips present in order
  - Transitions smooth
  - Quality maintained

---

### Task 13: Compilation Export API Route
**Priority:** P0 - INTEGRATION
**Time:** 2 hours
**File:** `src/app/api/clips/export-compilation/route.ts`

**What to Do:**

Create new API route:

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { conformMultipleClips } from '@/lib/conform/engine';

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await request.json();
    const { clips } = body;  // Array of ClipSettings

    // Fetch full clip data
    const clipIds = clips.map(c => c.clipId);
    const { data: clipData } = await supabase
      .from('saved_clips')
      .select(`
        *,
        atom:atoms(*),
        video:atoms(videos(*))
      `)
      .in('id', clipIds)
      .eq('user_id', user.id);

    // Build conform requests
    const conformRequests = clips.map(settings => {
      const clipData = clipData.find(c => c.id === settings.clipId);
      return {
        s3MasterKey: clipData.video.videos.s3_master_key,
        userId: user.id,
        masterUrl: clipData.video.videos.master_url,
        startTime: settings.startTime,
        endTime: settings.endTime,
        aspectRatio: settings.aspectRatio,
        includeCaptions: settings.includeCaptions,
        captionText: clipData.atom.transcript_excerpt,
      };
    });

    // Conform all clips into compilation
    const result = await conformMultipleClips(conformRequests);

    return NextResponse.json({
      success: true,
      downloadUrl: result.outputUrl,
      duration: result.duration,
      fileSize: result.fileSize,
    });
  } catch (error) {
    console.error('Compilation export error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Export failed' },
      { status: 500 }
    );
  }
}
```

---

## PHASE 4: FACE TRACKING (14 hours)

### Task 14: Install OpenCV
**Priority:** P0 - DEPENDENCY
**Time:** 30 min

**What to Do:**

```bash
cd infinite-cinema
npm install @techstark/opencv-js
# or
npm install opencv4nodejs
```

Choose `@techstark/opencv-js` (pure JS, no native deps) for easier deployment.

---

### Task 15: Face Detection Implementation
**Priority:** P0 - CORE FEATURE
**Time:** 4 hours
**File:** `src/lib/processing/face-detection.ts` (new file)

**What to Do:**

```typescript
import cv from '@techstark/opencv-js';

export interface FacePosition {
  timestamp: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export async function detectFaces(videoPath: string): Promise<FacePosition[]> {
  // Load Haar Cascade classifier
  const classifier = await cv.CascadeClassifier.load('haarcascade_frontalface_default.xml');

  // Open video
  const video = new cv.VideoCapture(videoPath);
  const facePositions: FacePosition[] = [];

  let frameCount = 0;
  const fps = video.get(cv.CAP_PROP_FPS);

  while (video.isOpened()) {
    const frame = video.read();
    if (frame.empty) break;

    // Convert to grayscale
    const gray = cv.cvtColor(frame, cv.COLOR_BGR2GRAY);

    // Detect faces
    const faces = classifier.detectMultiScale(gray, {
      scaleFactor: 1.1,
      minNeighbors: 5,
      minSize: [30, 30],
    });

    if (faces.length > 0) {
      // Find largest face (primary subject)
      const primaryFace = faces.reduce((largest, face) => {
        const area = face.width * face.height;
        const largestArea = largest.width * largest.height;
        return area > largestArea ? face : largest;
      });

      facePositions.push({
        timestamp: frameCount / fps,
        x: primaryFace.x + primaryFace.width / 2,
        y: primaryFace.y + primaryFace.height / 2,
        width: primaryFace.width,
        height: primaryFace.height,
      });
    }

    frameCount++;
  }

  video.release();
  return facePositions;
}
```

**Testing:**
- Process video with clear faces
- Verify face positions detected
- Check timestamp accuracy

---

### Task 16: Smooth Crop Tracking
**Priority:** P0 - QUALITY
**Time:** 2 hours
**File:** `src/lib/processing/face-detection.ts`

**What to Do:**

```typescript
export interface CropWindow {
  timestamp: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export function smoothFaceTracking(
  facePositions: FacePosition[],
  targetWidth: number,
  targetHeight: number,
  videoWidth: number,
  videoHeight: number
): CropWindow[] {
  const cropWindows: CropWindow[] = [];
  const smoothingWindow = 30;  // frames

  for (let i = 0; i < facePositions.length; i++) {
    const windowStart = Math.max(0, i - smoothingWindow);
    const windowEnd = Math.min(facePositions.length, i + smoothingWindow);
    const windowFaces = facePositions.slice(windowStart, windowEnd);

    // Average position over window
    const avgX = windowFaces.reduce((sum, f) => sum + f.x, 0) / windowFaces.length;
    const avgY = windowFaces.reduce((sum, f) => sum + f.y, 0) / windowFaces.length;

    // Calculate crop window centered on face
    let cropX = Math.max(0, avgX - targetWidth / 2);
    let cropY = Math.max(0, avgY - targetHeight / 2);

    // Ensure crop doesn't go beyond video bounds
    if (cropX + targetWidth > videoWidth) {
      cropX = videoWidth - targetWidth;
    }
    if (cropY + targetHeight > videoHeight) {
      cropY = videoHeight - targetHeight;
    }

    cropWindows.push({
      timestamp: facePositions[i].timestamp,
      x: Math.round(cropX),
      y: Math.round(cropY),
      width: targetWidth,
      height: targetHeight,
    });
  }

  return cropWindows;
}
```

---

### Task 17: Dynamic FFmpeg Crop Filter
**Priority:** P0 - EXECUTION
**Time:** 3 hours
**File:** `src/lib/processing/face-detection.ts`

**What to Do:**

```typescript
export function buildDynamicCropFilter(cropWindows: CropWindow[]): string {
  if (cropWindows.length === 0) {
    return 'crop=1080:1920:(iw-1080)/2:(ih-1920)/2';  // Center crop fallback
  }

  // Build piecewise linear expressions
  let xExpr = '';
  let yExpr = '';

  for (let i = 0; i < cropWindows.length; i++) {
    const curr = cropWindows[i];
    const next = cropWindows[i + 1];

    if (next) {
      const duration = next.timestamp - curr.timestamp;
      const xDelta = next.x - curr.x;
      const yDelta = next.y - curr.y;

      xExpr += `if(between(t,${curr.timestamp},${next.timestamp}),`;
      xExpr += `${curr.x}+(t-${curr.timestamp})*${xDelta / duration},`;

      yExpr += `if(between(t,${curr.timestamp},${next.timestamp}),`;
      yExpr += `${curr.y}+(t-${curr.timestamp})*${yDelta / duration},`;
    } else {
      xExpr += `${curr.x}`;
      yExpr += `${curr.y}`;
      break;
    }
  }

  // Close if statements
  xExpr += ')'.repeat(cropWindows.length - 1);
  yExpr += ')'.repeat(cropWindows.length - 1);

  return `crop=w=1080:h=1920:x='${xExpr}':y='${yExpr}'`;
}
```

**Integration in buildFFmpegCommand():**

```typescript
// In conform/engine.ts
if (aspectRatio === '9:16') {
  // Check if face tracking is enabled and we have face data
  if (request.enableFaceTracking && request.faceTrackingData) {
    const cropFilter = buildDynamicCropFilter(request.faceTrackingData);
    command += ` -vf "${cropFilter}"`;
  } else {
    // Fallback to center crop
    command += ` -vf "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920"`;
  }
}
```

---

### Task 18: Active Region Fallback
**Priority:** P1 - QUALITY
**Time:** 2 hours
**File:** `src/lib/processing/face-detection.ts`

**What to Do:**

```typescript
export async function detectActiveRegion(videoPath: string): Promise<Region> {
  // Use FFmpeg cropdetect filter
  const { stdout, stderr } = await execFFmpeg([
    '-i', videoPath,
    '-vf', 'cropdetect=24:16:0',
    '-f', 'null',
    '-'
  ].join(' '));

  // Parse output for crop values
  const cropRegex = /crop=(\d+):(\d+):(\d+):(\d+)/g;
  const matches = [...stderr.matchAll(cropRegex)];

  if (matches.length === 0) {
    // No active region detected, return center
    return { x: 0, y: 0, width: 1080, height: 1920, strategy: 'center' };
  }

  // Aggregate crop values (most common)
  const crops = matches.map(m => ({
    w: parseInt(m[1]),
    h: parseInt(m[2]),
    x: parseInt(m[3]),
    y: parseInt(m[4]),
  }));

  // Find mode (most common crop)
  const cropCounts = new Map();
  crops.forEach(crop => {
    const key = `${crop.w},${crop.h},${crop.x},${crop.y}`;
    cropCounts.set(key, (cropCounts.get(key) || 0) + 1);
  });

  const mostCommon = Array.from(cropCounts.entries())
    .sort((a, b) => b[1] - a[1])[0][0];

  const [w, h, x, y] = mostCommon.split(',').map(Number);

  return { x, y, width: w, height: h, strategy: 'active_region' };
}
```

---

### Task 19: Manual Override UI
**Priority:** P1 - USER CONTROL
**Time:** 3 hours
**File:** `src/components/editor/GhostEditor.tsx`

**What to Do:**

Add face tracking controls:

```tsx
const [faceTrackingEnabled, setFaceTrackingEnabled] = useState(true);
const [cropOffsetX, setCropOffsetX] = useState(0);  // -100 to +100
const [cropOffsetY, setCropOffsetY] = useState(0);  // -100 to +100

return (
  <div className="space-y-4">
    <h3 className="font-semibold">9:16 Crop Settings</h3>

    <div className="flex items-center gap-2">
      <input
        type="checkbox"
        checked={faceTrackingEnabled}
        onChange={(e) => setFaceTrackingEnabled(e.target.checked)}
      />
      <label>Smart Face Tracking</label>
    </div>

    {faceTrackingEnabled && (
      <>
        <div className="space-y-2">
          <label className="text-sm">Horizontal Position</label>
          <input
            type="range"
            min="-100"
            max="100"
            value={cropOffsetX}
            onChange={(e) => setCropOffsetX(Number(e.target.value))}
          />
          <span className="text-xs">{cropOffsetX > 0 ? 'Right' : cropOffsetX < 0 ? 'Left' : 'Center'}</span>
        </div>

        <div className="space-y-2">
          <label className="text-sm">Vertical Position</label>
          <input
            type="range"
            min="-100"
            max="100"
            value={cropOffsetY}
            onChange={(e) => setCropOffsetY(Number(e.target.value))}
          />
          <span className="text-xs">{cropOffsetY > 0 ? 'Down' : cropOffsetY < 0 ? 'Up' : 'Center'}</span>
        </div>
      </>
    )}
  </div>
);
```

---

## TESTING PHASE (8 hours)

### Task 20: Integration Testing
**Priority:** P0 - VALIDATION
**Time:** 4 hours

**What to Test:**

**Test 1: Visual Search (1 hour)**
- Upload 5-minute test video with clear emotions
- Wait for processing to complete
- Search: "person looking surprised"
- Verify results show actual surprised faces
- Check atoms have accurate visual_cue_prediction

**Test 2: Multi-Clip Compilation (1 hour)**
- Search: "beautiful sunset"
- Select 5 clips
- Open Ghost Editor
- Reorder clips
- Trim each clip
- Export compilation
- Verify:
  - Single MP4 file
  - All clips present in order
  - Correct total duration
  - Quality maintained

**Test 3: Face Tracking 9:16 (1 hour)**
- Select clip with person talking
- Set aspect ratio to 9:16
- Enable face tracking
- Export
- Verify:
  - Face stays in frame throughout
  - No jittery movements
  - Smooth tracking

**Test 4: Audio Event Search (30 min)**
- Upload video with background music
- Search with audio filter: "music"
- Verify results show music timestamps

**Test 5: Large Video Processing (30 min)**
- Upload 2-hour video
- Monitor worker logs
- Verify:
  - No mid-sentence transcript cuts
  - Natural scene boundaries
  - No memory overflow
  - Processing completes successfully

---

### Task 21: Bug Fixes
**Priority:** P0 - POLISH
**Time:** 4 hours

**Common Issues to Fix:**
- FFmpeg command syntax errors
- Temp file cleanup failures
- S3 download timeouts
- Concat list formatting
- Face detection edge cases
- Crop window boundary violations

---

## DEPLOYMENT CHECKLIST

Before going live:

- [ ] All environment variables set
- [ ] Redis running (production: Redis Cloud or Upstash)
- [ ] Database migrations applied
- [ ] FFmpeg installed on server
- [ ] OpenCV dependencies installed
- [ ] S3 bucket configured
- [ ] Supabase Storage policies set
- [ ] Worker process running (systemd or PM2)
- [ ] Rate limiting configured
- [ ] Error monitoring setup (Sentry)
- [ ] Backup strategy in place

---

## NEXT SESSION INSTRUCTIONS

1. **Start with Phase 1, Task 1** - Implement video analysis with Gemini
2. **Work sequentially through tasks** - Each task builds on previous
3. **Test after each phase** - Don't move to Phase 2 until Phase 1 works
4. **Commit after each task** - Enable rollback if needed
5. **Update this document** - Mark tasks complete as you go

**Priority Order:**
- Phase 1 (Search Fixes) - 19 hours
- Phase 2 (Export Engine) - 10 hours
- Phase 3 (Multi-Clip) - 14 hours
- Phase 4 (Face Tracking) - 14 hours
- Testing - 8 hours

**Total:** 65 hours to fully functional, production-ready system

---

**Status:** 🔴 READY FOR REFACTORING
**Created:** 2025-01-19
**Next Step:** Begin Phase 1, Task 1 (Video Analysis with Gemini)
