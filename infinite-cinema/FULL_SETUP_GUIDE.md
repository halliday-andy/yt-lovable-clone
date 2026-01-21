# Complete Setup Guide - Full Functionality

This guide will get **everything** working so you can test the complete video upload → processing → clip export flow.

---

## Current Status

✅ **Already Working**:
- Next.js dev server running on http://localhost:3002
- All API keys configured (Supabase, AWS, Gemini, ElevenLabs, OpenAI)
- Landing page with waitlist
- Admin gate at `/gate` (password: `changeme`)

❌ **Not Working Yet**:
- Redis (required for background job queue)
- Video processing worker
- Database tables (need to be created in Supabase)

---

## Step 1: Install Redis (Required for Video Processing)

Redis is needed to queue and process video uploads in the background.

### Option A: Install Redis via MSI (Recommended for Windows)

1. **Download Redis for Windows**:
   - Go to: https://github.com/tporadowski/redis/releases
   - Download `Redis-x64-5.0.14.1.msi` (latest stable)

2. **Install**:
   - Run the MSI installer
   - Use default settings
   - Check "Add Redis to PATH"
   - Install as Windows Service (recommended)

3. **Verify Installation**:
   ```bash
   redis-server --version
   ```

4. **Start Redis**:
   ```bash
   # If installed as service (recommended):
   net start Redis

   # Or run manually:
   redis-server
   ```

### Option B: Use WSL2 (If you have WSL installed)

```bash
# In WSL terminal
sudo apt update
sudo apt install redis-server
sudo service redis-server start
```

### Option C: Use Docker Desktop (If you prefer Docker)

1. Install Docker Desktop from https://www.docker.com/products/docker-desktop/
2. Run Redis:
   ```bash
   docker run -d -p 6379:6379 --name redis redis:latest
   ```

---

## Step 2: Create Database Tables in Supabase

All the core tables need to be created in your Supabase database.

### Required Tables:

1. **Go to Supabase SQL Editor**:
   https://supabase.com/dashboard/project/fijyqvfjmegunhagbetf/sql/new

2. **Run These Migrations in Order**:

#### Migration 1: Extensions
```sql
-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "vector";
```

#### Migration 2: Core Tables
Run the SQL from: `supabase/migrations/00002_core_tables.sql`

Key tables created:
- `entities` - People, places, concepts
- `videos` - Source video files
- `video_entities` - Which entities appear in which videos
- `narrative_blocks` - Scene segmentation
- `atoms` - Searchable moments with embeddings
- `transcripts` - Full transcripts
- `upload_batches` - Bulk upload tracking

#### Migration 3: RLS Policies
Run the SQL from: `supabase/migrations/00003_rls_policies.sql`

Sets up Row Level Security so users only see their own data.

#### Migration 4: Storage Buckets

In Supabase Dashboard → Storage:
- Create bucket `video-proxies` (Private)
- Create bucket `thumbnails` (Public)

#### Migration 5: Waitlist Table
```sql
CREATE TABLE IF NOT EXISTS public.waitlist (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT waitlist_email_valid CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$')
);

CREATE INDEX idx_waitlist_email ON public.waitlist(email);
CREATE INDEX idx_waitlist_created_at ON public.waitlist(created_at DESC);

ALTER TABLE public.waitlist ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can join waitlist"
  ON public.waitlist FOR INSERT TO anon, authenticated WITH CHECK (true);

CREATE POLICY "Admins can read waitlist"
  ON public.waitlist FOR SELECT TO authenticated USING (true);

GRANT INSERT ON public.waitlist TO anon;
GRANT SELECT ON public.waitlist TO authenticated;
GRANT ALL ON public.waitlist TO service_role;
```

---

## Step 3: Start the Video Processing Worker

The worker processes video uploads in the background.

### Terminal 1: Keep Next.js Dev Server Running
```bash
cd infinite-cinema
npm run dev
# Currently running on http://localhost:3002
```

### Terminal 2: Start Redis
```bash
# If installed as Windows service:
net start Redis

# Or run manually:
redis-server
```

### Terminal 3: Start Video Processing Worker
```bash
cd infinite-cinema
npm run worker
```

You should see:
```
🔄 Video Processing Worker Started
📊 Checking for jobs...
⏳ Waiting for video processing jobs...
```

---

## Step 4: Test the Complete Flow

### 1. Login to Admin Dashboard

1. Go to: http://localhost:3002/gate
2. Enter password: `changeme`
3. Should redirect to http://localhost:3002/dashboard

### 2. Create a Supabase User Account

If you haven't created a user account yet:

1. Go to http://localhost:3002/auth/signup
2. Create account with email/password
3. Check your email for confirmation link
4. Confirm your account

Or create directly in Supabase Dashboard:
- Go to Authentication → Users
- Click "Add User"
- Enter email and password
- Confirm the user

### 3. Upload a Test Video

1. Go to http://localhost:3002/upload
2. Click "Upload Videos"
3. Select a short MP4 video (start with <1 minute for testing)
4. Add YouTube metadata (optional):
   - YouTube URL
   - Channel ID
   - Publish Date
5. Click "Start Upload"

### 4. Watch Processing Happen

