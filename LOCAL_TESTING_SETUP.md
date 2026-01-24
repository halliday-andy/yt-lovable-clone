# Local Testing Setup Guide - Complete Environment

## Current Status: ✅ Almost Ready!

Your `.env.local` file is already configured with all API keys. Here's what you need to complete the setup.

---

## Prerequisites Checklist

### ✅ Already Complete
- [x] Environment variables configured (`.env.local` exists)
- [x] Supabase project created
- [x] AWS S3 bucket configured
- [x] All API keys obtained (ElevenLabs, Gemini, OpenAI)
- [x] Node.js installed (you're running Claude Code)

### ❌ Still Needed
- [ ] FFmpeg installed on Windows
- [ ] Redis installed and running (for video processing queue)
- [ ] Supabase database schema deployed
- [ ] Supabase storage buckets created
- [ ] PostgreSQL vector extension enabled

---

## Step 1: Install FFmpeg (Windows)

### Option A: Using Chocolatey (Recommended)

```powershell
# Install Chocolatey if not already installed
Set-ExecutionPolicy Bypass -Scope Process -Force; [System.Net.ServicePointManager]::SecurityProtocol = [System.Net.ServicePointManager]::SecurityProtocol -bor 3072; iex ((New-Object System.Net.WebClient).DownloadString('https://community.chocolatey.org/install.ps1'))

# Install FFmpeg
choco install ffmpeg
```

### Option B: Manual Installation

1. Download FFmpeg from: https://www.gyan.dev/ffmpeg/builds/
   - Choose: `ffmpeg-release-essentials.zip`
2. Extract to `C:\ffmpeg`
3. Add to PATH:
   ```
   System Properties → Environment Variables → System Variables → Path → New
   Add: C:\ffmpeg\bin
   ```
4. **Restart your terminal** and verify:
   ```bash
   ffmpeg -version
   ```

---

## Step 2: Install and Start Redis

### Option A: Using Chocolatey

```powershell
choco install redis-64
```

### Option B: Manual Installation

1. Download Redis for Windows: https://github.com/tporadowski/redis/releases
2. Extract to `C:\redis`
3. Run Redis server:
   ```powershell
   cd C:\redis
   redis-server.exe
   ```

### Start Redis (in separate terminal)

```bash
# Keep this terminal open while testing
redis-server
```

**Verify Redis is running:**
```bash
redis-cli ping
# Should return: PONG
```

---

## Step 3: Setup Supabase Database

### 3.1 Enable Vector Extension

1. Go to Supabase Dashboard: https://supabase.com/dashboard
2. Select your project: `fijyqvfjmegunhagbetf`
3. Navigate to **SQL Editor**
4. Run this command:

```sql
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
```

### 3.2 Deploy Database Schema

1. Still in **SQL Editor**
2. Open file: `C:\Users\brian\OneDrive\Documents\Claude Code\docs\01_DATABASE_SCHEMA.md`
3. Copy **ALL SQL** from that file
4. Paste into SQL Editor
5. Click **Run**

This will create all tables:
- `videos`
- `entities`
- `video_entities`
- `narrative_blocks`
- `atoms`
- `transcripts`
- `saved_clips`
- `upload_batches`
- `processing_checkpoints`
- `audio_events`

---

## Step 4: Create Supabase Storage Buckets

### Via Dashboard

1. Go to **Storage** in Supabase Dashboard
2. Click **New Bucket**
3. Create two buckets:

| Bucket Name | Public Access | File Size Limit |
|-------------|---------------|-----------------|
| `video-proxies` | ✅ Yes | 500 MB |
| `thumbnails` | ✅ Yes | 10 MB |

### Via SQL (Alternative)

```sql
-- Create video-proxies bucket
INSERT INTO storage.buckets (id, name, public)
VALUES ('video-proxies', 'video-proxies', true);

-- Create thumbnails bucket
INSERT INTO storage.buckets (id, name, public)
VALUES ('thumbnails', 'thumbnails', true);

-- Set file size limits
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES
  ('video-proxies', 'video-proxies', true, 524288000),  -- 500 MB
  ('thumbnails', 'thumbnails', true, 10485760);         -- 10 MB
ON CONFLICT (id) DO UPDATE
SET file_size_limit = EXCLUDED.file_size_limit;
```

---

## Step 5: Install Node Dependencies

```bash
cd "C:\Users\brian\OneDrive\Documents\Claude Code\infinite-cinema"
npm install
```

This installs all required packages including:
- Next.js 14
- Supabase client
- AWS SDK
- BullMQ (job queue)
- OpenAI, Google AI, Axios
- And more...

---

## Step 6: Start the Development Server

### Terminal 1: Start Next.js Dev Server

```bash
cd "C:\Users\brian\OneDrive\Documents\Claude Code\infinite-cinema"
npm run dev
```

This starts the web application at: **http://localhost:3000**

### Terminal 2: Start Video Processing Worker

```bash
cd "C:\Users\brian\OneDrive\Documents\Claude Code\infinite-cinema"
npm run worker
```

This starts the background worker that processes video uploads.

---

## Step 7: Verify Everything Works

### 7.1 Check Web App

1. Open browser: http://localhost:3000
2. You should see the login page
3. **Sign up** for a new account (Supabase Auth handles this)

### 7.2 Check Redis Connection

```bash
redis-cli ping
# Should return: PONG
```

### 7.3 Check FFmpeg

```bash
ffmpeg -version
# Should show version info
```

### 7.4 Check Supabase Tables

In Supabase Dashboard → **Database** → **Tables**, verify you see:
- videos
- entities
- atoms
- transcripts
- narrative_blocks
- etc.

---

## Step 8: Test the Complete Workflow

### 8.1 Create Cast List Entities

1. Login to http://localhost:3000
2. Go to **Cast List** (or `/cast-list`)
3. Add entities:
   - Name: "Kara"
   - Type: PERSON
   - Description: "Content creator"

### 8.2 Upload a Test Video

1. Go to **Upload** page
2. **Important**: Use a SHORT test video (1-2 minutes max for first test)
3. Fill in YouTube metadata:
   - Title: "Test Video"
   - Channel ID: "kara-and-nate"
   - Publish Date: 2025-01-22
4. Click **Upload**

### 8.3 Watch Processing Pipeline

**Terminal 2 (Worker)** will show:
```
🚀 Processing video: abc-123
📥 Downloading master from S3...
🎙️  Transcribing with ElevenLabs...
📋 Segmenting into narrative blocks...
🔬 Atomizing blocks...
🛡️  Running safety audit...
🔮 Generating embeddings...
✅ Processing complete!
```

**In Supabase Dashboard** → **videos** table:
- Watch `status` column change:
  - `UPLOADED` → `TRANSCRIBING` → `ANALYZING` → `INDEXING` → `READY`

### 8.4 Test Search

1. Once video status = `READY`, go to **Search** page
2. Try queries:
   - "funny moment"
   - "Kara laughing"
   - "beautiful scenery"
3. You should see **atoms** with similarity scores

### 8.5 Test Ghost Editor

1. Click on a search result
2. Should see video player with ±10s buffer
3. Adjust trim handles
4. Choose aspect ratio (16:9, 9:16, 1:1)
5. Export clip

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────┐
│  USER BROWSER                                       │
│  http://localhost:3000                              │
│  ├─ Login/Signup (Supabase Auth)                   │
│  ├─ Upload Video (Next.js API Route)               │
│  ├─ Search Atoms (Vector Similarity)               │
│  └─ Ghost Editor (Clip Export)                     │
└──────────────────┬──────────────────────────────────┘
                   │
                   ▼
┌─────────────────────────────────────────────────────┐
│  NEXT.JS SERVER (localhost:3000)                    │
│  ├─ API Routes (/api/upload, /api/search)          │
│  ├─ Server Components                               │
│  └─ Supabase Client (RLS enforced)                 │
└──────────────────┬──────────────────────────────────┘
                   │
                   ▼
┌─────────────────────────────────────────────────────┐
│  REDIS QUEUE (localhost:6379)                       │
│  └─ Job Queue (BullMQ)                              │
│     └─ video-processing queue                       │
└──────────────────┬──────────────────────────────────┘
                   │
                   ▼
┌─────────────────────────────────────────────────────┐
│  VIDEO PROCESSING WORKER (npm run worker)           │
│  ├─ Phase 1: Download from S3                       │
│  ├─ Phase 2: Convert to MP3 → ElevenLabs           │
│  ├─ Phase 3: Segmentation (Gemini text-only)       │
│  ├─ Phase 4: Entity Resolution                      │
│  ├─ Phase 5: Atomization (Gemini HIGH thinking)    │
│  ├─ Phase 6: Safety Audit (Gemini Flash)           │
│  └─ Phase 7: Generate Embeddings (OpenAI)          │
└──────────────────┬──────────────────────────────────┘
                   │
                   ▼
┌─────────────────────────────────────────────────────┐
│  EXTERNAL SERVICES                                   │
│  ├─ Supabase (PostgreSQL + Storage + Auth)         │
│  │  └─ Database: videos, atoms, entities           │
│  │  └─ Storage: proxies, thumbnails                │
│  ├─ AWS S3 (Master files - Glacier)                │
│  ├─ ElevenLabs (Transcription)                      │
│  ├─ Google Gemini (Segmentation, Atomization)      │
│  └─ OpenAI (Embeddings)                             │
└─────────────────────────────────────────────────────┘
```

---

## Troubleshooting

### Issue: "FFmpeg not found"

**Solution:**
```bash
# Check PATH
where ffmpeg

# If not found, add to PATH and restart terminal
# Windows: System Properties → Environment Variables → Path → Add C:\ffmpeg\bin
```

### Issue: "Redis connection refused"

**Solution:**
```bash
# Start Redis server in separate terminal
redis-server

# Or on Windows:
cd C:\redis
redis-server.exe
```

### Issue: "Worker not processing videos"

**Check:**
1. Redis is running: `redis-cli ping`
2. Worker terminal shows: `Worker started, listening for jobs...`
3. Check `.env.local` has: `REDIS_URL=redis://localhost:6379`

### Issue: "Supabase connection error"

**Check:**
1. `.env.local` has correct `NEXT_PUBLIC_SUPABASE_URL`
2. Supabase project is active (check dashboard)
3. Database tables exist (check SQL Editor)

### Issue: "Upload fails immediately"

**Check:**
1. AWS credentials in `.env.local` are correct
2. S3 bucket exists: `infinite-cinema-masters`
3. IAM user has PutObject permissions
4. Test S3 access:
   ```bash
   aws s3 ls s3://infinite-cinema-masters/
   ```

### Issue: "Transcription fails"

**Check:**
1. ElevenLabs API key is valid
2. Check usage quota at https://elevenlabs.io/subscription
3. MP3 file is <100MB (should be with our optimization)

### Issue: "Atomization times out"

**Likely cause:** Video block is too large (>100MB)

**Solution:**
1. Use shorter test videos (<5 minutes)
2. Ensure 480p proxy is being used (not master file)
3. Check worker logs for specific error

### Issue: "Search returns no results"

**Check:**
1. Video status = `READY` in database
2. `atoms` table has rows for that video
3. `atoms.embedding` column is NOT NULL
4. Vector extension enabled: `SELECT * FROM pg_extension WHERE extname = 'vector';`

---

## Testing Checklist

Complete this checklist to verify full functionality:

### Setup
- [ ] FFmpeg installed and working
- [ ] Redis installed and running
- [ ] Node dependencies installed (`npm install`)
- [ ] Supabase database schema deployed
- [ ] Supabase storage buckets created
- [ ] Vector extension enabled

### Application Startup
- [ ] Next.js dev server running (`npm run dev`)
- [ ] Video processing worker running (`npm run worker`)
- [ ] Can access http://localhost:3000
- [ ] Can create new account

### Cast List
- [ ] Can create entities (Kara, Nate, etc.)
- [ ] Entities saved to `entities` table
- [ ] Can edit and delete entities

### Video Upload
- [ ] Can select video file
- [ ] Can fill YouTube metadata
- [ ] Upload completes (video appears in library)
- [ ] Master uploaded to S3
- [ ] Job queued in Redis

### Video Processing (Worker)
- [ ] Worker picks up job
- [ ] Phase 1: Downloads master from S3
- [ ] Phase 2: Converts to MP3 and transcribes
- [ ] Phase 3: Creates narrative blocks
- [ ] Phase 4: Resolves entities
- [ ] Phase 5: Extracts atoms
- [ ] Phase 6: Runs safety audit
- [ ] Phase 7: Generates embeddings
- [ ] Video status → `READY`

### Search
- [ ] Can enter search query
- [ ] Results returned with similarity scores
- [ ] Can filter by emotion, entity, safety
- [ ] Results show correct timestamps

### Ghost Editor
- [ ] Can click search result to open editor
- [ ] Video plays with ±10s buffer
- [ ] Can adjust trim handles
- [ ] Can change aspect ratio (16:9, 9:16, 1:1)
- [ ] Can enable captions
- [ ] Can export clip

### Database Verification
- [ ] `videos` table has video record
- [ ] `transcripts` table has transcript
- [ ] `narrative_blocks` table has blocks
- [ ] `atoms` table has atoms with embeddings
- [ ] `entities` table has Cast List entities
- [ ] `video_entities` junction table links entities to video

---

## Performance Expectations

### Test Video (2 minutes, 1080p)

| Phase | Expected Time |
|-------|---------------|
| Upload | 10-30s (depends on connection) |
| Proxy Generation | ~15s |
| MP3 Conversion | ~5s |
| Transcription | ~30-45s |
| Segmentation | ~5-10s |
| Entity Resolution | ~10s |
| Atomization | ~1-2 minutes (2-3 blocks) |
| Safety Audit | ~20-30s |
| Embeddings | ~10-15s |
| **Total** | ~4-6 minutes |

### Expected Atom Density

- **Target**: 1-3 atoms per minute of video
- **2-minute video**: 2-6 atoms
- **10-minute video**: 10-30 atoms

---

## Quick Start Commands

```bash
# Terminal 1: Start Redis
redis-server

# Terminal 2: Start Next.js
cd "C:\Users\brian\OneDrive\Documents\Claude Code\infinite-cinema"
npm run dev

# Terminal 3: Start Worker
cd "C:\Users\brian\OneDrive\Documents\Claude Code\infinite-cinema"
npm run worker

# Terminal 4: Test Redis
redis-cli ping

# Terminal 5: Check FFmpeg
ffmpeg -version
```

---

## Next Steps After Testing

Once local testing works:

1. **Optimize for production**: Deploy worker to Railway/Render
2. **Add monitoring**: Track processing times and failures
3. **Scale Redis**: Use Redis Cloud or Upstash
4. **Add webhooks**: Real-time status updates
5. **Deploy to Vercel**: Production deployment

---

## Support

If you encounter issues:

1. Check terminal logs (Next.js and Worker)
2. Check Supabase logs (Dashboard → Logs)
3. Check Redis: `redis-cli MONITOR` (shows all commands)
4. Review this document's Troubleshooting section

**Common First-Time Issues:**
- FFmpeg not in PATH → Restart terminal after install
- Redis not running → Start `redis-server` in separate terminal
- Database not initialized → Run SQL from `01_DATABASE_SCHEMA.md`
- Wrong Node version → Requires Node 18+

---

**Last Updated**: 2025-01-22
**Version**: 1.0
**Status**: Ready for Local Testing
