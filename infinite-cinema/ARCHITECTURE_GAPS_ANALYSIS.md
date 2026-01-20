# Critical Architecture Gaps - Analysis & Solutions

**Date:** 2025-01-19
**Status:** 🔴 CRITICAL ISSUES IDENTIFIED

---

## Executive Summary

Two fundamental architectural problems were identified that violate the original PRD requirements:

1. **Proxy segmentation breaks scene continuity** - AI processes chopped 5-minute chunks instead of full video
2. **Gemini never "watches" the video** - Only receives transcript text, missing all visual analysis

Both issues must be fixed before the system can work as designed.

---

## Problem 1: Proxy Segments Break Scene Continuity

### Current (Broken) Flow

```
2-hour master video
  ↓
Download from S3
  ↓
Split into 24 × 5-minute segments
  ↓
Upload 24 separate files to Supabase
  ↓
AI processes each segment independently ❌
  - Segment 1 (0:00-5:00): Transcribe → Analyze
  - Segment 2 (5:00-10:00): Transcribe → Analyze
  - ...
  - Segment 24 (115:00-120:00): Transcribe → Analyze
```

### Why This Is Wrong

1. **Sentence Splitting**
   - Segment 1 ends at 4:59: "And then I decided to..."
   - Segment 2 starts at 5:00: "...go to the market"
   - ElevenLabs sees two disconnected fragments, loses context

2. **Scene Fragmentation**
   - 8-minute cooking scene: 3:00-11:00
   - Gets chopped into:
     - Segment 1: 3:00-5:00 (incomplete intro)
     - Segment 2: 5:00-10:00 (missing context from previous)
     - Segment 3: 10:00-11:00 (missing 7 minutes of context)
   - Gemini never sees the full scene, can't understand narrative arc

3. **Speaker Diarization Breaks**
   - Speaker changes happen across segment boundaries
   - ElevenLabs can't track speaker identity across files
   - "Kara" in Segment 1 becomes "Speaker 0" in Segment 2

4. **Emotional Continuity Lost**
   - Tension builds from 4:00-8:00
   - Gets split at 5:00, losing the emotional arc
   - Atomization can't detect "building tension" if it only sees 1-minute fragments

### Correct Architecture

**Option A: Process Full Master Video (RECOMMENDED)**

```
2-hour master video
  ↓
Download once from S3 (streaming to disk, ~15 min)
  ↓
FULL VIDEO AI PROCESSING:
  ├─ ElevenLabs: Transcribe entire 2-hour video (uninterrupted)
  ├─ Gemini: Watch + Listen to entire video (sees full context)
  ├─ Segmentation: Natural scene boundaries (not arbitrary 5-min cuts)
  └─ Atomization: Full emotional arcs and character development
  ↓
AFTER AI COMPLETE:
  ↓
Generate proxy segments for STORAGE ONLY:
  └─ Split master → 24 × 5-min 480p segments → Supabase
  └─ Used for: Search results preview, clip playback in UI
  └─ NOT used for: AI processing
```

**Option B: Concatenate Proxy Segments Before AI**

```
2-hour master video
  ↓
Download from S3 + generate 24 proxy segments
  ↓
Upload segments to Supabase
  ↓
Concatenate all segments into one full proxy (ffmpeg concat)
  ↓
AI processes the FULL concatenated proxy
  ↓
Segments remain in Supabase for UI playback
```

**Option A is superior** because:
- Master file has better quality for AI analysis
- No concatenation overhead (saves time and disk space)
- Simpler pipeline (fewer steps = fewer failure points)

---

## Problem 2: Gemini Never "Watches" the Video

### Current (Broken) Implementation

**`segmentation.ts` (lines 66-69):**
```typescript
export async function segmentVideo(
  videoId: string,
  transcriptText: string,  // ❌ Only text, no video
  durationSeconds: number
): Promise<SegmentationResult>
```

**`atomization.ts` (lines 60-76):**
```typescript
async function getTranscriptExcerpt(
  videoId: string,
  startTime: number,
  endTime: number
): Promise<string> {  // ❌ Returns text only
  // Fetches transcript segments, no video file
}
```

**Atomization prompt (line 95-96):**
```typescript
CONTEXT (Transcript excerpt):
${blockText}  // ❌ Text only
```

### Why This Is Wrong

From the PRD:
> "Gemini 3 Pro Preview has native video understanding. It watches AND listens to content simultaneously."

Current implementation only gives Gemini the transcript, which means it's **blind** to:

1. **Visual Emotions**
   - Can't see facial expressions (smile vs grimace)
   - Can't detect body language (nervous fidgeting, relaxed posture)
   - Can't identify "polite smile" vs "genuine laugh"

