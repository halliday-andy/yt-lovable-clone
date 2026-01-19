# Infrastructure Setup Guide - Infinite Cinema

> **IMPORTANT**: Complete these steps BEFORE running Claude Code to build the application.
> Claude Code cannot log into these services for you.

---

## Pre-requisites Checklist

- [ ] Node.js 18+ installed
- [ ] npm or pnpm installed
- [ ] Git installed
- [ ] FFmpeg installed locally (for development)
- [ ] AWS account created
- [ ] Supabase account created
- [ ] ElevenLabs account created
- [ ] Google Cloud account created (for Gemini API)
- [ ] OpenAI account created (for embeddings)

---

## Step 1: Supabase Setup

### 1.1 Create Project

1. Go to [supabase.com](https://supabase.com)
2. Create a new project
3. Choose a region close to your users
4. Save your project password securely

### 1.2 Get API Keys

Navigate to **Settings > API** and copy:

```
Project URL: https://xxxxx.supabase.co
anon (public) key: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
service_role key: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

### 1.3 Enable Extensions

Go to **Database > Extensions** and enable:
- `vector` - For similarity search
- `pg_trgm` - For text search

Or run in SQL Editor:
```sql
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
```

### 1.4 Run Database Migration

Go to **SQL Editor** and run the entire contents of `docs/01_DATABASE_SCHEMA.md`.

### 1.5 Create Storage Buckets

Go to **Storage** and create:

| Bucket Name | Public | Description |
|-------------|--------|-------------|
| `video-proxies` | Yes | 480p proxy videos |
| `thumbnails` | Yes | Video thumbnails |

---

## Step 2: AWS S3 Setup (Cold Storage)

### 2.1 Create S3 Bucket

1. Go to AWS Console > S3
2. Create bucket: `infinite-cinema-masters`
3. Region: Choose closest to Supabase region
4. Block public access: **Yes** (keep all checked)
5. Versioning: Optional

### 2.2 Configure Lifecycle Rule

1. Go to bucket > Management > Lifecycle rules
2. Create rule:
   - Name: `MoveToGlacierInstant`
   - Scope: Apply to all objects
   - Transition: After 1 day → Glacier Instant Retrieval

Or use this JSON in lifecycle configuration:
```json
{
  "Rules": [
    {
      "ID": "MoveToGlacierInstant",
      "Status": "Enabled",
      "Filter": {},
      "Transitions": [
        {
          "Days": 1,
          "StorageClass": "GLACIER_INSTANT_RETRIEVAL"
        }
      ]
    }
  ]
}
```

### 2.3 Create IAM User

1. Go to IAM > Users > Create user
2. Name: `infinite-cinema-s3-user`
3. Attach policy: Create custom policy:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "s3:PutObject",
        "s3:GetObject",
        "s3:DeleteObject",
        "s3:ListBucket"
      ],
      "Resource": [
        "arn:aws:s3:::infinite-cinema-masters",
        "arn:aws:s3:::infinite-cinema-masters/*"
      ]
    }
  ]
}
```

4. Create access key and save:
   - Access Key ID: `AKIA...`
   - Secret Access Key: `...`

---

## Step 3: API Keys Setup

### 3.1 ElevenLabs API Key

1. Go to [elevenlabs.io](https://elevenlabs.io)
2. Sign up / Log in
3. Go to Profile > API Keys
4. Create and copy API key: `sk_...`

### 3.2 Google AI (Gemini) API Key

1. Go to [aistudio.google.com](https://aistudio.google.com)
2. Sign in with Google account
3. Click "Get API Key"
4. Create key in new project
5. Copy: `AIza...`

### 3.3 OpenAI API Key (for Embeddings)

1. Go to [platform.openai.com](https://platform.openai.com)
2. Sign up / Log in
3. Go to API Keys
4. Create new secret key
5. Copy: `sk-...`

---

## Step 4: Environment Variables

Create `.env.local` file in project root:

```bash
# ===================
# SUPABASE
# ===================
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...

# ===================
# AWS S3 (Cold Storage)
# ===================
AWS_ACCESS_KEY_ID=AKIA...
AWS_SECRET_ACCESS_KEY=...
AWS_REGION=us-east-1
AWS_S3_BUCKET=infinite-cinema-masters

# ===================
# AI SERVICES
# ===================
GOOGLE_AI_API_KEY=AIza...
ELEVENLABS_API_KEY=sk_...
OPENAI_API_KEY=sk-...

# ===================
# APPLICATION
# ===================
NEXT_PUBLIC_APP_URL=http://localhost:3000
NODE_ENV=development
```

---

## Step 5: Local Development Setup

### 5.1 Install FFmpeg

**macOS:**
```bash
brew install ffmpeg
```

**Ubuntu/Debian:**
```bash
sudo apt update
sudo apt install ffmpeg
```

**Windows:**
1. Download from [ffmpeg.org](https://ffmpeg.org/download.html)
2. Extract to `C:\ffmpeg`
3. Add `C:\ffmpeg\bin` to PATH

Verify installation:
```bash
ffmpeg -version
```

### 5.2 Clone and Install

```bash
git clone <repo-url>
cd infinite-cinema
npm install
```

### 5.3 Initialize Database

```bash
# If using Supabase CLI
supabase db push

# Or manually run SQL in Supabase Dashboard
```

### 5.4 Start Development Server

```bash
npm run dev
```

---

## Step 6: Production Deployment (Vercel)

### 6.1 Connect Repository

1. Go to [vercel.com](https://vercel.com)
2. Import your Git repository
3. Configure project:
   - Framework: Next.js
   - Root Directory: ./

### 6.2 Add Environment Variables

In Vercel dashboard, add all variables from `.env.local`:
- Mark `NEXT_PUBLIC_*` variables as exposed to browser
- Keep others as server-only

### 6.3 Configure Build

```json
// vercel.json (optional)
{
  "buildCommand": "npm run build",
  "installCommand": "npm install",
  "framework": "nextjs"
}
```

### 6.4 Deploy

Push to main branch to trigger deployment.

---

## Step 7: FFmpeg in Production

### Option A: Vercel Serverless Functions (Limited)

FFmpeg doesn't work well in Vercel serverless functions due to size limits.

### Option B: Separate Processing Service (Recommended)

Use a separate service for video processing:

1. **AWS Lambda with FFmpeg Layer**
   - Use `ffmpeg-lambda-layer`
   - Trigger from Supabase webhooks

2. **Railway/Render Worker**
   - Deploy a Node.js worker service
   - Poll for processing jobs

3. **Modal.com**
   - Serverless GPU compute
   - Great for video processing

### Example: Railway Worker

```typescript
// worker/index.ts
import { createClient } from '@supabase/supabase-js';
import { generateProxy, generateThumbnail } from './ffmpeg';

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

async function processQueue() {
  // Get pending videos
  const { data: videos } = await supabase
    .from('videos')
    .select('*')
    .eq('status', 'UPLOADED')
    .limit(1);

  if (!videos?.length) return;

  const video = videos[0];

  try {
    // Update status
    await supabase
      .from('videos')
      .update({ status: 'PROXY_GENERATING' })
      .eq('id', video.id);

    // Download from S3, process, upload to Supabase
    // ... processing logic ...

    await supabase
      .from('videos')
      .update({ status: 'PROXY_READY' })
      .eq('id', video.id);
  } catch (error) {
    await supabase
      .from('videos')
      .update({
        status: 'ERROR',
        status_message: error.message
      })
      .eq('id', video.id);
  }
}

// Poll every 10 seconds
setInterval(processQueue, 10000);
```

---

## Verification Checklist

After setup, verify each component:

- [ ] Can access Supabase dashboard
- [ ] Database tables created (check SQL Editor)
- [ ] Storage buckets created
- [ ] Can upload to S3 bucket (test with AWS CLI)
- [ ] ElevenLabs API key works (test transcription)
- [ ] Gemini API key works (test generation)
- [ ] OpenAI API key works (test embedding)
- [ ] FFmpeg installed and working
- [ ] `.env.local` created with all variables
- [ ] `npm run dev` starts without errors

---

## Troubleshooting

### Supabase Connection Issues
```bash
# Test connection
curl -X GET "https://xxxxx.supabase.co/rest/v1/" \
  -H "apikey: YOUR_ANON_KEY" \
  -H "Authorization: Bearer YOUR_ANON_KEY"
```

### S3 Permission Issues
```bash
# Test S3 access
aws s3 ls s3://infinite-cinema-masters/
```

### FFmpeg Not Found
```bash
# Check FFmpeg is in PATH
which ffmpeg  # macOS/Linux
where ffmpeg  # Windows
```

### Vector Extension Not Enabled
```sql
-- Check in Supabase SQL Editor
SELECT * FROM pg_extension WHERE extname = 'vector';
```
