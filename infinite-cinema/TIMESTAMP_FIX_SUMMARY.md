# Timestamp Alignment Fix - Implementation Summary

## Changes Made

### 1. Enhanced FFmpeg Metadata Extraction
**File**: `src/lib/processing/ffmpeg.ts:111-170`

Modified `getVideoMetadata()` to capture timing offsets:
- `videoStartTime`: Start time of video stream
- `audioStartTime`: Start time of audio stream
- `formatStartTime`: Start time of container format

These fields detect non-zero start times that cause timestamp misalignment.

### 2. Enhanced Transcription Logging
**File**: `src/lib/processing/transcription.ts:140-221`

Added diagnostic logging:
- Probe video metadata BEFORE MP3 conversion
- Log detected timing offsets with warnings
- Log first/last word timestamps from ElevenLabs
- Store timing metadata in `videos.transcript_json.video_metadata`

### 3. Diagnostic Tool
**File**: `scripts/diagnose-timestamps.ts`

Standalone script to analyze any video file:
```bash
npx ts-node scripts/diagnose-timestamps.ts "path/to/video.mp4"
```

Features:
- Probes original video for timing metadata
- Converts to MP3 (same as production pipeline)
- Probes MP3 for timing metadata
- Calculates timing offsets
- Recommends fix approach

### 4. Testing Guide
**File**: `TIMESTAMP_FIX_TESTING.md`

Comprehensive guide for:
- Running diagnostic on problem videos
- Checking existing videos in database
- Processing new videos with enhanced logging
- Implementing the fix once root cause is identified

### 5. Bug Fixes
**File**: `src/lib/processing/transcription.ts:52, 76-78`

Fixed existing TypeScript errors:
- Changed `w.word` to `w.text` (line 76)
- Added null-coalescing for `confidence` field (lines 52, 78)

## Root Cause Hypothesis

Based on code analysis, the likely causes are:

### Most Likely: Video Container Start Time Offset
Some videos (especially YouTube downloads) have non-zero `start_time` metadata in their container:
- Video stream: `start_time: 1.5s`
- Audio stream: `start_time: 0.0s`

When FFmpeg converts to MP3:
- MP3 always starts at `0:00:00.000`
- Original video preserves its `start_time` offset

Result:
- ElevenLabs transcribes MP3 with timestamps starting at 0s
- Browser plays master video with timestamps starting at 1.5s
- **Mismatch: 1.5 second offset**

### Secondary Cause: YouTube Stream Segmentation
YouTube videos may have timing artifacts from:
- Ad insertion points
- DASH/HLS segment boundaries
- Re-encoding during download

This can create 30-90 second offsets depending on where segments start.

## Testing Results Needed

To confirm root cause, run:

```bash
npx ts-node scripts/diagnose-timestamps.ts "path/to/gluhwein-video.mp4"
```

Expected output for 90-second offset case:
```
⚠️  POTENTIAL TIMING ISSUES:
   ⚠️  Video stream has non-zero start_time: 90.0s

🔢 TIMESTAMP OFFSET ANALYSIS:
   Offset (Video - MP3):       90.000s

💡 DIAGNOSIS:
   🔴 ISSUE FOUND: MP3 timestamps are offset by 90.000s from video
   📝 Recommendation: Add 90.000s to all ElevenLabs timestamps
```

## Recommended Fix (After Testing)

### Implementation in atomization.ts

Modify `atomizeVideo()` to apply timing correction:

```typescript
// At line 258, after getting video metadata
const videoMetadata = await getVideoMetadata(videoFilePath);

// Calculate timing offset (use largest non-zero value)
const timingOffset = Math.max(
  videoMetadata.videoStartTime,
  videoMetadata.audioStartTime,
  videoMetadata.formatStartTime
);

if (timingOffset > 0.1) {
  console.warn(`[Atomization ${videoId}] Applying timing offset: ${timingOffset}s`);
}

// Later, when storing atoms (line 330):
const { error: insertError } = await supabase.from('atoms').insert({
  // ... other fields
  start_time_seconds: atom.start_time + timingOffset,
  end_time_seconds: atom.end_time + timingOffset,
  // ...
});
```

### Alternative: Fix MP3 Conversion

Modify `convertToMP3()` in `ffmpeg.ts:229-245`:

```typescript
export async function convertToMP3(
  inputPath: string,
  outputPath: string,
  options: FFmpegOptions = {}
): Promise<void> {
  const args = [
    '-ss', '0',                    // Explicitly start at 0
    '-i', inputPath,
    '-vn',
    '-acodec', 'libmp3lame',
    '-b:a', '128k',
    '-ar', '44100',
    '-avoid_negative_ts', '1',     // Fix negative timestamp issues
    '-y',
    outputPath,
  ];

  await executeFFmpeg(args, options);
}
```

## Migration Plan for Existing Videos

If fix is confirmed and implemented, existing videos will need correction:

```sql
-- Option 1: Re-process affected videos
UPDATE videos
SET status = 'UPLOADED',
    status_message = 'Queued for re-processing with timestamp fix'
WHERE id IN (
  SELECT DISTINCT video_id
  FROM atoms
  WHERE created_at < '2026-01-24'  -- Before fix was deployed
);

-- Option 2: Retroactive offset adjustment (if offset is consistent)
UPDATE atoms
SET
  start_time_seconds = start_time_seconds + <detected_offset>,
  end_time_seconds = end_time_seconds + <detected_offset>
WHERE video_id IN (SELECT id FROM videos WHERE <criteria>);
```

## Next Steps

1. **Testing Phase**:
   - [ ] Run diagnostic script on known problem video
   - [ ] Confirm exact offset pattern
   - [ ] Process test video with enhanced logging
   - [ ] Verify timing metadata is captured

2. **Implementation Phase**:
   - [ ] Implement chosen fix (atomization offset OR MP3 conversion)
   - [ ] Add unit tests for timing correction
   - [ ] Test with new video upload
   - [ ] Verify clip preview accuracy

3. **Migration Phase**:
   - [ ] Identify affected videos
   - [ ] Choose migration strategy
   - [ ] Run migration script
   - [ ] Verify existing clips still work

4. **Documentation**:
   - [ ] Update CLAUDE.md with timing correction notes
   - [ ] Update ralph/progress.txt
   - [ ] Mark P7-004 as complete

## Rollback Plan

If fix causes issues:
1. Revert code changes
2. Re-process affected videos
3. Clear `video_metadata` from `transcript_json`

## Files Modified

- ✅ `src/lib/processing/ffmpeg.ts` - Enhanced metadata extraction
- ✅ `src/lib/processing/transcription.ts` - Enhanced logging + bug fixes
- ✅ `scripts/diagnose-timestamps.ts` - New diagnostic tool
- ✅ `TIMESTAMP_FIX_TESTING.md` - Testing guide
- ⏳ `src/lib/processing/atomization.ts` - Pending fix implementation

## Estimated Impact

- **New videos**: Immediate fix, no migration needed
- **Existing videos**: ~50 videos need re-processing or retroactive correction
- **Performance**: No impact (offset calculation is trivial)
- **Breaking changes**: None (backwards compatible)

## Success Criteria

- [ ] Diagnostic tool identifies exact offset on problem video
- [ ] New videos process with accurate timestamps (±2s tolerance)
- [ ] Clip preview plays at correct position
- [ ] Existing videos continue to work
- [ ] No TypeScript errors
- [ ] All tests pass
