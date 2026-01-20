# Large Video Processing Architecture

**Date:** 2025-01-19
**Purpose:** Production-ready architecture for processing 2+ hour videos without timeout or memory issues

---

## Overview

This architecture enables Infinite Cinema to process videos of any length (2+ hours, 5-10GB files) without:
- Memory overflow (never loads entire file to RAM)
- HTTP timeouts (processing happens in background)
- Single points of failure (resume capability on errors)
- Progress blindness (real-time segment tracking)

---

## Architecture Flow

```
┌─────────────┐
│ User Upload │ → S3 Glacier (master file)
└─────────────┘
       │
       ↓
┌─────────────┐
│ Create Job  │ → BullMQ Queue → Redis
└─────────────┘
       │
       ↓ (immediate response to user)
┌──────────────────────────────────────┐
│ Background Worker                    │
│ ┌──────────────────────────────────┐ │
│ │ 1. Stream Download from S3       │ │
│ │    (chunk-by-chunk, not all RAM) │ │
│ ├──────────────────────────────────┤ │
│ │ 2. Get Video Metadata            │ │
│ │    (duration, resolution)        │ │
│ ├──────────────────────────────────┤ │
│ │ 3. Calculate 5-Min Segments      │ │
│ │    (e.g., 120min → 24 segments)  │ │
│ ├──────────────────────────────────┤ │
│ │ 4. Process Each Segment          │ │
│ │    FFmpeg: Extract 5min chunk    │ │
│ │    FFmpeg: Convert to 480p       │ │
│ │    Upload to Supabase            │ │
│ │    (repeat for all segments)     │ │
│ ├──────────────────────────────────┤ │
│ │ 5. Transcription (uses segments) │ │
│ ├──────────────────────────────────┤ │
│ │ 6. AI Analysis (uses segments)   │ │
│ ├──────────────────────────────────┤ │
│ │ 7. Mark READY                    │ │
│ └──────────────────────────────────┘ │
└──────────────────────────────────────┘
```

---

## Key Components

### 1. Job Queue (BullMQ + Redis)

**Purpose:** Move processing out of HTTP request cycle

**Files:**
- `src/lib/queue/redis.ts` - Redis connection
- `src/lib/queue/video-processing-queue.ts` - Queue configuration

**Benefits:**
- No HTTP timeout (processing can run for hours)
- Automatic retries on failure (3 attempts with exponential backoff)
- Job persistence (survives server restarts)
- Rate limiting (prevents overwhelming system)

**Usage:**
```typescript
await enqueueVideoProcessing({
  videoId: 'uuid',
  userId: 'uuid',
  s3MasterKey: 'path/to/master.mp4'
});
// Returns immediately, processing happens in background
```

---

### 2. Streaming S3 Download

**Purpose:** Download large files without loading entire file to memory

**File:** `src/lib/storage/s3-stream.ts`

**How it works:**
```typescript
await streamDownloadFromS3(
  s3Key,
  localPath,
  (downloaded, total) => {
    console.log(`Progress: ${(downloaded/total*100).toFixed(1)}%`);
  }
);
```

**Benefits:**
- Memory-efficient (streams chunks, not whole file)
- Progress tracking
- Handles 10GB+ files without issues

**Technical:**
- Uses S3 `getObject` with streaming
- Pipes directly to file write stream
- Never loads full file to Node.js memory

---

### 3. Segmented FFmpeg Processing

**Purpose:** Process video in 5-minute chunks instead of all-at-once

**File:** `src/lib/processing/segment-processor.ts`

**How it works:**
```
2-hour video → 24 segments (5 min each)
Each segment processed independently:
  1. FFmpeg extracts 5-min chunk from master
  2. FFmpeg converts to 480p proxy
  3. Upload segment to Supabase
  4. Mark segment COMPLETED in database
  5. Update progress (segment 1/24, 2/24, etc.)
```