**In the Worker Terminal**, you should see:
```
🎬 Processing video: test-video.mp4
📦 Uploading master to S3...
🎥 Generating 480p proxy...
🎤 Transcribing with ElevenLabs...
🧠 Analyzing with Gemini...
⚡ Extracting atoms...
🔍 Generating embeddings...
✅ Video processed successfully!
```

**In the Dashboard**, you should see:
- Progress bar updating
- Status changing: UPLOADED → PROCESSING → READY
- Estimated time remaining

### 5. Search for Moments

1. Go to http://localhost:3002/search
2. Try natural language queries:
   - "someone laughing"
   - "tense moment"
   - "outdoor scene"
3. Results should show matching atoms with:
   - Thumbnail
   - Timestamp
   - Similarity score
   - Action/context

### 6. Create and Export Clips

1. Click on a search result
2. Opens "Ghost Editor"
3. Use trim handles to adjust clip boundaries (±10 seconds buffer)
4. Add to clip collection
5. Go to http://localhost:3002/clips
6. Select clips to export
7. Choose:
   - Aspect ratio (16:9, 9:16, 1:1)
   - Burn captions (Yes/No)
8. Click "Export Clips"
9. Download processed clips

---

## Step 5: Verify Everything Works

### Checklist

- [ ] Redis server running
- [ ] Video processing worker running
- [ ] Next.js dev server running
- [ ] Can login with admin password
- [ ] Can create/login with Supabase account
- [ ] Can upload a video
- [ ] Video processes successfully
- [ ] Can search for moments
- [ ] Can create clips
- [ ] Can export clips with captions

---

## Troubleshooting

### Redis Connection Error
```
Error: connect ECONNREFUSED 127.0.0.1:6379
```

**Fix**: Redis is not running. Start it:
```bash
net start Redis
# or
redis-server
```

### Worker Not Processing Videos
```
No jobs found, waiting...
```

**Check**:
1. Redis is running: `redis-cli ping` (should return "PONG")
2. Worker is connected: Look for "Connected to Redis" in worker logs
3. Video was uploaded: Check Supabase → Videos table

### Video Upload Fails
```
Failed to upload to S3
```

**Check**:
1. AWS credentials in `.env.local` are correct
2. S3 bucket exists: `infinite-cinema-masters`
3. AWS permissions allow PutObject

### Transcription Fails
```
ElevenLabs API error
```

**Check**:
1. ElevenLabs API key is valid
2. You have credits remaining
3. Video has audio track

### Atom Extraction Fails
```
Gemini API error
```

**Check**:
1. Google AI API key is valid
2. Gemini 3 Pro Preview is available in your region
3. Video proxy generated successfully

---

## Architecture Overview

```
┌─────────────┐
│   Browser   │
└──────┬──────┘
       │
       ▼
┌─────────────┐
│  Next.js    │  Port 3002
│  Frontend   │  (User uploads video)
└──────┬──────┘
       │
       ▼
┌─────────────┐
│    API      │  Adds job to queue
│  /api/...   │  Returns immediately
└──────┬──────┘
       │
       ▼
┌─────────────┐
│   Redis     │  Port 6379
│ Job Queue   │  (Stores pending jobs)
└──────┬──────┘
       │
       ▼
┌─────────────┐
│   Worker    │  npm run worker
│  Process    │  (Processes jobs in background)
└──────┬──────┘
       │
       ├──▶ AWS S3 (Store master)
       ├──▶ FFmpeg (Generate proxy)
       ├──▶ ElevenLabs (Transcribe)
       ├──▶ Gemini (Analyze video)
       ├──▶ OpenAI (Generate embeddings)
       └──▶ Supabase (Store results)
```

---

## Quick Start Commands

```bash
# Terminal 1: Next.js
cd infinite-cinema
npm run dev

# Terminal 2: Redis (Windows)
net start Redis

# Terminal 3: Worker
cd infinite-cinema
npm run worker
```

---

## Environment Variables Checklist

```bash
# ✅ Already configured:
NEXT_PUBLIC_SUPABASE_URL=https://fijyqvfjmegunhagbetf.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
AWS_ACCESS_KEY_ID=AKIA53LY2BLWYQH3HR5E
AWS_SECRET_ACCESS_KEY=...
AWS_REGION=us-east-1
AWS_S3_BUCKET=infinite-cinema-masters
GOOGLE_AI_API_KEY=AIzaSyBdh9UyrNEnm6l7PoGao17l9L2uLOt0LiU
ELEVENLABS_API_KEY=sk_171c1bb5596aafb371503d40e74faa40d04ac9a45c79cccb
OPENAI_API_KEY=sk-proj-...
NEXT_PUBLIC_APP_URL=http://localhost:3000
NODE_ENV=development

# ✅ Just added:
ADMIN_PASSWORD=changeme
REDIS_URL=redis://localhost:6379
```

---

## Next Steps After Setup

Once everything is running:

1. **Test with a short video** (30 seconds - 1 minute)
2. **Verify each stage completes** (upload → transcode → transcribe → analyze → embed)
3. **Test search functionality** with various queries
4. **Create and export test clips**
5. **Try bulk upload** (multiple videos at once)
6. **Test entity management** (add people/places)

---

**Need Help?**

If you run into issues:
1. Check worker logs for errors
2. Check browser console for frontend errors
3. Check Supabase logs for database errors
4. Verify Redis is running: `redis-cli ping`

