# New Session Prompt for Claude Code

Copy and paste this into a fresh Claude Code chat to continue development:

---

Hi Claude! I need you to continue development on the **Haiya.ai** video processing platform.

## Context
This is an **existing, operational project** with a critical optimization needed. Please read these files immediately to get up to speed:

1. **`HANDOFF.md`** - Complete system status and current task
2. **`CLAUDE.md`** - Project architecture and guidelines
3. **`ralph/progress.txt`** - Task completion status

## Current Task: Fix ElevenLabs Transcription

**Problem:** ElevenLabs API rejects video files over ~30MB with 400 error.

**Solution:** Convert video to MP3 audio before sending to ElevenLabs.

### Implementation Required

Modify `infinite-cinema/src/lib/processing/transcription.ts`:

1. Add FFmpeg function to extract MP3 audio:
   ```bash
   ffmpeg -i input.mp4 -vn -acodec libmp3lame -ab 128k -ar 44100 -ac 1 output.mp3
   ```

2. Update `transcribeVideo()` function to:
   - Extract MP3 to temp directory (`C:\Users\brian\AppData\Local\Temp\`)
   - Send MP3 to ElevenLabs instead of full video
   - Clean up temp MP3 file after transcription

3. Add helper function in `infinite-cinema/src/lib/processing/ffmpeg.ts`:
   ```typescript
   export async function extractAudioToMP3(videoPath: string): Promise<string>
   ```

### Testing
After implementation, test with:
```bash
node infinite-cinema/check-video-status.mjs
node infinite-cinema/retry-failed-jobs.mjs
```

### Success Criteria
- ✅ Videos over 30MB successfully transcribe
- ✅ Temp MP3 files cleaned up after processing
- ✅ No errors in worker logs
- ✅ Transcripts appear in database

## System Info
- **Working Directory:** `C:\Users\brian\OneDrive\Documents\Claude Code\infinite-cinema`
- **Platform:** Windows
- **Dev Server:** http://localhost:3002
- **Admin Password:** haiya2024

## Important Notes
- System is fully operational except for this transcription issue
- All 45 Ralph tasks completed (Phase 1-4)
- 2 test videos successfully processed through full pipeline
- Don't modify AI prompts in `docs/02_AI_PROMPTS.md` (they're constants)
- Always read reference docs before implementing

## After Fixing
1. Test with a large video file (50MB+)
2. Commit changes with descriptive message
3. Update `HANDOFF.md` with results

Let me know when you're ready to start and I'll guide you through testing!