**Benefits:**
- Parallelizable (could process segments concurrently)
- Resume capability (failed segment doesn't lose all work)
- Progress granularity (users see "Processing segment 12/48")
- Memory efficient (processes 5min at a time, not 2 hours)

**FFmpeg Command:**
```bash
ffmpeg -ss {startTime} -t 300 -i master.mp4 \
  -vf "scale=-2:480" \
  -c:v libx264 -crf 23 -preset fast \
  -c:a aac -b:a 128k \
  segment-{n}.mp4
```

---

### 4. Database Tracking

**Purpose:** Track progress and enable resume

**Tables:**
1. **`processing_segments`** - Tracks each 5-min segment
   - `video_id`, `segment_number`, `status` (PENDING/PROCESSING/COMPLETED/FAILED)
   - `start_time`, `end_time`, `duration`
   - `proxy_path` (Supabase Storage path)
   - `retry_count`, `error_message`

2. **`processing_checkpoints`** - Overall video progress
   - `current_step` (PROXY/TRANSCRIPTION/etc.)
   - `total_segments`, `completed_segments`
   - `progress_percentage` (0-100)
   - `last_segment_processed`, `last_error`

**Benefits:**
- Real-time progress queries
- Resume from last successful segment
- Error tracking and retry logic

---

### 5. Background Worker

**Purpose:** Process jobs from queue outside HTTP request cycle

**File:** `src/workers/video-processing-worker.ts`

**How to run:**
```bash
npm run worker
# or with auto-restart on code changes:
npm run worker:watch
```

**Configuration:**
- **Concurrency:** 2 (processes 2 videos simultaneously)
- **Rate limit:** Max 10 jobs per minute
- **Retries:** 3 attempts with exponential backoff (5s, 10s, 20s)

**Process Flow:**
1. Worker pulls job from Redis queue
2. Downloads master from S3 (streaming)
3. Calculates segments based on duration
4. Processes each segment (FFmpeg → Supabase)
5. Updates database progress after each segment
6. Marks video READY when complete

**Error Handling:**
- Failed segments: Retry up to 3 times
- Unrecoverable errors: Mark segment FAILED, continue with others
- Job failures: Retry entire job (with backoff)

---

## Storage Architecture

### Before (Broken for large files):
```
Upload → Supabase Storage (50MB limit) ❌
```

### After (Production-ready):
```
Upload → S3 Glacier (unlimited size) ✓
  ↓
Processing → Download stream (memory-efficient) ✓
  ↓
Segments → Supabase Storage (480p chunks, <50MB each) ✓
```

**Storage breakdown:**
- **S3 Glacier:** Master files (1080p/720p, cold storage, rarely accessed)
- **Supabase Storage:** Proxy segments (480p, hot storage, frequently accessed)

**Cost estimate (2-hour video):**
- Master (10GB @ S3 Glacier): ~$0.04/month
- Proxy segments (1GB @ Supabase): Free tier
- Processing bandwidth: One-time cost

---

## Running in Production

### Prerequisites

1. **Redis Server**
   - Local dev: `docker run -p 6379:6379 redis`
   - Production: Redis Cloud, AWS ElastiCache, or Upstash

2. **Environment Variables**
   ```bash
   REDIS_URL=redis://localhost:6379  # Or production Redis URL
   ```

3. **Database Migration**
   ```bash
   # Run migration to create processing_segments and processing_checkpoints tables
   supabase db push
   ```

### Starting the System

1. **Start Next.js server** (handles uploads)
   ```bash
   npm run dev
   ```

2. **Start background worker** (processes videos)
   ```bash
   npm run worker
   ```

3. **Monitor queue** (optional)
   - BullMQ Dashboard: https://github.com/taskforcesh/bullmq-board
   - Or use Redis CLI: `redis-cli MONITOR`

---

## Monitoring & Debugging

### Check job status:
```typescript
import { getJobStatus } from '@/lib/queue/video-processing-queue';

const status = await getJobStatus(videoId);
console.log(status);
// { state: 'active', progress: 45, failedReason: undefined }
```

### Check segment progress:
```typescript
import { getSegmentProgress } from '@/lib/processing/segment-processor';

const progress = await getSegmentProgress(videoId);
console.log(progress);
// { totalSegments: 24, completedSegments: 12, progressPercentage: 50 }
```

### View worker logs:
```bash
npm run worker
# Shows real-time progress:
# 🚀 Processing video: abc-123
# 📊 Video size: 9453.21 MB
# ⏱️  Duration: 7200s (120.0 minutes)
# 📦 Split into 24 segments (5 min each)
# Segment 1/24: 0s - 300s
# ✓ Processed segment 1 (300s)
# ...
```

---

## Future Enhancements

1. **WebSocket/SSE Progress Updates** (deferred)
   - Real-time progress to UI without polling
   - Implementation: Next.js Server-Sent Events

2. **Parallel Segment Processing** (optimization)
   - Process multiple segments concurrently
   - Faster processing for long videos

3. **Segment Caching** (optimization)
   - Cache frequently accessed segments
   - Reduce S3 download costs

4. **Smart Segmentation** (enhancement)
   - Segment on scene changes, not fixed 5min
   - Better UX for clip extraction

---

## Testing with Large Videos

### Test scenario: 2-hour video (10GB)

1. **Upload:**
   ```bash
   # Upload completes in ~5 minutes (depending on connection)
   # Returns immediately with videoId
   ```

2. **Processing:**
   ```
   ========================================
   🚀 Processing video: abc-123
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

   ... (continues for ~30-60 minutes total)

   ✅ All segments processed!
   ✅ Video processing complete: abc-123
   ```

3. **Result:**
   - Master stays in S3 Glacier (cold storage)
   - 24 proxy segments in Supabase (hot storage)
   - Video marked READY in database
   - Total time: 30-60 minutes (depending on server)

**Key metrics:**
- No memory overflow (even with 10GB file)
- No HTTP timeout (worker can run for hours)
- Resumable (if process crashes at segment 12, restarts from segment 13)
- Traceable (segment-by-segment progress in database)

---

## Troubleshooting

### Worker not processing jobs
1. Check Redis connection: `redis-cli ping`
2. Check worker is running: `npm run worker`
3. Check queue: `redis-cli LLEN bull:video-processing:wait`

### Segment processing fails
1. Check FFmpeg installed: `ffmpeg -version`
2. Check disk space for temp files
3. Check S3 download permissions
4. View segment errors: `SELECT * FROM processing_segments WHERE status='FAILED'`

### Out of memory errors
- Reduce worker concurrency (currently 2)
- Check for temp file cleanup issues
- Monitor: `ps aux | grep node`

---

## Conclusion

This architecture enables production-ready processing of videos of any length:
- ✅ No memory overflow (streaming downloads, segmented processing)
- ✅ No HTTP timeouts (background worker with job queue)
- ✅ Fault-tolerant (segment-level retry, checkpoint resume)
- ✅ Scalable (can add more workers, process segments in parallel)
- ✅ Observable (real-time progress tracking in database)

The system is ready for 2+ hour YouTube videos without modification.
