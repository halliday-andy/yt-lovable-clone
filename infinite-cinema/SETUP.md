# Infinite Cinema - Complete Setup Guide

This guide walks you through setting up all required services and API integrations for a fully functional Infinite Cinema demo.

## 🎯 What's Actually Implemented

**✅ Fully Functional:**
- Supabase (Database, Auth, Storage)
- Complete database schema with RLS policies
- User authentication and authorization
- File upload and storage
- Cast List (Entity) management
- Saved clips and folders
- Search UI and results display
- Ghost Editor for clip trimming
- Processing queue UI
- Time estimates

**⚙️ Backend Processing Implemented (Needs API Keys):**
- AWS S3 integration for master file storage
- ElevenLabs Scribe v2 for transcription
- Google Gemini 3 Pro for AI analysis (segmentation, atomization, safety)
- OpenAI embeddings for semantic search
- FFmpeg for proxy generation
- Complete processing pipeline orchestrator

**📝 What You Need to Make It Work:**
1. Supabase Project ✅ (already configured)
2. AWS S3 Bucket (for master video storage)
3. ElevenLabs API Key (for transcription)
4. Google AI API Key (for Gemini)
5. OpenAI API Key (for embeddings)

---

## 1. Supabase Setup ✅

**Status:** Already configured

You've already set up Supabase with:
- Database schema (all tables created via migrations)
- Row Level Security policies
- Storage bucket for proxies
- Auth configured

**Your current .env values:**
```bash
NEXT_PUBLIC_SUPABASE_URL=https://bhcapwstfpcnyhahbzxk.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

---

## 2. AWS S3 Setup (Master Storage)

**Purpose:** Store high-quality master video files in S3 Glacier Instant Retrieval for cost-effective cold storage.

**Implementation Status:** ✅ Fully coded in `src/lib/storage/s3-client.ts`

### Steps:

1. **Create AWS Account** (if you don't have one)
   - Go to https://aws.amazon.com/
   - Sign up for an account

2. **Create an S3 Bucket**
   ```bash
   Bucket name: infinite-cinema-masters
   Region: us-east-1 (or your preferred region)
   Block all public access: ✅ (keep private)
   Enable versioning: Optional
   Default encryption: Enable (SSE-S3)
   ```

3. **Create IAM User for API Access**
   - Go to IAM Console → Users → Create User
   - User name: `infinite-cinema-s3`
   - Access type: Programmatic access
   - Attach policy: `AmazonS3FullAccess` (or create custom policy below)

4. **Custom S3 Policy (More Secure)**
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
           "s3:ListBucket",
           "s3:HeadObject"
         ],
         "Resource": [
           "arn:aws:s3:::infinite-cinema-masters",
           "arn:aws:s3:::infinite-cinema-masters/*"
         ]
       }
     ]
   }
   ```

5. **Save Access Keys**
   - Copy `Access Key ID` and `Secret Access Key`
   - Add to `.env`:
   ```bash
   AWS_ACCESS_KEY_ID=AKIA...
   AWS_SECRET_ACCESS_KEY=wJalrXUtn...
   AWS_REGION=us-east-1
   AWS_S3_BUCKET=infinite-cinema-masters
   ```

**Cost Estimate:** ~$0.004/GB/month (Glacier Instant Retrieval)

---

## 3. ElevenLabs API Setup (Transcription)

**Purpose:** Transcribe video audio with speaker diarization using ElevenLabs Scribe v2.

**Implementation Status:** ✅ Fully coded in `src/lib/ai/elevenlabs.ts` and `src/lib/processing/transcription.ts`

### Steps:

1. **Create ElevenLabs Account**
   - Go to https://elevenlabs.io/
   - Sign up for account
   - Go to Profile → API Keys

2. **Get API Key**
   - Click "Create New API Key"
   - Copy the key (starts with `sk_...`)

3. **Add to .env**
   ```bash
   ELEVENLABS_API_KEY=sk_...
   ```

4. **Pricing**
   - Free tier: 10,000 characters/month
   - Starter ($5/month): 30,000 characters
   - Creator ($22/month): 100,000 characters
   - Pro ($99/month): 500,000 characters

**Features Used:**
- Scribe v2 model
- Speaker diarization (multiple speakers)
- Audio event tagging (music, applause, laughter)
- Cast List injection via `keyterms` parameter

---

## 4. Google AI API Setup (Gemini)

**Purpose:** AI-powered video analysis for segmentation, atomization, and safety audits.

**Implementation Status:** ✅ Fully coded in `src/lib/ai/gemini.ts` and processing modules

### Steps:

1. **Get Google AI API Key**
   - Go to https://aistudio.google.com/app/apikey
   - Click "Create API Key"
   - Select or create a Google Cloud project
   - Copy the API key

2. **Add to .env**
   ```bash
   GOOGLE_AI_API_KEY=AIza...
   ```

3. **Pricing** (as of 2025)
   - Gemini 1.5 Pro: $3.50/million input tokens, $10.50/million output tokens
   - Free tier: 15 requests per minute
   - Paid tier: 360 requests per minute

**Features Used:**
- Gemini 3 Pro Preview (when available) or 1.5 Pro
- Extended thinking mode for complex analysis
- JSON mode for structured outputs
- Video segmentation (narrative blocks)
- Atom extraction (searchable moments)
- Safety audits (copyright/brand detection)

---

## 5. OpenAI API Setup (Embeddings)

**Purpose:** Generate 1536-dimension embeddings for semantic search.