2. **On-Screen Text**
   - Location titles: "Seoul, South Korea"
   - Product names visible in frame
   - Social media handles shown on screen

3. **Visual Actions Without Dialogue**
   - Someone hands Kara food (no words spoken)
   - Camera focuses on disgusted face (silent reaction)
   - Background: crowd gathering to watch

4. **Cinematography Context**
   - Close-up on trembling hand (indicates fear)
   - Wide shot showing isolation (indicates loneliness)
   - Dutch angle (indicates tension/unease)

5. **Scene Composition**
   - Cluttered background = chaotic energy
   - Minimalist setting = calm, focused
   - Neon lights = urban, energetic vibe

### From `docs/02_AI_PROMPTS.md`

The atomization prompt explicitly requires:

```
2. **Visual Cue Prediction** (For verification):
   - Predict what visual evidence should confirm your analysis
   - Example: "Hand trembling, forced smile, rapid blinking"
```

**How can Gemini predict visual cues if it never sees the video?**

It can't. This is pure theater—pretending to analyze video while only reading text.

### Correct Implementation

**Gemini API supports native video:**

```typescript
import { GoogleGenerativeAI } from '@google/generative-ai';
import { readFileSync } from 'fs';

const genAI = new GoogleGenerativeAI(process.env.GOOGLE_AI_API_KEY);
const model = genAI.getGenerativeModel({ model: 'gemini-3-pro-preview' });

// Upload video file
const videoData = readFileSync('/path/to/video.mp4');
const videoPart = {
  inlineData: {
    data: videoData.toString('base64'),
    mimeType: 'video/mp4',
  },
};

// Send video + prompt to Gemini
const result = await model.generateContent([
  videoPart,
  { text: atomizationPrompt }
]);
```

**Updated function signatures:**

```typescript
// segmentation.ts
export async function segmentVideo(
  videoId: string,
  videoFilePath: string,      // ✅ Full video file
  transcriptText: string,     // ✅ Text for reference
  durationSeconds: number
): Promise<SegmentationResult>

// atomization.ts
export async function atomizeBlock(
  videoId: string,
  blockId: string,
  videoFilePath: string,      // ✅ Full video file
  startTime: number,
  endTime: number,
  transcriptExcerpt: string   // ✅ Text for reference
): Promise<AtomizationResult>
```

**Note:** Gemini receives BOTH video + transcript. Transcript helps with exact timestamps and speaker names, but video provides the visual analysis.

---

## Impact on Current Architecture

### Files That Need Changes

1. **`src/workers/video-processing-worker.ts`**
   - Stop creating proxy segments upfront
   - Download full master once
   - Pass master file to all AI processing steps
   - Create proxy segments AFTER atomization complete (for storage/UI only)

2. **`src/lib/processing/segmentation.ts`**
   - Add `videoFilePath` parameter
   - Update Gemini call to include video upload
   - Keep transcript for reference only

3. **`src/lib/processing/atomization.ts`**
   - Add `videoFilePath` parameter
   - Update Gemini call to include video upload
   - Transcript becomes supplementary data

4. **`src/lib/ai/gemini.ts`**
   - Add `analyzeVideoWithHighThinking()` function
   - Support video file upload to Gemini API
   - Handle large video files (may need chunking for Gemini limits)

5. **`src/lib/processing/segment-processor.ts`**
   - Rename to `proxy-segment-generator.ts` (clarify purpose)
   - Move to run AFTER atomization, not before
   - Only used for storage optimization, not AI processing

### Database Changes

**No schema changes needed.** The `processing_segments` table can be repurposed:
- Instead of tracking "AI processing progress per segment"
- Track "proxy generation progress per segment"
- Rename to `proxy_segments` for clarity

---

## Gemini API Limits

### Video Upload Constraints

**Gemini 3 Pro Preview limits:**
- Max video size: **~2GB per request**
- Max duration: **~1 hour per request**

### Solution for 2-Hour Videos

**Option 1: Split by Narrative Blocks (RECOMMENDED)**

```
1. Transcribe full 2-hour video (ElevenLabs)
2. Segment into narrative blocks (Gemini with transcript only)
3. For each block, extract video segment:
   - Block 1 (0:00-8:30): Extract 8.5 min video
   - Block 2 (8:30-15:00): Extract 6.5 min video
   - etc.
4. Atomize each block with its video segment (Gemini watches each block)
```

**Benefits:**
- Respects Gemini's limits (most blocks < 5 min)
- Natural scene boundaries (not arbitrary time cuts)
- Each block has full context within its scene

