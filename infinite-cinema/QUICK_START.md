# Quick Start Guide - Testing Large Video Processing

This guide will help you test the complete system with a large video upload.

---

## Prerequisites

Before you begin, ensure you have:

✅ All environment variables configured in `.env.local`
✅ Supabase Storage policies configured (see IMPLEMENTATION_STATUS.md)
✅ Docker installed (for Redis)

---

## Step 1: Start Redis

**Open Command Prompt (Terminal 1):**

```bash
docker run -p 6379:6379 redis
```

Keep this terminal running. You should see:
```
* Ready to accept connections
```

---

## Step 2: Run Database Migration

**Open Command Prompt (Terminal 2):**

```bash
cd C:\Users\brian\OneDrive\Documents\Claude Code\infinite-cinema
supabase db push
```

This creates the `processing_segments` and `processing_checkpoints` tables.

---

## Step 3: Start Next.js Server

**In the same Terminal 2:**

```bash
npm run dev
```

Keep this terminal running. You should see:
```
- Local:        http://localhost:3000
```

---

## Step 4: Start Background Worker

**Open Command Prompt (Terminal 3):**

```bash
cd C:\Users\brian\OneDrive\Documents\Claude Code\infinite-cinema
npm run worker
```

Keep this terminal running. You should see:
```
🔧 Video Processing Worker Started
   Queue: video-processing
   Concurrency: 2
   Waiting for jobs...
```

---

## Step 5: Upload a Video

**Open your web browser:**

1. Navigate to: `http://localhost:3000`
2. Sign in (or create account if first time)
3. Click "Upload Video" or "New Upload"
4. Fill in the form:
   - **Title:** "Test Large Video"
   - **Description:** "Testing 2-hour video processing"
   - **YouTube URL:** (the original YouTube URL)
   - **Select File:** Choose your 2-hour MP4 file
5. Click "Upload"

---

## Step 6: Monitor Progress

**Watch Terminal 3 (Background Worker):**

You should see:

```
========================================
🚀 Processing video: abc-123-uuid-here
========================================

📊 Video size: 9453.21 MB
📥 Downloading master from S3...
  Download: 10%
  Download: 20%
  ...
  Download: 100%
⏱️  Duration: 7200s (120.0 minutes)
📦 Split into 24 segments (5 min each)

🎬 Processing 24 segments...

Segment 1/24: 0s - 300s
✓ Processed segment 1 (300s)

Segment 2/24: 300s - 600s
✓ Processed segment 2 (300s)

... (continues for 30-60 minutes)

✅ All segments processed!
✅ Video processing complete: abc-123-uuid-here
========================================
```

**Check the database:**

In Supabase Dashboard → Table Editor → `processing_segments`:
- You should see 24 rows (one per segment)
- Status should progress from PENDING → PROCESSING → COMPLETED

In Supabase Dashboard → Table Editor → `videos`:
- Status should change from PROCESSING → READY

---

## Step 7: Verify Results

**Check Supabase Storage:**

1. Go to Supabase Dashboard → Storage → `videos` bucket
2. You should see a folder structure like:
   ```
   {userId}/
     {videoId}/
       proxy-segments/
         segment-0.mp4
         segment-1.mp4
         ...
         segment-23.mp4
   ```

**Each segment should be:**
- 480p resolution
- ~5 minutes duration (except last segment)
- Less than 50MB in size

---

## Troubleshooting

### Problem: "Redis connection refused"

**Solution:**
- Ensure Redis is running in Terminal 1
- Check: `docker ps` should show redis container

### Problem: "Worker not processing jobs"

**Solution:**
- Check worker is running in Terminal 3
- Check Redis: In Command Prompt, run:
  ```bash
  docker exec -it <container-id> redis-cli
  LLEN bull:video-processing:wait
  ```
- Should return number of pending jobs

### Problem: "Segment processing fails"

**Solution:**
- Check FFmpeg installed: `ffmpeg -version`
- Check disk space for temp files
- Check S3 download permissions
- View errors in worker logs (Terminal 3)

### Problem: "Out of memory errors"

**Solution:**
- Reduce worker concurrency (edit `src/workers/video-processing-worker.ts`, change `CONCURRENCY` from 2 to 1)
- Check for temp file cleanup issues
- Monitor: In Command Prompt, run:
  ```bash
  tasklist | findstr node
  ```

---

## Expected Timeline for 2-Hour Video

| Step | Time | Status |
|------|------|--------|
| Upload to S3 | 5-10 min | Progress bar in browser |
| Download from S3 | 10-15 min | Worker logs show % |
| Process 24 segments | 30-45 min | Worker logs show segment X/24 |
| **Total** | **45-70 min** | Video status → READY |

---

## Testing Checklist

- [ ] Redis running in Terminal 1
- [ ] Next.js server running in Terminal 2 (http://localhost:3000)
- [ ] Background worker running in Terminal 3
- [ ] Database migration applied (`processing_segments` table exists)
- [ ] Video uploaded successfully
- [ ] Worker logs show processing progress
- [ ] Segments appear in Supabase Storage
- [ ] Video status changes to READY
- [ ] All 24 segments created

---

## Next Steps After Successful Test

Once you've verified the large video processing works:

1. **Update transcription** to process segments instead of full video
2. **Update atomization** to work with segmented transcripts
3. **Test search functionality** with atoms from large video
4. **Test Ghost Editor** with clips from large video
5. **Deploy to production** with cloud Redis

---

## Quick Commands Reference

**Start all services:**
```bash
# Terminal 1
docker run -p 6379:6379 redis

# Terminal 2
cd C:\Users\brian\OneDrive\Documents\Claude Code\infinite-cinema
npm run dev

# Terminal 3
cd C:\Users\brian\OneDrive\Documents\Claude Code\infinite-cinema
npm run worker
```

**Stop all services:**
- Terminal 1: Press `Ctrl+C` to stop Redis
- Terminal 2: Press `Ctrl+C` to stop Next.js
- Terminal 3: Press `Ctrl+C` to stop worker

**View job status:**
```bash
# In Command Prompt
docker exec -it <container-id> redis-cli

# In Redis CLI
LLEN bull:video-processing:wait    # Pending jobs
LLEN bull:video-processing:active  # Active jobs
LLEN bull:video-processing:failed  # Failed jobs
```

---

**Last Updated:** 2025-01-19
**Ready for Testing:** YES
