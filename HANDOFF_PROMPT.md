# Haiya.ai Video Processing Platform - Session Handoff

## Quick Start Command

```bash
cd "C:\Users\brian\OneDrive\Documents\Claude Code\infinite-cinema"
```

## Project Status Summary

**Haiya.ai** is a fully functional video processing platform that transforms video libraries into searchable, intelligent databases using AI. The system is **OPERATIONAL** with all core features working.

### What's Complete ✅
- **All 45 tasks across Phases 1-4** (100% complete)
- Full 9-stage video processing pipeline validated
- Haiya.ai rebrand with landing page and admin gate
- Database schema, migrations, and RLS policies
- Authentication and protected routes
- Video upload (single + bulk)
- Entity management (Cast List)
- ElevenLabs transcription with speaker diarization
- Gemini segmentation and atomization
- Safety audit (copyright/brand detection)
- OpenAI embeddings for vector search
- Semantic search with natural language queries
- Ghost Editor with clip trimming
- Clip export and conform engine
- Admin panel and monitoring tools

### Current Issue 🔨
**Problem**: Large video files (>100MB) cause ElevenLabs API timeouts during transcription.

**Solution**: Convert videos to MP3 audio before sending to ElevenLabs (reduces file size by ~90% while preserving audio quality).

**Next Task**: P5-001 - Implement MP3 conversion in transcription pipeline

## System Architecture

### Tech Stack
- **Frontend**: Next.js 14 (App Router), TypeScript, Tailwind, shadcn/ui
- **Backend**: Supabase (PostgreSQL, Auth, Storage)
- **AI Services**:
  - Google Gemini 3 Pro Preview (segmentation, atomization)
  - ElevenLabs Scribe v2 (transcription with speaker diarization)
  - OpenAI text-embedding-3-small (1536-dim vectors)
- **Video Processing**: FFmpeg (proxy generation, clip extraction, MP3 conversion)
- **Storage**:
  - AWS S3 Glacier Instant Retrieval (master files - cold storage)
  - Supabase Storage (proxies, thumbnails - hot storage)

### Processing Pipeline (9 Stages)

```
1. UPLOAD → User uploads MP4 + metadata
2. STORAGE → Master to S3, proxy to Supabase
3. METADATA → FFmpeg extracts duration, resolution
4. TRANSCRIBE → ElevenLabs Scribe v2 with speaker diarization
5. SEGMENT → Gemini creates narrative blocks
6. ATOMIZE → Gemini extracts searchable atoms
7. SAFETY → Gemini Flash audits for copyright/brands
8. EMBED → OpenAI generates search vectors
9. PROXY → FFmpeg creates 480p proxy for playback
```

## File Structure

```
infinite-cinema/
├── src/
│   ├── app/                  # Next.js App Router
│   │   ├── (dashboard)/      # Protected routes
│   │   ├── gate/             # Admin authentication
│   │   └── api/              # API endpoints
│   ├── components/           # React components
│   ├── lib/
│   │   ├── ai/               # AI service integrations
│   │   ├── processing/       # Video processing logic
│   │   ├── supabase/         # Database clients
│   │   └── logger.ts         # Centralized logging
│   └── workers/
│       └── video-processing-worker.ts  # Background processor
├── docs/                     # **READ THESE FIRST**
│   ├── 01_DATABASE_SCHEMA.md
│   ├── 02_AI_PROMPTS.md      # DO NOT MODIFY PROMPTS
│   ├── 03_API_SPECS.md
│   └── 04_INFRA_SETUP.md
├── ralph/                    # Autonomous implementation tracking
│   ├── tasks.json
│   └── progress.txt
└── Helper scripts (*.mjs)
```

## Critical Files to Understand

| File | Purpose |
|------|---------|
| `src/workers/video-processing-worker.ts` | Main orchestrator for 9-stage pipeline |
| `src/lib/processing/transcription.ts` | **MODIFY THIS** - Add MP3 conversion here |
| `src/lib/ai/elevenlabs.ts` | ElevenLabs API client |
| `docs/02_AI_PROMPTS.md` | AI prompts - **TREAT AS CONSTANTS** |
| `docs/01_DATABASE_SCHEMA.md` | Database structure |