**Implementation Status:** ✅ Fully coded in `src/lib/ai/openai.ts` and `src/lib/processing/embeddings.ts`

### Steps:

1. **Create OpenAI Account**
   - Go to https://platform.openai.com/
   - Sign up and add payment method
   - Go to API Keys section

2. **Create API Key**
   - Click "Create new secret key"
   - Copy the key (starts with `sk-...`)

3. **Add to .env**
   ```bash
   OPENAI_API_KEY=sk-...
   ```

4. **Pricing**
   - text-embedding-3-small: $0.02 per 1M tokens
   - Very affordable for embeddings

**Features Used:**
- text-embedding-3-small model
- 1536 dimensions (matches our vector columns)
- Batch processing (up to 100 texts at once)

---

## 6. Install Dependencies

```bash
cd infinite-cinema
npm install
```

**Required Node Packages (already in package.json):**
- `@aws-sdk/client-s3` - S3 integration
- `@aws-sdk/s3-request-presigner` - Presigned URLs
- `@google/generative-ai` - Gemini API
- `openai` - OpenAI API
- `form-data` - For ElevenLabs file uploads
- `@supabase/ssr` - Supabase client

---

## 7. Database Setup

Run the migrations (if not already done):

```bash
# The migrations are already in supabase/migrations/
# They should have been applied when you set up Supabase

# To verify, check in Supabase Dashboard → Database → Tables
# You should see: videos, entities, video_entities, transcripts,
#                 narrative_blocks, atoms, saved_clips, clip_folders
```

---

## 8. Environment Variables Checklist

Copy `.env.example` to `.env.local` and fill in all values:

```bash
# ✅ Supabase (Already configured)
NEXT_PUBLIC_SUPABASE_URL=https://bhcapwstfpcnyhahbzxk.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...

# ⚠️ AWS S3 (Needs setup)
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
AWS_REGION=us-east-1
AWS_S3_BUCKET=infinite-cinema-masters

# ⚠️ AI Services (Need API keys)
GOOGLE_AI_API_KEY=
ELEVENLABS_API_KEY=
OPENAI_API_KEY=

# ✅ Application
NEXT_PUBLIC_APP_URL=http://localhost:3000
NODE_ENV=development
```

---

## 9. Test the Setup

### Test 1: Basic App (Works Now)
```bash
npm run dev
```
- Navigate to http://localhost:3000
- Sign up / Login (Supabase Auth)
- View dashboard
- Manage Cast List (entities)
- Browse saved clips

### Test 2: Full Pipeline (After API Setup)
1. Upload a video (small test file, ~1-2 minutes)
2. Fill in metadata
3. Submit upload
4. Watch processing queue for:
   - Proxy generation
   - Transcription
   - AI analysis
   - Embedding generation
5. Once complete, search for moments in the video

---

## 10. What Works Without API Keys

**Currently Functional (No API Keys Needed):**
- ✅ Authentication and user management
- ✅ Entity (Cast List) management
- ✅ Video upload to Supabase Storage
- ✅ Saved clips management
- ✅ Ghost Editor UI
- ✅ Dashboard and statistics
- ✅ All UI components and navigation

**Requires API Keys:**
- ❌ Video processing pipeline
- ❌ Transcription
- ❌ AI analysis (segmentation, atomization)
- ❌ Semantic search (needs embeddings)
- ❌ Safety audits

---

## 11. Cost Estimate for Demo

For a demo with ~10 videos (10 minutes each):

| Service | Usage | Cost |
|---------|-------|------|
| Supabase | Free tier | $0 |
| AWS S3 | 10 videos × 1GB | ~$0.04/month |
| ElevenLabs | 10 videos × 10min × 150 words/min | ~15,000 characters → Free tier |
| Google Gemini | ~50 API calls | Free tier |
| OpenAI Embeddings | ~200 atoms × 1536 dim | ~$0.01 |
| **Total** | | **~$0.05/month** |

**Note:** Processing happens once per video. After that, all searches and interactions are free (just database queries).

---

## 12. Troubleshooting

### "ELEVENLABS_API_KEY is not set"
- Make sure `.env.local` exists (not just `.env.example`)
- Restart Next.js dev server after adding env vars

### "AWS credentials not found"
- Verify IAM user has correct permissions
- Check that access key ID and secret key are correct
- Ensure bucket name matches exactly

### "Gemini API error"
- Verify API key is valid
- Check you haven't exceeded rate limits
- Ensure you're using a supported model

### "Vector search not working"
- Make sure pgvector extension is enabled in Supabase
- Run migrations to create ivfflat indexes
- Verify atoms have embeddings generated

---

## Next Steps

1. **Get AWS credentials** → Set up S3 bucket
2. **Get ElevenLabs API key** → Enable transcription
3. **Get Google AI API key** → Enable Gemini analysis
4. **Get OpenAI API key** → Enable embeddings
5. **Test with small video** → Verify full pipeline
6. **Scale up** → Process larger video library

---

## Summary: What's Built vs. What's Needed

### ✅ Fully Implemented (Code Complete)
- All UI components and pages
- Complete database schema
- All API integrations (S3, ElevenLabs, Gemini, OpenAI)
- Processing pipeline orchestrator
- Search functionality
- Clip management
- Ghost Editor
- Toast notifications
- Loading states
- Error handling

### 🔑 Just Need API Keys
- AWS credentials (S3)
- ElevenLabs API key
- Google AI API key
- OpenAI API key

**The code is 100% complete.** You just need to configure the external services and add their API keys to `.env.local`.
