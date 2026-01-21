# Haiya.ai Development Handoff

**Date:** January 20, 2025
**Status:** System Operational - Optimization in Progress
**Working Directory:** `C:\Users\brian\OneDrive\Documents\Claude Code\infinite-cinema`

---

## 🎯 Current Task

**CRITICAL ISSUE:** ElevenLabs transcription failing with large video files (29MB+)

### Problem
- Sending full MP4 video files to ElevenLabs Scribe API
- API rejects files over ~30MB with 400 error
- Current implementation: `lib/processing/transcription.ts` (line 59-95)

### Solution Required
Convert video to MP3 audio before sending to ElevenLabs:

1. **Add FFmpeg MP3 extraction** in `lib/processing/transcription.ts`
   - Extract audio track as MP3 (128kbps, mono recommended)
   - Store in temp directory: `C:\Users\brian\AppData\Local\Temp\`
   - Pass MP3 file to ElevenLabs instead of full video

2. **FFmpeg command:**
   ```bash
   ffmpeg -i input.mp4 -vn -acodec libmp3lame -ab 128k -ar 44100 -ac 1 output.mp3
   ```

3. **Clean up temp files** after transcription completes

### Files to Modify
- `infinite-cinema/src/lib/processing/transcription.ts` (main changes)
- `infinite-cinema/src/lib/processing/ffmpeg.ts` (add extractAudioToMP3 function)

---

## ✅ System Status

### Fully Operational Pipeline (9 Stages)
1. ✅ Upload & S3 Storage
2. ✅ Download from S3
3. ✅ FFmpeg Metadata Extraction
4. ❌ **ElevenLabs Transcription** (needs MP3 conversion fix)
5. ✅ Gemini Narrative Segmentation
6. ✅ Gemini Atom Extraction
7. ✅ Gemini Flash Safety Audit
8. ✅ OpenAI Embeddings Generation
9. ✅ FFmpeg Proxy Generation

### Test Results
- **2 videos** successfully processed to READY status
- Processing time: ~5 minutes each
- All stages completed (transcripts, narrative blocks, embeddings generated)

---

## 🚀 Running the System

### Prerequisites
```bash
cd infinite-cinema
npm install
```

### Environment Variables
All required variables already configured in `.env.local`

### Start Development Server
```powershell
npm run dev
# Server: http://localhost:3002
```

### Start Background Worker
```powershell
.\start-worker.bat
# Worker processes videos in background
```

### Access Points
- **Landing Page:** http://localhost:3002
- **Admin Gate:** http://localhost:3002/gate (password: `haiya2024`)
- **Dashboard:** http://localhost:3002/dashboard

---

## 🛠️ Helper Scripts

All scripts located in `infinite-cinema/` directory:

| Script | Purpose |
|--------|---------|
| `check-video-status.mjs` | Monitor video processing status |
| `retry-failed-jobs.mjs` | Retry failed processing jobs |
| `clean-failed-video.mjs` | Reset video to retry processing |
| `requeue-video.mjs` | Manually queue video for processing |
| `view-logs.mjs` | View processing logs |
| `test-elevenlabs.mjs` | Test ElevenLabs API connectivity |

**Run with:** `node script-name.mjs`

---

## 📁 Key Files & Architecture

### Processing Pipeline
```
lib/processing/
├── ffmpeg.ts              # Video/audio manipulation
├── transcription.ts       # ElevenLabs integration ⚠️ NEEDS FIX
├── segmentation.ts        # Gemini narrative blocks
├── atomization.ts         # Gemini atom extraction
├── safety-audit.ts        # Copyright/brand detection
├── embeddings.ts          # OpenAI vector embeddings
└── segment-processor.ts   # Pipeline orchestrator
```

### Workers
```
src/workers/
└── video-processing-worker.ts  # Background job processor
```

### Database
- **Provider:** Supabase (PostgreSQL)
- **Key Tables:** videos, transcripts, narrative_blocks, atoms, entities
- **Migrations:** `supabase/migrations/`

---

## 🔧 Git Status

### Modified Files (Not Committed)
```
M  .claude/settings.local.json
M  infinite-cinema/src/lib/processing/transcription.ts
M  infinite-cinema/src/workers/video-processing-worker.ts
... (see git status for full list)
```

### Untracked Files (Helper Scripts)
```
infinite-cinema/check-video-status.mjs
infinite-cinema/retry-failed-jobs.mjs
infinite-cinema/start-worker.bat
infinite-cinema/view-logs.mjs
... (utilities - not critical to commit)
```

### Branch Status
- **Branch:** main
- **Ahead of origin:** 33 commits
- **Action Needed:** None (local development)

---

## 📋 Ralph Progress

All 45 core tasks completed:
- ✅ Phase 1: Foundation (14/14)
- ✅ Phase 2: Processing Pipeline (10/10)
- ✅ Phase 3: Search & Discovery (5/5)
- ✅ Phase 4: Export & Polish (16/16)

See `ralph/progress.txt` for detailed task list.

---

## 🐛 Known Issues

### 1. ElevenLabs File Size (CRITICAL - IN PROGRESS)
- **Issue:** Large video files rejected by API
- **Status:** Solution identified, ready to implement
- **Fix:** Convert to MP3 before upload (see Current Task above)

### 2. Worker Stability
- **Issue:** Worker occasionally needs restart
- **Workaround:** Use `start-worker.bat` to restart
- **Future:** Implement auto-restart on crash

---

## 📖 Documentation

### Project Docs (READ FIRST)
```
docs/
├── 01_DATABASE_SCHEMA.md    # Complete database schema
├── 02_AI_PROMPTS.md         # Gemini/AI prompt templates
├── 03_API_SPECS.md          # External API configs
└── 04_INFRA_SETUP.md        # Infrastructure setup
```

### Project Overview
- **File:** `CLAUDE.md` (project intelligence)
- **PRD:** `PRD.md` (product requirements)

---

## 🎬 Next Steps

### Immediate (This Session)
1. **Fix ElevenLabs transcription** (MP3 conversion)
2. **Test with large video files** (50MB+)
3. **Commit changes**

### Short Term
1. Improve error handling in worker
2. Add processing queue UI
3. Optimize embedding generation (batch processing)

### Long Term
1. Deploy to production
2. Add user management
3. Implement clip export functionality

---

## 💡 Pro Tips

1. **Always check logs:** `node view-logs.mjs`
2. **Monitor status:** `node check-video-status.mjs`
3. **Worker issues?** Restart with `start-worker.bat`
4. **Database changes?** Create new migration in `supabase/migrations/`
5. **AI prompts?** Never modify prompts in `docs/02_AI_PROMPTS.md` - they're constants

---

## 📞 Quick Reference

### Environment
- **Platform:** Windows (win32)
- **Node.js:** Latest LTS
- **Package Manager:** npm
- **Database:** Supabase (cloud)
- **Storage:** AWS S3 + Supabase Storage

### Ports
- **Dev Server:** 3002
- **Database:** Supabase cloud (no local port)

### Key Commands
```bash
npm run dev          # Start dev server
npm run build        # Build for production
node start-worker.bat  # Start background worker
node check-video-status.mjs  # Check processing status
```

---

## 🔐 Credentials

All credentials stored in `infinite-cinema/.env.local` (not committed to git)

Required services:
- ✅ Supabase (database + storage)
- ✅ AWS S3 (master video storage)
- ✅ Google AI (Gemini)
- ✅ ElevenLabs (transcription)
- ✅ OpenAI (embeddings)

---

**Last Updated:** 2025-01-20
**Next Session Goal:** Fix MP3 conversion for ElevenLabs transcription