**Option 2: Hierarchical Processing**

```
1. Transcribe full video
2. Segment into 30-min chunks (under Gemini limit)
3. Gemini watches each 30-min chunk → creates narrative blocks
4. Extract each block as video file
5. Atomize each block with Gemini watching
```

---

## Recommended Solution

### New Processing Pipeline

```
========================================
PHASE 1: FULL VIDEO DOWNLOAD
========================================
1. Download 2-hour master from S3 (streaming, ~15 min)
2. Store locally: /tmp/video-{videoId}/master.mp4

========================================
PHASE 2: TRANSCRIPTION (FULL VIDEO)
========================================
3. ElevenLabs transcribes entire 2-hour video
4. Result: Uninterrupted transcript with speaker diarization
5. Store in database: transcripts table

========================================
PHASE 3: SEGMENTATION (TRANSCRIPT ONLY)
========================================
6. Gemini reads full transcript + duration
7. Identifies natural scene boundaries
8. Creates narrative blocks (30s - 5min each)
9. Store in database: narrative_blocks table

========================================
PHASE 4: BLOCK VIDEO EXTRACTION
========================================
10. For each narrative block:
    - Use ffmpeg to extract video segment from master
    - Example: Block at 3:24-8:47 → extract 5min 23sec video
    - Store: /tmp/video-{videoId}/block-{blockId}.mp4

========================================
PHASE 5: ATOMIZATION (VIDEO + TRANSCRIPT)
========================================
11. For each block:
    - Load block video file
    - Load transcript excerpt for that block
    - Send BOTH to Gemini:
      ✅ Video: Gemini watches for visual cues
      ✅ Transcript: Provides exact words/timestamps
    - Gemini extracts atoms with Thought Signatures
12. Store atoms in database with embeddings

========================================
PHASE 6: PROXY GENERATION (STORAGE ONLY)
========================================
13. Split master into 5-min proxy segments (480p)
14. Upload to Supabase Storage
15. Used for: UI playback, search preview
16. NOT used for: AI processing (already complete)

========================================
PHASE 7: CLEANUP
========================================
17. Delete local master file
18. Delete extracted block videos
19. Mark video READY
```

### Timeline for 2-Hour Video

| Phase | Time | Notes |
|-------|------|-------|
| Download | 15 min | S3 → local disk |
| Transcription | 20 min | ElevenLabs full video |
| Segmentation | 2 min | Gemini transcript analysis |
| Block Extraction | 5 min | FFmpeg (24 blocks) |
| Atomization | 30 min | Gemini watches 24 blocks |
| Proxy Generation | 15 min | FFmpeg 480p conversion |
| Cleanup | 1 min | Delete temp files |
| **TOTAL** | **~90 min** | End-to-end processing |

---

## Action Items

### Immediate (Critical Path)

1. ✅ Document architectural gaps (this file)
2. ⏸️ Update `src/lib/ai/gemini.ts` - add video upload support
3. ⏸️ Refactor worker pipeline to process full master first
4. ⏸️ Update segmentation to receive full video
5. ⏸️ Update atomization to receive block video files
6. ⏸️ Move proxy generation to AFTER atomization
7. ⏸️ Test with real 2-hour video

### Testing Validation

To verify the fix works:

1. **Upload 2-hour video**
2. **Check transcript continuity:**
   - No mid-sentence breaks
   - Speaker IDs consistent throughout
3. **Check segmentation:**
   - Natural scene boundaries (not every 5 minutes)
   - Blocks make narrative sense
4. **Check atoms:**
   - Include visual cue predictions (proves Gemini watched video)
   - Cinematography tags present (shot type, camera movement)
   - Thought signatures reference visual emotions

If atoms say "Hand trembling, forced smile" → Gemini watched the video ✅
If atoms only paraphrase dialogue → Gemini only read transcript ❌

---

## Conclusion

The current architecture has two critical flaws:

1. **Segmentation for processing instead of storage** - Breaks scene continuity
2. **Text-only AI analysis** - Gemini is blind, violates PRD requirements

Both must be fixed for the system to work as designed. The recommended solution:

- **Download full master once**
- **Process complete video for AI analysis**
- **Create proxy segments AFTER atomization (storage only)**
- **Send actual video files to Gemini API**

This aligns with the original PRD and unlocks the full power of Gemini's multimodal understanding.

---

**Status:** 🔴 REQUIRES IMMEDIATE REFACTORING
**Priority:** P0 (System cannot function correctly without this fix)
**Estimated Refactoring Time:** 4-6 hours