## Environment Setup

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
```

### Running the System

1. **Start Development Server**:
   ```bash
   npm run dev
   ```
   Access at: http://localhost:3002

2. **Start Background Worker**:
   ```bash
   ./start-worker.bat
   # OR
   node src/workers/video-processing-worker.ts
   ```

3. **Monitor Processing**:
   ```bash
   node check-video-status.mjs
   node view-logs.mjs
   ```

## Helper Scripts

| Script | Purpose |
|--------|---------|
| `check-video-status.mjs` | View status of all videos |
| `retry-failed-jobs.mjs` | Retry failed processing jobs |
| `clean-failed-video.mjs` | Reset video to UPLOADED state |
| `requeue-video.mjs` | Manually queue video for processing |
| `view-logs.mjs` | Tail application logs |

## Task P5-001: MP3 Conversion Implementation

### Objective
Modify the transcription pipeline to convert video files to MP3 before sending to ElevenLabs, reducing file size by ~90% while maintaining audio quality for speaker diarization.

### Implementation Steps

1. **Modify `src/lib/processing/transcription.ts`**:
   - Add MP3 conversion step before ElevenLabs upload
   - Use FFmpeg command:
     ```bash
     ffmpeg -i input.mp4 -vn -acodec libmp3lame -b:a 128k -ar 44100 output.mp3
     ```
   - Store MP3 in temporary location
   - Upload MP3 to ElevenLabs instead of full video
   - Clean up temporary MP3 after successful transcription

2. **Test with existing videos**:
   - Use `requeue-video.mjs` to reprocess test videos
   - Verify transcription quality remains high
   - Confirm speaker diarization still works

3. **Update documentation**:
   - Add note to `docs/03_API_SPECS.md` about MP3 conversion
   - Update processing pipeline diagram in `CLAUDE.md`

### Acceptance Criteria
- [ ] FFmpeg MP3 conversion implemented in transcription.ts
- [ ] Large videos (>100MB) successfully transcribe without timeout
- [ ] Speaker diarization quality maintained
- [ ] Temporary files cleaned up after processing
- [ ] Worker logs show MP3 conversion step
- [ ] Type checks pass: `npx tsc --noEmit`
- [ ] Build succeeds: `npm run build`

### Reference Code Location
- **Primary file**: `infinite-cinema/src/lib/processing/transcription.ts:1-120`
- **FFmpeg utils**: `infinite-cinema/src/lib/processing/ffmpeg.ts:1-80`
- **Worker orchestrator**: `infinite-cinema/src/workers/video-processing-worker.ts:140-160`

## Ralph Autonomous Implementation Mode

The project uses Ralph for autonomous task execution:

```bash
# Run one iteration (review after each task)
./ralph/ralph-once.sh

# Run continuously until complete
./ralph/afk-ralph.sh --max-iterations 10
```

Ralph will:
1. Read `ralph/progress.txt` for next pending task
2. Implement according to `ralph/tasks.json` acceptance criteria
3. Run feedback loops (type check, lint, build)
4. Update progress and commit
5. Move to next task

## Important Implementation Rules

1. **ALWAYS read `docs/` files before implementation**
2. **NEVER modify prompts in `docs/02_AI_PROMPTS.md`** - they are constants
3. **Run feedback loops before marking tasks complete**:
   ```bash
   npx tsc --noEmit
   npm run lint
   npm run build
   ```
4. **Commit after each completed task**
5. **Follow existing patterns** - don't over-engineer

## Testing the Fix

After implementing MP3 conversion:

1. Start the worker:
   ```bash
   ./start-worker.bat
   ```

2. Upload a large test video (>100MB) via dashboard

3. Monitor processing:
   ```bash
   node check-video-status.mjs
   node view-logs.mjs
   ```

4. Verify transcription completes successfully

5. Check transcript quality in video detail page

## Current Git State

```
Branch: main
Ahead of origin/main by 34 commits
Last commit: feat: complete Phase 1-4 implementation with full video processing pipeline
```

All Phase 1-4 work is committed and ready for Phase 5.

## Access Points

- **Landing Page**: http://localhost:3002
- **Admin Gate**: http://localhost:3002/gate (password: `haiya2024`)
- **Dashboard**: http://localhost:3002/dashboard

## Known Working Features

✅ Video upload (single + bulk)
✅ S3 master storage
✅ FFmpeg proxy generation
✅ ElevenLabs transcription (works with small files)
✅ Gemini segmentation
✅ Gemini atomization
✅ Safety audit
✅ OpenAI embeddings
✅ Vector similarity search
✅ Ghost Editor with trim controls
✅ Clip export and conform

## Next Steps After P5-001

Once MP3 conversion is working:
- Test with full-length videos (>1 hour)
- Monitor API costs and processing times
- Consider adding progress updates during transcription
- Add retry logic for failed API calls
- Implement batch processing for multiple videos

---

## Prompt for New Chat Session

Copy everything below this line and paste into a fresh Claude Code chat:

---

**You are continuing work on the Haiya.ai video processing platform. Read the HANDOFF_PROMPT.md file in the repo root for complete context.**

**Current task**: Implement P5-001 - Convert videos to MP3 for ElevenLabs transcription

**Problem**: Large video files (>100MB) cause ElevenLabs API timeouts.

**Solution**: Modify `src/lib/processing/transcription.ts` to convert videos to MP3 before sending to ElevenLabs (reduces file size by ~90%).

**Working directory**: `C:\Users\brian\OneDrive\Documents\Claude Code\infinite-cinema`

**Before starting**:
1. Read `HANDOFF_PROMPT.md` for full context
2. Read `ralph/progress.txt` for current status
3. Read `docs/02_AI_PROMPTS.md` and `docs/03_API_SPECS.md`
4. Review `src/lib/processing/transcription.ts` to understand current implementation

**Acceptance criteria**:
- FFmpeg MP3 conversion (128kbps, 44.1kHz) before ElevenLabs upload
- Temporary file cleanup after successful transcription
- Large videos process without timeout
- Speaker diarization quality maintained
- Type checks and build pass

**When complete**:
- Mark task complete in `ralph/progress.txt`
- Commit with message: `feat(P5-001): add MP3 conversion for ElevenLabs transcription`
- Test with large video file

Start by reading the current transcription.ts implementation and propose your approach.
