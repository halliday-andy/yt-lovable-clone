# Timestamp Alignment Fix - Testing Guide

## Problem Summary
Video clip timestamps from ElevenLabs transcription are misaligned with actual video playback positions by 30-90 seconds.

## Diagnostic Tools Added

### 1. Enhanced Logging
The transcription pipeline now logs:
- Video metadata before MP3 conversion (start_time offsets)
- First and last word timestamps from ElevenLabs
- Warnings for non-zero start_time values

### 2. Diagnostic Script
Run the standalone diagnostic tool to analyze any video file:

```bash
cd C:\Users\brian\OneDrive\Documents\Claude Code\infinite-cinema
npx ts-node scripts/diagnose-timestamps.ts "path/to/video.mp4"
```

This will:
- Probe the original video for timing metadata
- Convert to MP3 (same as production)
- Probe the MP3 for timing metadata
- Calculate and report any timing offsets
- Recommend fixes

## Testing Steps

### Step 1: Run Diagnostic on Known Problem Video

If you have a video that exhibits the 30-90 second offset:

```bash
npx ts-node scripts/diagnose-timestamps.ts "path/to/problem-video.mp4"
```

Look for output like:
```
🔢 TIMESTAMP OFFSET ANALYSIS:
   Video Start Time:     00:00:01.500
   Audio Start Time:     00:00:00.000
   MP3 Start Time:       00:00:00.000

   Offset (Video - MP3):       1.500s

💡 DIAGNOSIS:
   🔴 ISSUE FOUND: MP3 timestamps are offset by 1.500s from video
   📝 Recommendation: Add 1.500s to all ElevenLabs timestamps
```

### Step 2: Check Existing Videos in Database

For videos already processed, check their metadata:

```javascript
// In Supabase SQL Editor or check-status.mjs
SELECT
  id,
  title,
  transcript_json->'video_metadata' as timing_metadata,
  transcript_json->'words'->0 as first_word,
  transcript_json->'words'->>-1 as last_word
FROM videos
WHERE status = 'READY'
LIMIT 5;
```

Look for:
- `timing_metadata.videoStartTime` - should be 0 for most videos
- `timing_metadata.audioStartTime` - should be 0 for most videos
- `timing_metadata.formatStartTime` - should be 0 for most videos

### Step 3: Process a New Video with Enhanced Logging

Upload a new video through the UI and monitor the logs:

```bash
cd C:\Users\brian\OneDrive\Documents\Claude Code\infinite-cinema
npm run dev
```

Watch for these log lines:
```
[Transcription <uuid>] Video metadata: { videoStartTime: 0, audioStartTime: 0, formatStartTime: 0 }
[Transcription <uuid>] First word: "Hey" at 0.5s
[Transcription <uuid>] Last word: "bye" at 120.3s
```

If you see:
```
⚠️  WARNING: Non-zero start_time detected!
   Video stream: 1.5s
   Audio stream: 0.0s
   Container: 0.0s
   This may cause timestamp misalignment!
```

Then you've identified the root cause!

### Step 4: Test Video Playback

After processing completes:
1. Go to `/search` and search for a specific phrase
2. Click a clip to preview
3. Note the actual timestamp where the phrase appears vs. where playback starts
4. Calculate the difference

## Expected Findings

### Scenario A: Container Start Time Offset
If videos have non-zero `start_time` in their container metadata, the MP3 conversion resets timing to 0:00:00, but the original video still expects the offset.

**Fix Required**: Adjust ElevenLabs timestamps by adding the video `start_time` offset.

### Scenario B: YouTube Download Artifact
YouTube videos downloaded via yt-dlp may have timing artifacts from ad insertion points or stream segmentation.

**Fix Required**: Use FFmpeg `-ss 0` flag or `-avoid_negative_ts 1` during MP3 conversion.

### Scenario C: ElevenLabs Timestamp Format
ElevenLabs might be returning timestamps in a different format (milliseconds vs seconds).

**Fix Required**: Verify and convert timestamp units.

## Implementation Plan (After Root Cause Identified)

### Option 1: Adjust During Storage (Recommended)
Modify `atomization.ts` to apply offset correction when storing atoms:

```typescript
const timingOffset = videoMetadata.videoStartTime || videoMetadata.audioStartTime;

const { error: insertError } = await supabase.from('atoms').insert({
  // ... other fields
  start_time_seconds: atom.start_time + timingOffset,
  end_time_seconds: atom.end_time + timingOffset,
  // ...
});
```

### Option 2: Fix MP3 Conversion
Modify `convertToMP3` to preserve timing:

```typescript
const args = [
  '-ss', '0', // Explicitly start at 0
  '-i', inputPath,
  '-vn',
  '-acodec', 'libmp3lame',
  '-b:a', '128k',
  '-ar', '44100',
  '-avoid_negative_ts', '1', // Fix negative timestamp issues
  '-y',
  outputPath,
];
```

### Option 3: Retroactive Correction
For existing videos, run a migration script:

```typescript
// Adjust all atoms for a video by detected offset
UPDATE atoms
SET
  start_time_seconds = start_time_seconds + <offset>,
  end_time_seconds = end_time_seconds + <offset>
WHERE video_id = '<video-id>';
```

## Next Steps

1. ✅ Run diagnostic script on problem video
2. ✅ Identify the exact offset pattern
3. Choose appropriate fix (Option 1, 2, or 3)
4. Implement fix
5. Test with new video upload
6. Verify existing videos still work (or plan migration)
7. Update documentation

## Manual Testing Checklist

- [ ] Diagnostic script runs without errors
- [ ] Problem video shows expected offset in diagnostic output
- [ ] Enhanced logging appears in console during processing
- [ ] timing_metadata is stored in database
- [ ] New videos process successfully
- [ ] Clip preview timestamps are accurate (±2 seconds acceptable)
- [ ] Existing videos still play correctly after fix

## Rollback Plan

If the fix causes issues:
1. Revert changes to `transcription.ts` and `atomization.ts`
2. Clear `transcript_json.video_metadata` from affected videos
3. Re-process videos if necessary

## Contact

Document findings and recommended fix approach in:
- Update `TIMESTAMP_ISSUE.md` with results
- Update `ralph/progress.txt` when complete
- Commit with message: `fix(P7-004): resolve timestamp alignment issue`
