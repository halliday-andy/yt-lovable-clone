# Timestamp Alignment Issue (P7-004)

## Problem
Video clip timestamps from transcription are misaligned with actual video playback positions by 30-90 seconds.

## Examples
1. Generic clip: Off by ~30 seconds
2. Glühwein clip:
   - Transcript excerpt: "They don't even get the mug dirty. They put Kara's glühwein in a cup inside of her mug"
   - Expected timestamp: ~2:20
   - Actual timestamp: ~3:50
   - Difference: ~90 seconds

## Current Flow
1. **MP3 Conversion**: FFmpeg converts video to MP3
   ```bash
   ffmpeg -i input.mp4 -vn -acodec libmp3lame -b:a 128k output.mp3
   ```

2. **Transcription**: ElevenLabs Scribe processes MP3
   - Returns transcript with word-level timestamps
   - Timestamps are relative to audio stream start

3. **Atomization**: Gemini analyzes transcript
   - Uses ElevenLabs timestamps to mark atom boundaries
   - Stores `start_time_seconds` and `end_time_seconds`

4. **Video Playback**: Browser video element
   - Plays master video from S3
   - Seeks to `start_time_seconds` from atom record

## Potential Root Causes

### 1. Video vs Audio Stream Timing
- MP3 conversion may introduce delay
- Video container might have offset between video/audio streams
- FFmpeg metadata might not preserve original timing

### 2. ElevenLabs Timestamp Reference
- Check if timestamps are relative to audio start or absolute
- Verify if silence/padding at video start affects timing
- Confirm timestamp format (seconds vs milliseconds)

### 3. FFmpeg Conversion Issues
- Audio stream might not start at 0:00
- Container format (MP4) might have non-zero start time
- Codec delays or padding could shift timestamps

### 4. Video Container Metadata
- Check `ffprobe` output for start_time offset
- Verify if video has pre-roll or encoding delays
- Look for moov atom position (fast start vs slow start)

## Investigation Steps

1. **Compare original video metadata**
   ```bash
   ffprobe -i video.mp4 -show_streams -show_format
   ```
   - Check `start_time` for audio and video streams
   - Look for `duration` mismatches

2. **Test MP3 conversion timing**
   ```bash
   ffmpeg -i video.mp4 -vn -acodec copy audio.aac
   ffprobe -i audio.aac -show_format
   ```
   - Compare AAC vs MP3 timing
   - Check if conversion adds offset

3. **Verify ElevenLabs response format**
   - Log raw transcription response
   - Check timestamp units (seconds vs milliseconds)
   - Verify if timestamps include silence at start

4. **Test with known timestamps**
   - Find a video with burned-in timecode
   - Compare ElevenLabs timestamps to visual timecode
   - Identify systematic offset

## Potential Fixes

### Option 1: Adjust timestamps in database
```typescript
// Add offset to all atoms during processing
const TIMESTAMP_OFFSET = -90; // seconds (negative = shift earlier)
atom.start_time_seconds += TIMESTAMP_OFFSET;
atom.end_time_seconds += TIMESTAMP_OFFSET;
```

### Option 2: Extract audio with proper timing
```bash
# Use -ss 0 to ensure audio starts at 0:00
ffmpeg -ss 0 -i input.mp4 -vn -acodec libmp3lame -b:a 128k output.mp3
```

### Option 3: Use video stream timestamp as reference
```bash
# Get video start_time and adjust audio accordingly
ffmpeg -i input.mp4 -map 0:a -ss $(ffprobe ...) -acodec libmp3lame output.mp3
```

### Option 4: Re-transcribe with FFmpeg metadata injection
```typescript
// Pass original video metadata to ElevenLabs
// Or adjust returned timestamps based on video container info
```

## Testing Plan
1. Create test video with known timestamps
2. Process through full pipeline
3. Verify atom timestamps match actual video positions
4. Test with multiple video formats (different encodings, container formats)
5. Validate fix doesn't break existing processed videos

## Files to Investigate
- `src/lib/processing/transcription.ts` - MP3 conversion and ElevenLabs call
- `src/lib/processing/atomization.ts` - Timestamp storage
- `src/lib/ai/elevenlabs.ts` - API response parsing
- `src/components/search/ClipPreview.tsx` - Video playback
- `src/app/api/videos/[id]/proxy/route.ts` - Video streaming

## ✅ Investigation Complete (2026-01-24)

### Changes Implemented:
1. ✅ Enhanced `getVideoMetadata()` to capture `start_time` offsets from video/audio streams
2. ✅ Added diagnostic logging to transcription pipeline:
   - Logs video metadata before MP3 conversion
   - Warns if non-zero start_time detected
   - Logs first/last word timestamps from ElevenLabs
   - Stores timing metadata in `videos.transcript_json.video_metadata`
3. ✅ Created standalone diagnostic tool: `scripts/diagnose-timestamps.ts`
4. ✅ Fixed TypeScript bugs in `transcription.ts`
5. ✅ Created comprehensive testing guide: `TIMESTAMP_FIX_TESTING.md`

### Root Cause Hypothesis:
Video container has non-zero `start_time` metadata, but MP3 conversion resets to 0:00:00.
This creates a systematic offset between ElevenLabs timestamps (MP3-based) and video playback (master-based).

### Next Steps:
1. **TESTING REQUIRED**: Run diagnostic on problem video to confirm offset
   ```bash
   npx ts-node scripts/diagnose-timestamps.ts "path/to/gluhwein-video.mp4"
   ```

2. **After confirming offset**, implement fix in `atomization.ts`:
   - Apply `timingOffset` when storing atom timestamps
   - See `TIMESTAMP_FIX_SUMMARY.md` for implementation details

3. **Migration**: Re-process or retroactively adjust existing videos

### Documentation:
- See `TIMESTAMP_FIX_SUMMARY.md` for complete implementation details
- See `TIMESTAMP_FIX_TESTING.md` for testing procedures
