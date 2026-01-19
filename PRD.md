# Infinite Cinema - Product Requirements Document

## Executive Summary

Infinite Cinema is an AI-powered video content management system that transforms large video libraries into searchable, intelligent databases. The system enables users to upload videos (with YouTube metadata), process them through AI pipelines for transcription and analysis, and perform semantic searches to find specific moments based on emotions, actions, technical qualities, and contextual meaning.

**Core Value Proposition**: Turn hours of video footage into instantly searchable content where users can find "a funny moment where Kara eats weird food" in seconds, then export professional-quality clips from original master files.

---

## Companion Documentation

> **IMPORTANT**: The following specification documents contain exact implementation details.
> Reference these before writing any code.

| Document | Description |
|----------|-------------|
| [`docs/01_DATABASE_SCHEMA.md`](docs/01_DATABASE_SCHEMA.md) | Exact SQL schema, RLS policies, indexes |
| [`docs/02_AI_PROMPTS.md`](docs/02_AI_PROMPTS.md) | Gemini prompt templates (treat as constants) |
| [`docs/03_API_SPECS.md`](docs/03_API_SPECS.md) | External API configurations (ElevenLabs, Gemini, S3) |
| [`docs/04_INFRA_SETUP.md`](docs/04_INFRA_SETUP.md) | Infrastructure setup guide (do this FIRST) |

---

## Table of Contents

1. [Goals & Success Metrics](#1-goals--success-metrics)
2. [User Stories & Personas](#2-user-stories--personas)
3. [System Architecture](#3-system-architecture)
4. [Database Schema](#4-database-schema)
5. [Feature Specifications](#5-feature-specifications)
6. [API Specifications](#6-api-specifications)
7. [UI/UX Specifications](#7-uiux-specifications)
8. [AI Pipeline Specifications](#8-ai-pipeline-specifications)
9. [Security & Authentication](#9-security--authentication)
10. [Performance Requirements](#10-performance-requirements)
11. [Implementation Phases](#11-implementation-phases)
12. [Technical Dependencies](#12-technical-dependencies)

---

## 1. Goals & Success Metrics

### Primary Goals

1. **Bulk Video Ingestion**: Users can upload multiple MP4 files with associated YouTube metadata (URL, Channel ID, Publish Date)
2. **Intelligent Processing**: Automatic transcription, entity extraction, emotional analysis, and technical cataloging
3. **Semantic Search**: Natural language queries that understand context, emotion, and relationships
4. **Quality Preservation**: AI processes cheap proxies while final exports use original master files

### Success Metrics

| Metric | Target | Measurement |
|--------|--------|-------------|
| Upload Success Rate | 99.9% | Completed uploads / Attempted uploads |
| Processing Throughput | 10 videos/hour | Videos fully processed per hour |
| Search Latency | < 500ms | P95 response time for searches |
| Search Relevance | > 85% | User satisfaction with top 5 results |
| Storage Cost Reduction | 70% | Proxy processing vs full resolution |

---

## 2. User Stories & Personas

### Primary Persona: Content Creator / Archivist

**Profile**: Professional content creator with 500+ hours of video footage accumulated over years.

#### User Stories

```
US-001: As a user, I want to create an account and log in securely
        so that my video library is private and persistent.

US-002: As a user, I want to bulk upload MP4 files (up to 50 at once)
        so that I can quickly ingest large portions of my archive.

US-003: As a user, I want to attach YouTube metadata (URL, Channel ID, Publish Date) to each upload
        so that I maintain provenance and can cross-reference my published content.

US-004: As a user, I want to see upload progress for each file
        so that I know which files succeeded and which failed.

US-005: As a user, I want to define a "Cast List" of known entities (people, places, concepts)
        so that the AI can correctly identify recurring subjects.

US-006: As a user, I want to search using natural language ("tense moment with drone shot")
        so that I don't need to remember exact keywords or timestamps.

US-007: As a user, I want to preview search results with thumbnail and context
        so that I can quickly verify relevance before exporting.

US-008: As a user, I want to export clips in original quality (1080p/720p)
        so that my final content is professional grade.

US-009: As a user, I want to see processing status for each video
        so that I know when content becomes searchable.

US-010: As a user, I want to browse my video library with filters
        so that I can explore content by date, entity, or emotion.
```

---

## 3. System Architecture

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              CLIENT (Next.js 14)                             │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐ │
│  │   Auth UI   │  │  Upload UI  │  │  Search UI  │  │  Library Browser    │ │
│  └─────────────┘  └─────────────┘  └─────────────┘  └─────────────────────┘ │
└─────────────────────────────────────────────────────────────────────────────┘
                                      │
                                      ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                           API LAYER (Next.js Routes)                         │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐ │
│  │ /api/auth   │  │ /api/upload │  │ /api/search │  │ /api/process        │ │
│  └─────────────┘  └─────────────┘  └─────────────┘  └─────────────────────┘ │
└─────────────────────────────────────────────────────────────────────────────┘
                                      │
                    ┌─────────────────┼─────────────────┐
                    ▼                 ▼                 ▼
┌───────────────────────┐ ┌───────────────────┐ ┌───────────────────────────┐
│   SUPABASE            │ │   AI SERVICES     │ │   VIDEO PROCESSING        │
│  ┌─────────────────┐  │ │  ┌─────────────┐  │ │  ┌─────────────────────┐  │
│  │  PostgreSQL     │  │ │  │ Gemini 3    │  │ │  │  FFmpeg             │  │
│  │  + pgvector     │  │ │  │ Pro Preview │  │ │  │  (Proxy Generation) │  │
│  ├─────────────────┤  │ │  ├─────────────┤  │ │  ├─────────────────────┤  │
│  │  Auth           │  │ │  │ ElevenLabs  │  │ │  │  Conform Engine     │  │
│  │  (Users)        │  │ │  │ Scribe v2   │  │ │  │  (Master Extraction)│  │
│  ├─────────────────┤  │ │  ├─────────────┤  │ │  └─────────────────────┘  │
│  │  Storage        │  │ │  │ OpenAI      │  │ │                           │
│  │  (Proxies)      │  │ │  │ Embeddings  │  │ │  ┌─────────────────────┐  │
│  ├─────────────────┤  │ │  └─────────────┘  │ │  │  AWS S3 Glacier     │  │
│  │  Edge Functions │  │ └───────────────────┘ │  │  (Master Storage)   │  │
│  └─────────────────┘  │                       │  └─────────────────────┘  │
└───────────────────────┘                       └───────────────────────────┘
```

### Data Flow: Video Upload to Searchable Content

```
1. UPLOAD
   User uploads MP4 + metadata
         │
         ▼
2. STORAGE
   ┌─────────────────────────────────────────────┐
   │  Master (1080p/720p) → AWS S3 Glacier       │
   │  Proxy (480p) → Supabase Storage            │
   └─────────────────────────────────────────────┘
         │
         ▼
3. TRANSCRIPTION (ElevenLabs Scribe v2)
   ┌─────────────────────────────────────┐
   │  Input: Proxy video + Cast List     │
   │  Output: Timestamped transcript     │
   │          with speaker diarization   │
   └─────────────────────────────────────┘
         │
         ▼
4. ANALYSIS (Gemini 3 Pro Preview)
   ┌─────────────────────────────────────┐
   │  Input: Proxy video + Transcript    │
   │  Output:                            │
   │    - Narrative blocks (scenes)      │
   │    - Atoms (searchable moments)     │
   │    - Entity associations            │
   │    - Emotional/technical tags       │
   └─────────────────────────────────────┘
         │
         ▼
5. INDEXING
   ┌─────────────────────────────────────┐
   │  Store all extracted data in        │
   │  PostgreSQL with vector embeddings  │
   │  for semantic search                │
   └─────────────────────────────────────┘
         │
         ▼
6. SEARCHABLE
   Video is now fully indexed and
   available for semantic queries
```

---

## 4. Database Schema

> **NOTE**: The authoritative SQL schema is in [`docs/01_DATABASE_SCHEMA.md`](docs/01_DATABASE_SCHEMA.md).
> The ERD below is for reference; always use the docs file for actual implementation.

### Entity Relationship Diagram

```
┌─────────────────┐       ┌─────────────────┐       ┌─────────────────┐
│     USERS       │       │    ENTITIES     │       │     VIDEOS      │
├─────────────────┤       ├─────────────────┤       ├─────────────────┤
│ id (PK)         │       │ id (PK)         │       │ id (PK)         │
│ email           │       │ user_id (FK)    │◄──────│ user_id (FK)    │
│ created_at      │       │ name            │       │ title           │
│ updated_at      │       │ type            │       │ youtube_url     │
└─────────────────┘       │ aliases         │       │ channel_id      │
         │                │ attributes      │       │ publish_date    │
         │                │ created_at      │       │ master_path     │
         │                └─────────────────┘       │ proxy_path      │
         │                        │                 │ duration        │
         │                        │                 │ status          │
         │                        │                 │ created_at      │
         ▼                        │                 └─────────────────┘
┌─────────────────┐               │                         │
│  USER_SETTINGS  │               │                         │
├─────────────────┤               │                         │
│ id (PK)         │               │                         │
│ user_id (FK)    │               │                         │
│ cast_list       │               │                         │
│ preferences     │               │                         │
└─────────────────┘               │                         │
                                  │                         │
                    ┌─────────────┴─────────────┐           │
                    ▼                           │           │
         ┌─────────────────┐                    │           │
         │ VIDEO_ENTITIES  │                    │           │
         │ (Junction)      │                    │           │
         ├─────────────────┤                    │           │
         │ video_id (FK)   │◄───────────────────┼───────────┘
         │ entity_id (FK)  │◄───────────────────┘
         │ role            │
         │ first_appearance│
         └─────────────────┘

         ┌─────────────────┐       ┌─────────────────┐
         │NARRATIVE_BLOCKS │       │     ATOMS       │
         ├─────────────────┤       ├─────────────────┤
         │ id (PK)         │       │ id (PK)         │
         │ video_id (FK)   │◄──────│ block_id (FK)   │
         │ title           │       │ video_id (FK)   │
         │ description     │       │ subject_id (FK) │──► ENTITIES
         │ start_time      │       │ action          │
         │ end_time        │       │ object          │
         │ themes          │       │ object_id (FK)  │──► ENTITIES
         │ created_at      │       │ subtext         │
         └─────────────────┘       │ emotion         │
                                   │ camera_type     │
                                   │ timestamp_start │
                                   │ timestamp_end   │
                                   │ embedding       │
                                   │ created_at      │
                                   └─────────────────┘
```

### Table Definitions

#### users (Managed by Supabase Auth)
```sql
-- Supabase Auth handles this table
-- We extend with profiles if needed
```

#### entities
```sql
CREATE TABLE entities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    name VARCHAR(255) NOT NULL,
    type VARCHAR(50) NOT NULL CHECK (type IN ('person', 'place', 'concept', 'object', 'event')),
    aliases TEXT[] DEFAULT '{}',
    attributes JSONB DEFAULT '{}',
    -- attributes example: {"role": "host", "traits": ["funny", "adventurous"]}
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    UNIQUE(user_id, name, type)
);

CREATE INDEX idx_entities_user ON entities(user_id);
CREATE INDEX idx_entities_name ON entities(name);
CREATE INDEX idx_entities_type ON entities(type);
```

#### videos
```sql
CREATE TABLE videos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,

    -- Basic metadata
    title VARCHAR(500) NOT NULL,
    description TEXT,

    -- YouTube metadata (required for upload)
    youtube_url VARCHAR(500),
    channel_id VARCHAR(100),
    publish_date DATE,

    -- File paths
    master_path VARCHAR(1000) NOT NULL,  -- Path to original 1080p/720p file
    proxy_path VARCHAR(1000),             -- Path to 480p proxy
    thumbnail_path VARCHAR(1000),

    -- Technical metadata
    duration_seconds INTEGER,
    resolution_width INTEGER,
    resolution_height INTEGER,
    file_size_bytes BIGINT,
    codec VARCHAR(50),

    -- Processing status
    status VARCHAR(50) DEFAULT 'uploaded' CHECK (status IN (
        'uploaded',           -- File received
        'proxy_generating',   -- Creating 480p version
        'proxy_ready',        -- Proxy available
        'transcribing',       -- ElevenLabs processing
        'analyzing',          -- Gemini processing
        'indexing',           -- Writing to database
        'ready',              -- Fully searchable
        'error'               -- Processing failed
    )),
    status_message TEXT,
    processing_started_at TIMESTAMPTZ,
    processing_completed_at TIMESTAMPTZ,

    -- Timestamps
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_videos_user ON videos(user_id);
CREATE INDEX idx_videos_status ON videos(status);
CREATE INDEX idx_videos_publish_date ON videos(publish_date);
CREATE INDEX idx_videos_channel ON videos(channel_id);
```

#### video_entities (Junction Table)
```sql
CREATE TABLE video_entities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    video_id UUID REFERENCES videos(id) ON DELETE CASCADE NOT NULL,
    entity_id UUID REFERENCES entities(id) ON DELETE CASCADE NOT NULL,
    role VARCHAR(100),  -- e.g., "host", "guest", "location", "topic"
    first_appearance_seconds DECIMAL(10,2),
    mention_count INTEGER DEFAULT 1,
    confidence DECIMAL(3,2) DEFAULT 1.0,
    created_at TIMESTAMPTZ DEFAULT NOW(),

    UNIQUE(video_id, entity_id)
);

CREATE INDEX idx_video_entities_video ON video_entities(video_id);
CREATE INDEX idx_video_entities_entity ON video_entities(entity_id);
```

#### narrative_blocks
```sql
CREATE TABLE narrative_blocks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    video_id UUID REFERENCES videos(id) ON DELETE CASCADE NOT NULL,

    title VARCHAR(255) NOT NULL,
    description TEXT,

    start_time_seconds DECIMAL(10,2) NOT NULL,
    end_time_seconds DECIMAL(10,2) NOT NULL,

    themes TEXT[] DEFAULT '{}',
    mood VARCHAR(50),  -- e.g., "tense", "joyful", "contemplative"

    sequence_order INTEGER NOT NULL,

    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_narrative_blocks_video ON narrative_blocks(video_id);
CREATE INDEX idx_narrative_blocks_time ON narrative_blocks(video_id, start_time_seconds);
```

#### atoms
```sql
-- Enable pgvector extension for semantic search
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE atoms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    video_id UUID REFERENCES videos(id) ON DELETE CASCADE NOT NULL,
    block_id UUID REFERENCES narrative_blocks(id) ON DELETE SET NULL,

    -- The core semantic triple: Subject → Action → Object
    subject_entity_id UUID REFERENCES entities(id) ON DELETE SET NULL,
    subject_text VARCHAR(255),  -- Fallback if no entity match

    action VARCHAR(255) NOT NULL,  -- e.g., "eating", "laughing", "walking"

    object_entity_id UUID REFERENCES entities(id) ON DELETE SET NULL,
    object_text VARCHAR(255),  -- Fallback or for non-entity objects

    -- Rich metadata
    subtext TEXT,              -- AI interpretation: "She's being polite but disgusted"
    emotion VARCHAR(50),       -- Primary emotion: "disgust", "joy", "tension"
    emotion_intensity DECIMAL(3,2),  -- 0.0 to 1.0

    -- Technical/cinematographic
    camera_type VARCHAR(50),   -- "close_up", "wide", "drone", "handheld"
    camera_movement VARCHAR(50),  -- "static", "pan", "tracking", "zoom"
    lighting VARCHAR(50),      -- "natural", "low_key", "high_key"

    -- Timestamps
    timestamp_start DECIMAL(10,2) NOT NULL,
    timestamp_end DECIMAL(10,2) NOT NULL,

    -- Transcript excerpt for this moment
    transcript_excerpt TEXT,

    -- Vector embedding for semantic search (1536 dimensions for OpenAI, adjust for Gemini)
    embedding vector(768),

    -- Confidence score from AI
    confidence DECIMAL(3,2) DEFAULT 1.0,

    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_atoms_video ON atoms(video_id);
CREATE INDEX idx_atoms_block ON atoms(block_id);
CREATE INDEX idx_atoms_subject ON atoms(subject_entity_id);
CREATE INDEX idx_atoms_object ON atoms(object_entity_id);
CREATE INDEX idx_atoms_emotion ON atoms(emotion);
CREATE INDEX idx_atoms_camera ON atoms(camera_type);
CREATE INDEX idx_atoms_time ON atoms(video_id, timestamp_start);

-- Vector similarity search index
CREATE INDEX idx_atoms_embedding ON atoms USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);
```

#### transcripts
```sql
CREATE TABLE transcripts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    video_id UUID REFERENCES videos(id) ON DELETE CASCADE NOT NULL UNIQUE,

    full_text TEXT NOT NULL,

    -- Structured segments with speaker and timing
    segments JSONB NOT NULL DEFAULT '[]',
    -- segments format: [{"start": 0.0, "end": 5.2, "speaker": "Kara", "text": "Hello!"}]

    language VARCHAR(10) DEFAULT 'en',

    -- Processing metadata
    service_used VARCHAR(50) DEFAULT 'elevenlabs_scribe',
    processing_duration_seconds INTEGER,
    word_count INTEGER,

    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_transcripts_video ON transcripts(video_id);
```

#### upload_batches (For bulk upload tracking)
```sql
CREATE TABLE upload_batches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,

    total_files INTEGER NOT NULL,
    completed_files INTEGER DEFAULT 0,
    failed_files INTEGER DEFAULT 0,

    status VARCHAR(50) DEFAULT 'in_progress' CHECK (status IN (
        'in_progress',
        'completed',
        'completed_with_errors',
        'failed'
    )),

    created_at TIMESTAMPTZ DEFAULT NOW(),
    completed_at TIMESTAMPTZ
);

CREATE INDEX idx_upload_batches_user ON upload_batches(user_id);
CREATE INDEX idx_upload_batches_status ON upload_batches(status);
```

#### upload_batch_items
```sql
CREATE TABLE upload_batch_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    batch_id UUID REFERENCES upload_batches(id) ON DELETE CASCADE NOT NULL,
    video_id UUID REFERENCES videos(id) ON DELETE SET NULL,

    original_filename VARCHAR(500) NOT NULL,
    youtube_url VARCHAR(500),
    channel_id VARCHAR(100),
    publish_date DATE,

    status VARCHAR(50) DEFAULT 'pending' CHECK (status IN (
        'pending',
        'uploading',
        'uploaded',
        'failed'
    )),
    error_message TEXT,

    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_batch_items_batch ON upload_batch_items(batch_id);
```

### Row Level Security (RLS) Policies

```sql
-- Enable RLS on all tables
ALTER TABLE entities ENABLE ROW LEVEL SECURITY;
ALTER TABLE videos ENABLE ROW LEVEL SECURITY;
ALTER TABLE video_entities ENABLE ROW LEVEL SECURITY;
ALTER TABLE narrative_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE atoms ENABLE ROW LEVEL SECURITY;
ALTER TABLE transcripts ENABLE ROW LEVEL SECURITY;
ALTER TABLE upload_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE upload_batch_items ENABLE ROW LEVEL SECURITY;

-- Users can only see their own data
CREATE POLICY "Users can view own entities" ON entities
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own entities" ON entities
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own entities" ON entities
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own entities" ON entities
    FOR DELETE USING (auth.uid() = user_id);

-- Similar policies for other tables...
CREATE POLICY "Users can view own videos" ON videos
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own videos" ON videos
    FOR INSERT WITH CHECK (auth.uid() = user_id);

-- (Additional policies follow same pattern)
```

---

## 5. Feature Specifications

### 5.1 Authentication System

#### Requirements
- Email/password authentication
- OAuth providers (Google, optional)
- Password reset flow
- Session persistence
- Protected routes

#### Implementation
```typescript
// Using Supabase Auth
// /lib/supabase/auth.ts

interface AuthState {
  user: User | null;
  session: Session | null;
  loading: boolean;
}

// Sign up
await supabase.auth.signUp({
  email: string,
  password: string,
  options: {
    data: {
      display_name: string
    }
  }
})

// Sign in
await supabase.auth.signInWithPassword({
  email: string,
  password: string
})

// Sign out
await supabase.auth.signOut()

// Password reset
await supabase.auth.resetPasswordForEmail(email)
```

### 5.2 Bulk Video Upload

#### Requirements
- Upload up to 50 MP4 files simultaneously
- Required metadata per file: YouTube URL, Channel ID, Publish Date
- Progress tracking per file
- Resume capability for failed uploads
- File validation (format, size limits)
- Drag-and-drop support
- CSV metadata import option

#### Upload Flow
```
1. User selects files (drag-drop or file picker)
2. System validates files (MP4, < 10GB each)
3. User enters metadata (manual or CSV import)
4. System creates upload batch record
5. Files upload in parallel (max 3 concurrent)
6. Each file:
   a. Uploads to Supabase Storage
   b. Creates video record
   c. Triggers proxy generation
7. Batch status updates in real-time
8. User sees completion summary
```

#### Metadata CSV Format
```csv
filename,youtube_url,channel_id,publish_date,title
video1.mp4,https://youtube.com/watch?v=xxx,UCxxxxxx,2024-01-15,Episode Title
video2.mp4,https://youtube.com/watch?v=yyy,UCxxxxxx,2024-01-20,Another Episode
```

### 5.3 Video Processing Pipeline

#### Proxy Generation
```typescript
// Using FFmpeg via Edge Function or external service
interface ProxyConfig {
  resolution: '480p';
  codec: 'h264';
  bitrate: '1M';
  format: 'mp4';
}

// Command equivalent:
// ffmpeg -i input.mp4 -vf scale=-2:480 -c:v libx264 -b:v 1M output_proxy.mp4
```

#### Transcription (ElevenLabs Scribe v2)
```typescript
interface TranscriptionRequest {
  videoUrl: string;        // Proxy URL
  language: 'en';
  speakerLabels: true;
  knownSpeakers: string[]; // From user's Cast List
}

interface TranscriptionResponse {
  fullText: string;
  segments: Array<{
    start: number;
    end: number;
    speaker: string;
    text: string;
    confidence: number;
  }>;
  detectedSpeakers: string[];
}
```

#### AI Analysis (Gemini 3 Pro Preview)
```typescript
interface AnalysisPrompt {
  video: string;           // Proxy URL
  transcript: string;
  knownEntities: Entity[];
  instructions: string;    // Detailed prompt for extraction
}

interface AnalysisResponse {
  narrativeBlocks: Array<{
    title: string;
    description: string;
    startTime: number;
    endTime: number;
    themes: string[];
    mood: string;
  }>;
  atoms: Array<{
    subject: string | EntityReference;
    action: string;
    object: string | EntityReference;
    subtext: string;
    emotion: string;
    emotionIntensity: number;
    cameraType: string;
    cameraMovement: string;
    timestampStart: number;
    timestampEnd: number;
    transcriptExcerpt: string;
  }>;
  newEntities: Array<{
    name: string;
    type: 'person' | 'place' | 'concept';
    suggestedAttributes: object;
  }>;
}
```

### 5.4 Semantic Search

#### Query Types
1. **Natural Language**: "funny moment where someone is nervous"
2. **Entity-Based**: "all clips with Kara"
3. **Technical**: "drone shots" or "close-ups"
4. **Emotional**: "tense moments" or "joyful scenes"
5. **Combined**: "Kara looking disgusted in a close-up shot"

#### Search Implementation
```typescript
interface SearchRequest {
  query: string;
  filters?: {
    entities?: string[];
    emotions?: string[];
    cameraTypes?: string[];
    dateRange?: { start: Date; end: Date };
    videos?: string[];  // Limit to specific videos
  };
  limit?: number;
  offset?: number;
}

interface SearchResult {
  atoms: Array<{
    id: string;
    videoId: string;
    videoTitle: string;
    thumbnailUrl: string;
    timestampStart: number;
    timestampEnd: number;
    subject: string;
    action: string;
    object: string;
    subtext: string;
    emotion: string;
    cameraType: string;
    transcriptExcerpt: string;
    relevanceScore: number;
  }>;
  totalCount: number;
  facets: {
    emotions: Record<string, number>;
    entities: Record<string, number>;
    cameraTypes: Record<string, number>;
  };
}
```

### 5.5 Clip Export (Conform)

#### Requirements
- Export from original master file (1080p/720p quality)
- Precise timestamp cutting
- Multiple format options (MP4, MOV)
- Batch export capability
- Progress tracking

#### Implementation
```typescript
interface ConformRequest {
  videoId: string;
  startTime: number;
  endTime: number;
  format: 'mp4' | 'mov';
  includeAudio: boolean;
}

interface ConformResponse {
  downloadUrl: string;
  expiresAt: Date;
  fileSize: number;
  duration: number;
}
```

---

## 6. API Specifications

### Authentication Endpoints

```typescript
// POST /api/auth/signup
Request: { email: string; password: string; displayName: string }
Response: { user: User; session: Session }

// POST /api/auth/signin
Request: { email: string; password: string }
Response: { user: User; session: Session }

// POST /api/auth/signout
Response: { success: boolean }

// POST /api/auth/reset-password
Request: { email: string }
Response: { success: boolean }
```

### Video Management Endpoints

```typescript
// POST /api/videos/upload
// Multipart form data
Request: {
  file: File;
  title: string;
  youtubeUrl: string;
  channelId: string;
  publishDate: string; // ISO date
}
Response: {
  videoId: string;
  status: 'uploaded';
  masterPath: string;
}

// POST /api/videos/batch-upload
Request: {
  files: Array<{
    file: File;
    metadata: {
      title: string;
      youtubeUrl: string;
      channelId: string;
      publishDate: string;
    }
  }>
}
Response: {
  batchId: string;
  totalFiles: number;
  status: 'in_progress';
}

// GET /api/videos
Query: {
  page?: number;
  limit?: number;
  status?: string;
  channelId?: string;
  dateFrom?: string;
  dateTo?: string;
}
Response: {
  videos: Video[];
  totalCount: number;
  page: number;
  totalPages: number;
}

// GET /api/videos/:id
Response: {
  video: Video;
  entities: Entity[];
  narrativeBlocks: NarrativeBlock[];
  processingHistory: ProcessingEvent[];
}

// DELETE /api/videos/:id
Response: { success: boolean }

// GET /api/videos/:id/stream
// Returns video stream for preview (proxy version)

// GET /api/batches/:id
Response: {
  batch: UploadBatch;
  items: UploadBatchItem[];
}
```

### Entity Management Endpoints

```typescript
// GET /api/entities
Query: { type?: string; search?: string }
Response: { entities: Entity[] }

// POST /api/entities
Request: {
  name: string;
  type: 'person' | 'place' | 'concept' | 'object' | 'event';
  aliases?: string[];
  attributes?: object;
}
Response: { entity: Entity }

// PUT /api/entities/:id
Request: { name?: string; aliases?: string[]; attributes?: object }
Response: { entity: Entity }

// DELETE /api/entities/:id
Response: { success: boolean }

// POST /api/entities/merge
// Merge duplicate entities
Request: { sourceIds: string[]; targetId: string }
Response: { entity: Entity; mergedCount: number }
```

### Search Endpoints

```typescript
// POST /api/search
Request: {
  query: string;
  filters?: {
    entities?: string[];
    emotions?: string[];
    cameraTypes?: string[];
    dateRange?: { start: string; end: string };
    videoIds?: string[];
  };
  limit?: number;
  offset?: number;
}
Response: {
  results: SearchResult[];
  totalCount: number;
  facets: {
    emotions: Record<string, number>;
    entities: Record<string, number>;
    cameraTypes: Record<string, number>;
  };
  queryEmbedding?: number[]; // For debugging
}

// GET /api/search/suggestions
Query: { q: string }
Response: {
  suggestions: Array<{
    text: string;
    type: 'entity' | 'emotion' | 'camera' | 'query';
  }>
}
```

### Processing Endpoints

```typescript
// POST /api/process/:videoId
// Manually trigger processing for a video
Response: {
  status: 'started';
  estimatedDuration: number;
}

// GET /api/process/:videoId/status
Response: {
  status: VideoStatus;
  currentStep: string;
  progress: number; // 0-100
  startedAt: string;
  estimatedCompletion: string;
}

// POST /api/process/:videoId/retry
// Retry failed processing
Response: { status: 'restarted' }
```

### Export Endpoints

```typescript
// POST /api/export/clip
Request: {
  videoId: string;
  startTime: number;
  endTime: number;
  format: 'mp4' | 'mov';
  quality: 'proxy' | 'master';
}
Response: {
  exportId: string;
  status: 'queued';
  estimatedDuration: number;
}

// GET /api/export/:exportId
Response: {
  status: 'queued' | 'processing' | 'ready' | 'failed';
  downloadUrl?: string;
  expiresAt?: string;
  error?: string;
}

// POST /api/export/batch
Request: {
  clips: Array<{
    videoId: string;
    startTime: number;
    endTime: number;
  }>;
  format: 'mp4' | 'mov';
}
Response: {
  exportId: string;
  clipCount: number;
  status: 'queued';
}
```

---

## 7. UI/UX Specifications

### Page Structure

```
/                     → Landing page (redirect to /dashboard if authenticated)
/auth/login           → Login page
/auth/signup          → Registration page
/auth/reset-password  → Password reset
/dashboard            → Main dashboard with video library
/upload               → Bulk upload interface
/videos/:id           → Single video detail view
/search               → Advanced search interface
/entities             → Entity management (Cast List)
/settings             → User settings
```

### 7.1 Login/Signup Pages

#### Login Page (`/auth/login`)
```
┌────────────────────────────────────────────────────┐
│                                                    │
│              🎬 INFINITE CINEMA                    │
│                                                    │
│  ┌──────────────────────────────────────────────┐ │
│  │                                              │ │
│  │  Email                                       │ │
│  │  ┌────────────────────────────────────────┐  │ │
│  │  │ user@example.com                       │  │ │
│  │  └────────────────────────────────────────┘  │ │
│  │                                              │ │
│  │  Password                                    │ │
│  │  ┌────────────────────────────────────────┐  │ │
│  │  │ ••••••••••                             │  │ │
│  │  └────────────────────────────────────────┘  │ │
│  │                                              │ │
│  │  [        Sign In        ]                   │ │
│  │                                              │ │
│  │  ─────────── or ───────────                  │ │
│  │                                              │ │
│  │  [ 🔵 Continue with Google ]                 │ │
│  │                                              │ │
│  │  Forgot password?          Don't have an    │ │
│  │                            account? Sign up │ │
│  │                                              │ │
│  └──────────────────────────────────────────────┘ │
│                                                    │
└────────────────────────────────────────────────────┘
```

### 7.2 Dashboard (`/dashboard`)

```
┌────────────────────────────────────────────────────────────────────────────┐
│ 🎬 Infinite Cinema        [Search...        🔍]     [👤 Account ▼]        │
├────────────────────────────────────────────────────────────────────────────┤
│                                                                            │
│  ┌─ Quick Stats ──────────────────────────────────────────────────────┐   │
│  │                                                                     │   │
│  │   📹 124 Videos    ⏱️ 156 Hours    👥 23 Entities    🔍 45k Atoms   │   │
│  │                                                                     │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                            │
│  [+ Upload Videos]                                                         │
│                                                                            │
│  ┌─ Recent Videos ─────────────────────────────────────────────────────┐  │
│  │                                                                      │  │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐            │  │
│  │  │ 🎬       │  │ 🎬       │  │ 🎬       │  │ 🎬       │            │  │
│  │  │          │  │          │  │          │  │          │            │  │
│  │  │ ▶ 24:30  │  │ ▶ 18:45  │  │ ▶ 32:10  │  │ ⟳ ...   │            │  │
│  │  └──────────┘  └──────────┘  └──────────┘  └──────────┘            │  │
│  │  Seoul Food    Tokyo Night   Mountain...   Processing              │  │
│  │  ✓ Ready       ✓ Ready       ✓ Ready       ⟳ Analyzing             │  │
│  │  Jan 15, 2024  Jan 12, 2024  Jan 10, 2024  Jan 14, 2024            │  │
│  │                                                                      │  │
│  │  [View All Videos →]                                                │  │
│  │                                                                      │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│                                                                            │
│  ┌─ Processing Queue ──────────────────────────────────────────────────┐  │
│  │                                                                      │  │
│  │  📹 video_2024_01_14.mp4   [████████░░░░] 67%  Analyzing...        │  │
│  │  📹 street_food_ep12.mp4   [██░░░░░░░░░░] 15%  Transcribing...     │  │
│  │                                                                      │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│                                                                            │
└────────────────────────────────────────────────────────────────────────────┘
```

### 7.3 Bulk Upload Page (`/upload`)

```
┌────────────────────────────────────────────────────────────────────────────┐
│ 🎬 Infinite Cinema        [Search...        🔍]     [👤 Account ▼]        │
├────────────────────────────────────────────────────────────────────────────┤
│                                                                            │
│  ← Back to Dashboard                                                       │
│                                                                            │
│  ┌─ Bulk Upload ───────────────────────────────────────────────────────┐  │
│  │                                                                      │  │
│  │  Step 1: Select Files                                               │  │
│  │  ┌────────────────────────────────────────────────────────────────┐ │  │
│  │  │                                                                │ │  │
│  │  │              📁 Drag & drop MP4 files here                    │ │  │
│  │  │                                                                │ │  │
│  │  │                  or [Browse Files]                            │ │  │
│  │  │                                                                │ │  │
│  │  │              Max 50 files, 10GB each                          │ │  │
│  │  │                                                                │ │  │
│  │  └────────────────────────────────────────────────────────────────┘ │  │
│  │                                                                      │  │
│  │  [Import Metadata from CSV]                                         │  │
│  │                                                                      │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│                                                                            │
│  ┌─ Selected Files (3) ────────────────────────────────────────────────┐  │
│  │                                                                      │  │
│  │  ┌─ File 1 ─────────────────────────────────────────────────────┐   │  │
│  │  │ 📹 seoul_street_food.mp4 (2.4 GB)                    [✕]     │   │  │
│  │  │                                                               │   │  │
│  │  │ Title:        [Seoul Street Food Adventure          ]        │   │  │
│  │  │ YouTube URL:  [https://youtube.com/watch?v=xxxxx    ] *      │   │  │
│  │  │ Channel ID:   [UCxxxxxxxxxxxxxxxxx                  ] *      │   │  │
│  │  │ Publish Date: [2024-01-15                           ] *      │   │  │
│  │  └───────────────────────────────────────────────────────────────┘   │  │
│  │                                                                      │  │
│  │  ┌─ File 2 ─────────────────────────────────────────────────────┐   │  │
│  │  │ 📹 tokyo_nightlife.mp4 (1.8 GB)                      [✕]     │   │  │
│  │  │                                                               │   │  │
│  │  │ Title:        [Tokyo Nightlife                      ]        │   │  │
│  │  │ YouTube URL:  [https://youtube.com/watch?v=yyyyy    ] *      │   │  │
│  │  │ Channel ID:   [UCxxxxxxxxxxxxxxxxx                  ] *      │   │  │
│  │  │ Publish Date: [2024-01-12                           ] *      │   │  │
│  │  └───────────────────────────────────────────────────────────────┘   │  │
│  │                                                                      │  │
│  │  [+ Add Another File]                                               │  │
│  │                                                                      │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│                                                                            │
│  ⚠️ * Required fields                                                     │
│                                                                            │
│  [Cancel]                                    [Start Upload (3 files)]     │
│                                                                            │
└────────────────────────────────────────────────────────────────────────────┘
```

### 7.4 Upload Progress View

```
┌────────────────────────────────────────────────────────────────────────────┐
│ 🎬 Infinite Cinema        [Search...        🔍]     [👤 Account ▼]        │
├────────────────────────────────────────────────────────────────────────────┤
│                                                                            │
│  ┌─ Upload Progress ───────────────────────────────────────────────────┐  │
│  │                                                                      │  │
│  │  Batch: 3 files                                           [Cancel]  │  │
│  │                                                                      │  │
│  │  Overall: [████████████████░░░░░░░░░░░░░░] 53%                      │  │
│  │                                                                      │  │
│  │  ┌──────────────────────────────────────────────────────────────┐   │  │
│  │  │ ✅ seoul_street_food.mp4                                     │   │  │
│  │  │    Uploaded successfully • Video ID: abc123                  │   │  │
│  │  │    Status: Proxy generating...                               │   │  │
│  │  └──────────────────────────────────────────────────────────────┘   │  │
│  │                                                                      │  │
│  │  ┌──────────────────────────────────────────────────────────────┐   │  │
│  │  │ ⟳ tokyo_nightlife.mp4                                        │   │  │
│  │  │    [██████████████░░░░░░░░░░░░] 45% • 1.2 GB / 2.4 GB       │   │  │
│  │  │    Uploading...                                              │   │  │
│  │  └──────────────────────────────────────────────────────────────┘   │  │
│  │                                                                      │  │
│  │  ┌──────────────────────────────────────────────────────────────┐   │  │
│  │  │ ⏸️ mountain_trek.mp4                                          │   │  │
│  │  │    Waiting in queue...                                       │   │  │
│  │  └──────────────────────────────────────────────────────────────┘   │  │
│  │                                                                      │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│                                                                            │
│  ℹ️ You can navigate away - uploads will continue in background           │
│                                                                            │
└────────────────────────────────────────────────────────────────────────────┘
```

### 7.5 Search Page (`/search`)

```
┌────────────────────────────────────────────────────────────────────────────┐
│ 🎬 Infinite Cinema        [Search...        🔍]     [👤 Account ▼]        │
├────────────────────────────────────────────────────────────────────────────┤
│                                                                            │
│  ┌─ Search ────────────────────────────────────────────────────────────┐  │
│  │                                                                      │  │
│  │  ┌────────────────────────────────────────────────────────────────┐ │  │
│  │  │ 🔍 funny moment where someone tries weird food               │ │  │
│  │  └────────────────────────────────────────────────────────────────┘ │  │
│  │                                                                      │  │
│  │  Filters:                                                           │  │
│  │  [Entities ▼]  [Emotions ▼]  [Camera ▼]  [Date Range ▼]           │  │
│  │                                                                      │  │
│  │  Active: Kara ✕  |  Joy ✕  |  Close-up ✕                          │  │
│  │                                                                      │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│                                                                            │
│  Found 23 moments matching your search                                     │
│                                                                            │
│  ┌──────────────────────────────────────────────────────────────────────┐ │
│  │                                                                      │ │
│  │  ┌─────────────────┐                                                │ │
│  │  │ ▶              │  "Street Food Challenge" - Seoul Episode       │ │
│  │  │   [05:22]      │  Kara • grimacing • at cricket                 │ │
│  │  │                │                                                 │ │
│  │  │ 😅 Discomfort  │  "She said 'yum' but her eyes tell a          │ │
│  │  │ 📷 Close-up    │   different story - clearly struggling"        │ │
│  │  └─────────────────┘                                                │ │
│  │                      Relevance: 94%    [Preview] [Export Clip]     │ │
│  │                                                                      │ │
│  │  ─────────────────────────────────────────────────────────────────  │ │
│  │                                                                      │ │
│  │  ┌─────────────────┐                                                │ │
│  │  │ ▶              │  "Tokyo Markets" - Night Food Tour            │ │
│  │  │   [12:45]      │  Nate • hesitating • over fermented tofu      │ │
│  │  │                │                                                 │ │
│  │  │ 😬 Nervousness │  "Building courage to try something he's      │ │
│  │  │ 📷 Medium      │   clearly apprehensive about"                  │ │
│  │  └─────────────────┘                                                │ │
│  │                      Relevance: 87%    [Preview] [Export Clip]     │ │
│  │                                                                      │ │
│  └──────────────────────────────────────────────────────────────────────┘ │
│                                                                            │
│  [Load More Results]                                                       │
│                                                                            │
└────────────────────────────────────────────────────────────────────────────┘
```

### 7.6 Entity Management (`/entities`)

```
┌────────────────────────────────────────────────────────────────────────────┐
│ 🎬 Infinite Cinema        [Search...        🔍]     [👤 Account ▼]        │
├────────────────────────────────────────────────────────────────────────────┤
│                                                                            │
│  ┌─ Cast List / Entities ──────────────────────────────────────────────┐  │
│  │                                                                      │  │
│  │  [+ Add Entity]     [Search: ________________]                      │  │
│  │                                                                      │  │
│  │  Filter: [All ▼]  [People]  [Places]  [Concepts]                   │  │
│  │                                                                      │  │
│  │  ┌───────────────────────────────────────────────────────────────┐  │  │
│  │  │ 👤 Kara                                      [Edit] [Delete]  │  │  │
│  │  │    Type: Person                                               │  │  │
│  │  │    Aliases: K, Kara Kim                                       │  │  │
│  │  │    Attributes: Host, Adventurous Eater                        │  │  │
│  │  │    Appears in: 45 videos • 1,234 atoms                        │  │  │
│  │  └───────────────────────────────────────────────────────────────┘  │  │
│  │                                                                      │  │
│  │  ┌───────────────────────────────────────────────────────────────┐  │  │
│  │  │ 👤 Nate                                      [Edit] [Delete]  │  │  │
│  │  │    Type: Person                                               │  │  │
│  │  │    Aliases: Nathan                                            │  │  │
│  │  │    Attributes: Co-host, Camera Shy                            │  │  │
│  │  │    Appears in: 38 videos • 892 atoms                          │  │  │
│  │  └───────────────────────────────────────────────────────────────┘  │  │
│  │                                                                      │  │
│  │  ┌───────────────────────────────────────────────────────────────┐  │  │
│  │  │ 📍 Gwangjang Market                          [Edit] [Delete]  │  │  │
│  │  │    Type: Place                                                │  │  │
│  │  │    Aliases: Gwangjang, 광장시장                                │  │  │
│  │  │    Attributes: Location: Seoul, Category: Food Market         │  │  │
│  │  │    Appears in: 3 videos • 156 atoms                           │  │  │
│  │  └───────────────────────────────────────────────────────────────┘  │  │
│  │                                                                      │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│                                                                            │
└────────────────────────────────────────────────────────────────────────────┘
```

### 7.7 Ghost Editor (`/editor`)

The Ghost Editor is where users assemble clips from search results into exportable compilations.

#### Core Concept: Buffer + Trim

When the AI returns a clip timestamp (e.g., 45.2s - 48.0s), that's the *exact moment* detected. For editing, we fetch extra footage on both sides:

```
What we store in DB:     [45.2s -------- 48.0s]  (AI-detected moment)
What we fetch for edit:  [35.2s -------- 58.0s]  (+10s buffer each side)
What user sees default:  [45.2s -------- 48.0s]  (highlighted region)
What user can adjust to: [35.2s <--slider--> 58.0s]  (full range)
```

**Configuration:**
```typescript
export const CLIP_BUFFER = {
  BEFORE_SECONDS: 10,  // Extra footage before AI timestamp
  AFTER_SECONDS: 10,   // Extra footage after AI timestamp
  MIN_CLIP_DURATION: 0.5,  // Minimum trimmed clip length
};
```

#### Ghost Editor Wireframe

```
┌────────────────────────────────────────────────────────────────────────────┐
│ 🎬 Infinite Cinema        [Search...        🔍]     [👤 Account ▼]        │
├────────────────────────────────────────────────────────────────────────────┤
│                                                                            │
│  ← Back to Search                                         [Clear All]     │
│                                                                            │
│  ┌─ Ghost Editor ─────────────────────────────────────────────────────┐   │
│  │                                                                     │   │
│  │  ┌─ Preview ─────────────────────────────────┐  ┌─ Clip Tray ────┐ │   │
│  │  │                                           │  │                 │ │   │
│  │  │                                           │  │  ≡ Clip 1       │ │   │
│  │  │                                           │  │    2.8s         │ │   │
│  │  │              ▶ [VIDEO PREVIEW]            │  │    [✕]          │ │   │
│  │  │                                           │  │                 │ │   │
│  │  │                                           │  │  ≡ Clip 2       │ │   │
│  │  │                                           │  │    4.2s         │ │   │
│  │  │               9:16 Vertical               │  │    [✕]          │ │   │
│  │  │                                           │  │                 │ │   │
│  │  └───────────────────────────────────────────┘  │  ≡ Clip 3       │ │   │
│  │                                                  │    3.5s         │ │   │
│  │  Total Duration: 10.5s                          │    [✕]          │ │   │
│  │                                                  │                 │ │   │
│  │  [▶ Preview All]                                │  [+ Add Clips]  │ │   │
│  │                                                  └─────────────────┘ │   │
│  │                                                                     │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                            │
│  ┌─ Trim: Clip 1 - "Kara hesitates to eat octopus" ───────────────────┐   │
│  │                                                                     │   │
│  │  ┌─────────────────────────────────────────────────────────────┐   │   │
│  │  │                    [Clip Thumbnail]                          │   │   │
│  │  └─────────────────────────────────────────────────────────────┘   │   │
│  │                                                                     │   │
│  │  ◄────────────[███████████████]────────────►                       │   │
│  │  35.2s        ↑45.2      48.0↑         58.0s                       │   │
│  │               IN          OUT                                       │   │
│  │                                                                     │   │
│  │  ┌─────────┬─────────┬─────────┐                                   │   │
│  │  │ -1s [◄] │ [▶ Play]│ [►] +1s │   Duration: 2.8s                  │   │
│  │  └─────────┴─────────┴─────────┘   (Range: 0.5s - 22.8s)           │   │
│  │                                                                     │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                            │
│  [Cancel]                               [Export 1080p Compilation]        │
│                                                                            │
└────────────────────────────────────────────────────────────────────────────┘
```

#### MVP Scope

**Included in MVP:**
- Clip Tray (vertical stack of selected clips)
- Drag-and-drop reorder
- Trim handles (adjust in/out points within ±10s buffer)
- Preview button (plays clips sequentially in proxy quality)
- Export 1080p button (triggers conform from masters)
- Remove clip from tray

**NOT in MVP:**
- Split a clip into two
- Transitions between clips
- Audio level adjustment
- Picture-in-picture
- Text overlays
- Real-time master quality preview

#### Clip Data Structure

```typescript
interface ClipWithBuffer {
  atomId: string;
  videoId: string;
  // AI-detected boundaries (what search found)
  coreStart: number;    // e.g., 45.2
  coreEnd: number;      // e.g., 48.0
  // Buffered boundaries (what we load for editing)
  bufferStart: number;  // e.g., 35.2 (clamped to 0)
  bufferEnd: number;    // e.g., 58.0 (clamped to video duration)
  // User-adjusted boundaries (defaults to core, user can modify)
  trimStart: number;    // e.g., 45.2 (user adjustable)
  trimEnd: number;      // e.g., 48.0 (user adjustable)
  // Display info
  title: string;
  thumbnailUrl: string;
}

function calculateBuffer(atom: Atom, videoDuration: number): ClipWithBuffer {
  return {
    atomId: atom.id,
    videoId: atom.video_id,
    coreStart: atom.start_time_seconds,
    coreEnd: atom.end_time_seconds,
    bufferStart: Math.max(0, atom.start_time_seconds - CLIP_BUFFER.BEFORE_SECONDS),
    bufferEnd: Math.min(videoDuration, atom.end_time_seconds + CLIP_BUFFER.AFTER_SECONDS),
    trimStart: atom.start_time_seconds,
    trimEnd: atom.end_time_seconds,
    title: atom.action,
    thumbnailUrl: atom.thumbnail_url,
  };
}
```

### 7.8 Saved Clips (`/clips`)

Intermediate storage for clips bookmarked from search before adding to Ghost Editor.

```
┌────────────────────────────────────────────────────────────────────────────┐
│ 🎬 Infinite Cinema        [Search...        🔍]     [👤 Account ▼]        │
├────────────────────────────────────────────────────────────────────────────┤
│                                                                            │
│  ┌─ Saved Clips ──────────────────────────────────────────────────────┐   │
│  │                                                                     │   │
│  │  [+ New Folder]     Sort: [Most Recent ▼]      12 clips saved      │   │
│  │                                                                     │   │
│  │  ┌─ 📁 Funny Food Moments (5 clips) ───────────────────────────┐   │   │
│  │  │                                                              │   │   │
│  │  │  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐       │   │   │
│  │  │  │ [thumb]  │ │ [thumb]  │ │ [thumb]  │ │ [thumb]  │  ...  │   │   │
│  │  │  │ 2.8s     │ │ 4.1s     │ │ 3.2s     │ │ 5.0s     │       │   │   │
│  │  │  │ [✓] [✕]  │ │ [✓] [✕]  │ │ [✓] [✕]  │ │ [✓] [✕]  │       │   │   │
│  │  │  └──────────┘ └──────────┘ └──────────┘ └──────────┘       │   │   │
│  │  │                                                              │   │   │
│  │  │  [Select All]              [Add Selected to Ghost Editor]   │   │   │
│  │  └──────────────────────────────────────────────────────────────┘   │   │
│  │                                                                     │   │
│  │  ┌─ 📁 Unsorted (7 clips) ─────────────────────────────────────┐   │   │
│  │  │  ...                                                         │   │   │
│  │  └──────────────────────────────────────────────────────────────┘   │   │
│  │                                                                     │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                            │
└────────────────────────────────────────────────────────────────────────────┘
```

### 7.9 Admin Panel (`/admin`) - Owner Only

God Mode dashboard for troubleshooting and monitoring. Only accessible by account owner.

```
┌────────────────────────────────────────────────────────────────────────────┐
│ 🎬 Infinite Cinema - ADMIN                              [👤 Admin ▼]      │
├────────────────────────────────────────────────────────────────────────────┤
│                                                                            │
│  ┌─ System Stats ─────────────────────────────────────────────────────┐   │
│  │  Users: 47    Videos: 1,234    Atoms: 892k    Storage: 2.3TB       │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                            │
│  ┌─ Live Processing Logs ─────────────────────────────────────────────┐   │
│  │                                                     [Clear] [Pause] │   │
│  │  ─────────────────────────────────────────────────────────────────  │   │
│  │  14:23:45 [INFO]  [video_abc123] Starting transcription...         │   │
│  │  14:23:47 [INFO]  [ElevenLabs] Scribe request sent                 │   │
│  │  14:24:12 [INFO]  [ElevenLabs] Transcript received (2,340 words)   │   │
│  │  14:24:13 [INFO]  [video_abc123] Starting segmentation...          │   │
│  │  14:24:15 [INFO]  [Gemini] Segmentation request sent               │   │
│  │  14:24:28 [INFO]  [Gemini] 8 narrative blocks identified           │   │
│  │  14:24:29 [INFO]  [video_abc123] Starting atomization...           │   │
│  │  14:24:31 [WARN]  [Gemini] Rate limit approaching (58/60 RPM)      │   │
│  │  ─────────────────────────────────────────────────────────────────  │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                            │
│  ┌─ Pipeline Debugger ────────────────────────────────────────────────┐   │
│  │                                                                     │   │
│  │  Video ID: [________________________] [Load]                        │   │
│  │                                                                     │   │
│  │  ┌─ video_abc123 ──────────────────────────────────────────────┐   │   │
│  │  │  Status: ATOMIZING                                           │   │   │
│  │  │  ─────────────────────────────────────────────────────────── │   │   │
│  │  │  ✓ Upload          14:20:00   2.4GB                          │   │   │
│  │  │  ✓ Proxy Gen       14:21:30   480p @ 245MB                   │   │   │
│  │  │  ✓ Transcribe      14:24:12   2,340 words                    │   │   │
│  │  │  ✓ Segment         14:24:28   8 blocks                       │   │   │
│  │  │  ⟳ Atomize         14:24:29   Block 3/8...                   │   │   │
│  │  │  ○ Safety Audit    --                                        │   │   │
│  │  │  ○ Embed           --                                        │   │   │
│  │  │  ─────────────────────────────────────────────────────────── │   │   │
│  │  │  [View Raw Transcript] [View Gemini Response] [Re-run Step]  │   │   │
│  │  └──────────────────────────────────────────────────────────────┘   │   │
│  │                                                                     │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                            │
│  ┌─ User Management ──────────────────────────────────────────────────┐   │
│  │                                                                     │   │
│  │  User: [Search...              ▼]                                   │   │
│  │                                                                     │   │
│  │  user@example.com                                                   │   │
│  │  Videos: 45 | Atoms: 23k | Storage: 156GB | AI Cost: $12.40/mo     │   │
│  │                                                                     │   │
│  │  [Login As User]  [View Videos]  [Usage Report]                    │   │
│  │                                                                     │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                            │
│  ┌─ Cost Tracking ────────────────────────────────────────────────────┐   │
│  │                                                                     │   │
│  │  This Month: $234.50                         [Export CSV]          │   │
│  │                                                                     │   │
│  │  ElevenLabs:  $89.20  (1,240 minutes transcribed)                  │   │
│  │  Gemini Pro:  $67.30  (2.1M tokens)                                │   │
│  │  Gemini Flash: $12.00 (890k tokens - safety audits)                │   │
│  │  OpenAI:      $45.00  (892k embeddings)                            │   │
│  │  S3 Storage:  $21.00  (2.3TB Glacier)                              │   │
│  │                                                                     │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                            │
└────────────────────────────────────────────────────────────────────────────┘
```

### 7.10 Onboarding Wizard (First-Run Modal)

Shown after first video processes, NOT before first upload.

**Flow:**
1. User signs up → Redirect to dashboard
2. User uploads first video → Processing begins
3. After first video is READY → Show onboarding modal

```
┌────────────────────────────────────────────────────────────────────────────┐
│                                                                            │
│  ┌─ Welcome to Infinite Cinema! ──────────────────────────────────────┐   │
│  │                                                                     │   │
│  │  We found some faces in your first video!                          │   │
│  │  Help us recognize them in future uploads.                         │   │
│  │                                                                     │   │
│  │  ┌───────────┐  ┌───────────┐  ┌───────────┐                       │   │
│  │  │  [face]   │  │  [face]   │  │  [face]   │                       │   │
│  │  │           │  │           │  │           │                       │   │
│  │  │ Speaker 1 │  │ Speaker 2 │  │ Unknown   │                       │   │
│  │  └───────────┘  └───────────┘  └───────────┘                       │   │
│  │                                                                     │   │
│  │  Name: [Kara_________]  [Nate_________]  [Skip________]            │   │
│  │                                                                     │   │
│  │  ─────────────────────────────────────────────────────────────     │   │
│  │                                                                     │   │
│  │  You can always add more people in Settings → Cast List            │   │
│  │                                                                     │   │
│  │                                    [Skip for Now]  [Save & Continue]│   │
│  │                                                                     │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                            │
└────────────────────────────────────────────────────────────────────────────┘
```

### 7.11 Updated Page Structure

```
/                      → Landing page (redirect to /dashboard if authenticated)
/auth/login            → Login page
/auth/signup           → Registration page
/auth/reset-password   → Password reset
/dashboard             → Main dashboard with video library
/upload                → Bulk upload interface
/videos/:id            → Single video detail view (timeline of atoms)
/search                → Advanced search interface
/clips                 → Saved clips (bookmarks from search)
/editor                → Ghost Editor (assemble clips for export)
/entities              → Entity management (Cast List)
/settings              → User settings
/feedback              → Feature requests (submit/vote)
/admin                 → God Mode (owner account only)
```

### 7.13 Feature Request System (`/feedback`)

Simple system for users to submit and vote on feature requests.

```
┌────────────────────────────────────────────────────────────────────────────┐
│ 🎬 Infinite Cinema        [Search...        🔍]     [👤 Account ▼]        │
├────────────────────────────────────────────────────────────────────────────┤
│                                                                            │
│  ┌─ Feature Requests ───────────────────────────────────────────────────┐  │
│  │                                                                       │  │
│  │  [+ Submit New Request]                    Sort: [Most Votes ▼]      │  │
│  │                                                                       │  │
│  │  ┌─────────────────────────────────────────────────────────────────┐ │  │
│  │  │ ▲  Direct TikTok posting                          Status: 🟡    │ │  │
│  │  │ 47 Would be great to post directly without downloading          │ │  │
│  │  │ ▼                                                  12 comments  │ │  │
│  │  └─────────────────────────────────────────────────────────────────┘ │  │
│  │                                                                       │  │
│  │  ┌─────────────────────────────────────────────────────────────────┐ │  │
│  │  │ ▲  Background music library                       Status: 🟢    │ │  │
│  │  │ 32 Add royalty-free music to clips                In Progress   │ │  │
│  │  │ ▼                                                  8 comments   │ │  │
│  │  └─────────────────────────────────────────────────────────────────┘ │  │
│  │                                                                       │  │
│  │  ┌─────────────────────────────────────────────────────────────────┐ │  │
│  │  │ ▲  Animated caption styles                        Status: ⚪    │ │  │
│  │  │ 28 More TikTok-style caption animations                         │ │  │
│  │  │ ▼                                                  5 comments   │ │  │
│  │  └─────────────────────────────────────────────────────────────────┘ │  │
│  │                                                                       │  │
│  └───────────────────────────────────────────────────────────────────────┘  │
│                                                                            │
└────────────────────────────────────────────────────────────────────────────┘
```

**Status Indicators:**
- ⚪ Submitted (under review)
- 🟡 Planned (on roadmap)
- 🟢 In Progress
- ✅ Shipped

### 7.14 Processing Time Estimates

Show processing ETA on upload and in video detail view.

```typescript
// Estimation formula (calibrate based on actual data)
export function estimateProcessingTime(videoDurationSeconds: number): {
  estimatedMinutes: number;
  range: { min: number; max: number };
} {
  // Base: ~30% of video duration for full pipeline
  const baseMinutes = (videoDurationSeconds / 60) * 0.3;

  // Add fixed overhead for API calls
  const overhead = 2; // minutes

  const estimated = Math.ceil(baseMinutes + overhead);

  return {
    estimatedMinutes: estimated,
    range: {
      min: Math.ceil(estimated * 0.7),
      max: Math.ceil(estimated * 1.5),
    },
  };
}

// Display: "Estimated processing time: 10-20 minutes"
```

**Show in:**
- Upload confirmation screen
- Video detail page (while processing)
- Processing queue in dashboard

### 7.15 Export Options: Captions & Aspect Ratio

Enhanced export dialog with caption burn-in and aspect ratio selection.

```
┌─ Export Compilation ─────────────────────────────────────────────────────┐
│                                                                           │
│  Output Settings                                                          │
│  ─────────────────────────────────────────────────────────────────────   │
│                                                                           │
│  Quality:     [1080p (Original) ▼]                                        │
│                                                                           │
│  Aspect Ratio:                                                            │
│  ┌─────────┐  ┌─────────┐  ┌─────────┐                                   │
│  │         │  │  ┌───┐  │  │ ┌─────┐ │                                   │
│  │  16:9   │  │  │9:16│  │  │ │ 1:1│ │                                   │
│  │Landscape│  │  │    │  │  │ └─────┘ │                                   │
│  │         │  │  └───┘  │  │  Square  │                                   │
│  └─────────┘  └─────────┘  └─────────┘                                   │
│   [Default]    [TikTok]     [Instagram]                                   │
│                                                                           │
│  ─────────────────────────────────────────────────────────────────────   │
│                                                                           │
│  [x] Include captions                                                     │
│      Style: [Bold White ▼]                                                │
│      Position: [Bottom ▼]                                                 │
│                                                                           │
│      Preview:                                                             │
│      ┌─────────────────────────────────────────────────────────────────┐ │
│      │                                                                   │ │
│      │                        [Video Frame]                              │ │
│      │                                                                   │ │
│      │  ┌───────────────────────────────────────────────────────────┐   │ │
│      │  │           "Okay, here goes nothing... yum!"               │   │ │
│      │  └───────────────────────────────────────────────────────────┘   │ │
│      └─────────────────────────────────────────────────────────────────┘ │
│                                                                           │
│  ─────────────────────────────────────────────────────────────────────   │
│                                                                           │
│                                    [Cancel]  [Export Compilation]         │
│                                                                           │
└───────────────────────────────────────────────────────────────────────────┘
```

#### Caption Styles

```typescript
export const CAPTION_STYLES = {
  BOLD_WHITE: {
    fontFamily: 'Inter',
    fontSize: 48,
    fontWeight: 800,
    color: '#FFFFFF',
    stroke: '#000000',
    strokeWidth: 2,
    background: 'none',
  },
  BOXED: {
    fontFamily: 'Inter',
    fontSize: 42,
    fontWeight: 600,
    color: '#FFFFFF',
    background: 'rgba(0, 0, 0, 0.75)',
    padding: 8,
    borderRadius: 4,
  },
  TIKTOK_ANIMATED: {
    fontFamily: 'Montserrat',
    fontSize: 52,
    fontWeight: 900,
    color: '#FFFFFF',
    stroke: '#000000',
    strokeWidth: 3,
    wordHighlight: true,  // Highlight current word
    animation: 'pop',     // Words pop in as spoken
  },
  MINIMAL: {
    fontFamily: 'Inter',
    fontSize: 36,
    fontWeight: 400,
    color: '#FFFFFF',
    opacity: 0.9,
  },
};
```

#### 9:16 Smart Reframe

For vertical exports, the system analyzes each clip to determine optimal crop position:

```typescript
interface ReframeSettings {
  aspectRatio: '16:9' | '9:16' | '1:1';
  reframeMode: 'center' | 'smart' | 'manual';
}

// Smart reframe uses face detection to keep subjects in frame
// Falls back to center crop if no faces detected
// User can override with manual position slider per clip
```

**Ghost Editor 9:16 Preview:**

When 9:16 is selected, show vertical preview with adjustable crop:

```
┌─ Clip Preview (9:16) ─────────────────────────────────────┐
│                                                           │
│    ┌───────────────────────────────────────────────┐     │
│    │      ║                         ║              │     │
│    │      ║   [Visible in 9:16]     ║              │     │
│    │      ║                         ║              │     │
│    │      ║      ┌─────────┐        ║              │     │
│    │      ║      │  Kara   │        ║              │     │
│    │      ║      └─────────┘        ║              │     │
│    │      ║                         ║              │     │
│    └──────╨─────────────────────────╨──────────────┘     │
│                                                           │
│    Crop Position: [◄──────●────────────────────────►]    │
│                          ↑                                │
│                     Auto (Face)                           │
│                                                           │
│    [Use for all clips]  [Reset to Auto]                  │
│                                                           │
└───────────────────────────────────────────────────────────┘
```

### 7.12 UI Implementation Guidelines

#### Design System
- **Component Library**: Shadcn/ui for all components
- **Theme**: Dark mode first (CSS variables for theming)
- **Accent Color**: Teal (`#14b8a6`) for primary actions
- **Font**: Inter for UI, JetBrains Mono for code/technical data

#### Key Component Patterns

| Component | Library/Pattern | Notes |
|-----------|-----------------|-------|
| Search Results | Masonry grid | GIF preview on hover |
| Video Cards | Shadcn Card | Show 2-3 metadata badges, thought_signature as tooltip |
| Data Tables | Shadcn DataTable | Sorting/filtering for Library view |
| Real-time Logs | Supabase Realtime | Subscribe to `system_logs` table |
| Trim Slider | Custom dual-handle | Highlight "core" region, allow drag within buffer |
| Admin Masquerade | Supabase service role | Query as any user for debugging |

#### State Management
- **Server State**: TanStack Query (React Query)
- **Client State**: Zustand for Ghost Editor clip selections
- **URL State**: nuqs for search filters (shareable URLs)

#### Performance
- Lazy load video thumbnails below fold
- Use Intersection Observer for infinite scroll
- Debounce search input (300ms)
- Load proxy video segments on-demand for trim preview

#### Search Result Card Badges

```tsx
// Visible badges (max 2-3 per card to avoid clutter)
<Badge variant="emotion">{atom.emotional_valence}</Badge>  // "positive"
<Badge variant="camera">{atom.shot_type}</Badge>          // "Close Up"
<Badge variant="entity">{atom.subject_entity}</Badge>     // "Kara"

// On hover tooltip: full thought_signature, safety score if flagged
```

---

## 8. AI Pipeline Specifications

> **NOTE**: Exact API configurations and prompt templates are in:
> - [`docs/02_AI_PROMPTS.md`](docs/02_AI_PROMPTS.md) - Gemini prompts (use as constants)
> - [`docs/03_API_SPECS.md`](docs/03_API_SPECS.md) - ElevenLabs, Gemini, OpenAI API specs

### 8.1 Transcription Pipeline (ElevenLabs Scribe v2)

#### Input Preparation
```typescript
interface ScribeInput {
  audioUrl: string;         // URL to proxy video (audio extracted)
  languageCode: 'en';
  enableSpeakerDiarization: true;
  speakerCount: number;     // Estimated from Cast List
  vocabulary: string[];     // Names from Cast List for better recognition
}
```

#### Output Processing
```typescript
interface ScribeOutput {
  transcript: {
    text: string;
    confidence: number;
  };
  words: Array<{
    word: string;
    start: number;
    end: number;
    confidence: number;
    speaker: string;
  }>;
  speakers: Array<{
    id: string;
    label: string;  // Mapped to Cast List if possible
  }>;
}

// Post-processing: Map speaker IDs to known entities
function mapSpeakersToEntities(
  scribeOutput: ScribeOutput,
  castList: Entity[]
): TranscriptWithEntities
```

### 8.2 Visual Analysis Pipeline (Gemini 3 Pro Preview)

#### Analysis Prompt Structure
```typescript
const ANALYSIS_PROMPT = `
You are analyzing a video for a content archive system. Your task is to extract
structured information that will enable semantic search.

## Video Context
- Title: {title}
- Duration: {duration}
- Transcript: {transcript}
- Known Entities: {entities}

## Your Tasks

### Task 1: Narrative Blocks
Break the video into logical scenes/segments. For each block provide:
- Title (brief, descriptive)
- Description (1-2 sentences)
- Start/end timestamps (in seconds)
- Themes (array of keywords)
- Overall mood

### Task 2: Atoms (Searchable Moments)
Extract specific, searchable moments. For each atom provide:
- Subject (who/what is doing the action - link to entity if known)
- Action (verb describing what's happening)
- Object (what the action is directed at - link to entity if applicable)
- Subtext (your interpretation of the underlying meaning/emotion)
- Emotion (primary emotion displayed)
- Emotion intensity (0.0-1.0)
- Camera type (close_up, medium, wide, extreme_wide)
- Camera movement (static, pan, tilt, tracking, handheld, drone)
- Exact timestamps (start/end in seconds, be precise)
- Relevant transcript excerpt

### Task 3: New Entities
Identify any people, places, or concepts mentioned that are NOT in the known
entities list. Suggest:
- Name
- Type (person, place, concept, object, event)
- Any attributes you can infer

## Output Format
Return valid JSON matching this schema:
{
  "narrativeBlocks": [...],
  "atoms": [...],
  "newEntities": [...]
}

Be thorough - aim for 1-3 atoms per minute of video content.
`;
```

#### Rate Limiting & Batching
```typescript
interface ProcessingConfig {
  maxConcurrentVideos: 3;
  geminiRateLimitRPM: 60;
  batchSize: 1;  // Videos per Gemini call
  retryAttempts: 3;
  retryDelayMs: 5000;
}
```

### 8.3 Embedding Generation

```typescript
// Generate embeddings for semantic search
// Using Gemini embeddings or alternative (e.g., text-embedding-3-small)

interface AtomForEmbedding {
  subject: string;
  action: string;
  object: string;
  subtext: string;
  emotion: string;
  transcriptExcerpt: string;
}

function generateAtomText(atom: AtomForEmbedding): string {
  return `${atom.subject} ${atom.action} ${atom.object}. ${atom.subtext}.
          Emotion: ${atom.emotion}. "${atom.transcriptExcerpt}"`;
}

// Store embedding in atoms.embedding column
```

---

## 9. Security & Authentication

### 9.1 Authentication Flow

```
1. User Registration
   - Email + password
   - Email verification required
   - Optional: Google OAuth

2. Login
   - Supabase Auth session
   - JWT tokens (access + refresh)
   - HttpOnly cookies for web

3. Session Management
   - Access token: 1 hour expiry
   - Refresh token: 30 days expiry
   - Auto-refresh on API calls

4. Password Reset
   - Email-based reset link
   - 1 hour expiry
   - One-time use
```

### 9.2 Authorization (Row Level Security)

```sql
-- All tables enforce RLS
-- Users can only access their own data
-- No admin roles in MVP

-- Example policy pattern:
CREATE POLICY "user_isolation" ON table_name
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
```

### 9.3 API Security

```typescript
// All API routes check authentication
import { createRouteHandlerClient } from '@supabase/auth-helpers-nextjs';

export async function GET(request: Request) {
  const supabase = createRouteHandlerClient({ cookies });
  const { data: { session } } = await supabase.auth.getSession();

  if (!session) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Proceed with user_id = session.user.id
}
```

### 9.4 File Upload Security

```typescript
// Validation before upload
const ALLOWED_TYPES = ['video/mp4'];
const MAX_FILE_SIZE = 10 * 1024 * 1024 * 1024; // 10GB

function validateUpload(file: File): ValidationResult {
  if (!ALLOWED_TYPES.includes(file.type)) {
    return { valid: false, error: 'Only MP4 files are allowed' };
  }
  if (file.size > MAX_FILE_SIZE) {
    return { valid: false, error: 'File exceeds 10GB limit' };
  }
  return { valid: true };
}

// Supabase Storage policies
// Only authenticated users can upload to their folder
// Path pattern: {user_id}/videos/{filename}
```

---

## 10. Performance Requirements

### 10.1 Response Time Targets

| Operation | Target (P95) | Max Acceptable |
|-----------|--------------|----------------|
| Page load | 1.5s | 3s |
| Search query | 500ms | 2s |
| Video thumbnail | 200ms | 500ms |
| Upload initiation | 500ms | 1s |
| Clip export (start) | 1s | 3s |

### 10.2 Throughput Targets

| Operation | Target |
|-----------|--------|
| Concurrent uploads | 10 per user |
| Videos processed/hour | 10 |
| Search queries/second | 50 |
| Concurrent users | 100 |

### 10.3 Storage Estimates

```
Per video (1 hour, 1080p):
- Master (1080p): ~4-6 GB
- Master (720p): ~2-3 GB
- Proxy (480p): ~500 MB
- Thumbnail: ~50 KB
- Transcript: ~50 KB
- Atoms (JSON): ~100 KB
- Embeddings: ~50 KB

Total per video (1080p): ~5-7 GB

For 500 videos (assuming mix of 1080p/720p):
- Hot storage (proxies): ~250 GB
- Cold storage (masters): ~2-3 TB
- Database: ~1 GB
```

### 10.4 Caching Strategy

```typescript
// Client-side
- React Query for API responses
- 5 minute stale time for video lists
- Infinite stale time for static entities

// Server-side
- Supabase connection pooling
- Edge function caching for frequent queries

// CDN
- Thumbnails cached at edge
- Proxy videos cached on access
```

---

## 11. Implementation Phases

### Phase 1: Foundation (MVP) - Current Focus
**Goal**: Working upload and metadata capture system

#### Deliverables:
1. ✅ Project setup (Next.js 14, Supabase)
2. ✅ Database schema implementation
3. 🔲 Authentication system (signup, login, logout)
4. 🔲 Basic dashboard UI
5. 🔲 Single video upload with metadata
6. 🔲 Bulk upload interface
7. 🔲 Video library browser
8. 🔲 Basic entity management (Cast List)

#### Acceptance Criteria:
- User can create account and log in
- User can upload MP4 with YouTube URL, Channel ID, Publish Date
- User can bulk upload up to 50 files
- User can view list of uploaded videos
- User can create/edit entities in Cast List
- Files stored in Supabase Storage

### Phase 2: Processing Pipeline
**Goal**: Automated transcription and AI analysis

#### Deliverables:
1. 🔲 Proxy generation (FFmpeg integration)
2. 🔲 ElevenLabs Scribe integration
3. 🔲 Gemini 3 Pro Preview integration
4. 🔲 Processing queue management
5. 🔲 Status tracking UI
6. 🔲 Atom extraction and storage

#### Acceptance Criteria:
- Uploaded videos automatically generate 480p proxy
- Transcription runs automatically after proxy ready
- AI analysis extracts narrative blocks and atoms
- User sees real-time processing status
- Atoms stored with embeddings

### Phase 3: Search & Discovery
**Goal**: Semantic search functionality

#### Deliverables:
1. 🔲 Vector similarity search
2. 🔲 Natural language query processing
3. 🔲 Faceted filtering
4. 🔲 Search results UI
5. 🔲 Preview playback
6. 🔲 Search suggestions

#### Acceptance Criteria:
- User can search with natural language
- Results ranked by relevance
- Filters work (entity, emotion, camera, date)
- Preview plays correct segment
- Search completes in < 500ms

### Phase 4: Export & Polish
**Goal**: Clip export and UX refinement

#### Deliverables:
1. 🔲 Conform engine (master extraction)
2. 🔲 Export queue management
3. 🔲 Download interface
4. 🔲 Batch export
5. 🔲 UI polish and optimization
6. 🔲 Error handling improvements

#### Acceptance Criteria:
- User can export clips in original quality
- Multiple clips can be queued
- Download links generated correctly
- UI is polished and responsive

---

## 12. Technical Dependencies

### Core Framework
```json
{
  "next": "^14.0.0",
  "react": "^18.2.0",
  "typescript": "^5.0.0"
}
```

### Database & Auth
```json
{
  "@supabase/supabase-js": "^2.38.0",
  "@supabase/auth-helpers-nextjs": "^0.8.0",
  "@supabase/ssr": "^0.1.0"
}
```

### UI Components
```json
{
  "tailwindcss": "^3.3.0",
  "@radix-ui/react-*": "latest",
  "class-variance-authority": "^0.7.0",
  "clsx": "^2.0.0",
  "lucide-react": "^0.294.0"
}
```

### State & Data Fetching
```json
{
  "@tanstack/react-query": "^5.0.0",
  "zustand": "^4.4.0"
}
```

### File Handling
```json
{
  "react-dropzone": "^14.2.0",
  "papaparse": "^5.4.0"
}
```

### Video Processing (Server-side)
```json
{
  "fluent-ffmpeg": "^2.1.0",
  "@ffmpeg/ffmpeg": "^0.12.0"
}
```

### AI Services
```json
{
  "@google/generative-ai": "^0.1.0"
}
```

### Development
```json
{
  "eslint": "^8.0.0",
  "prettier": "^3.0.0",
  "vitest": "^1.0.0",
  "playwright": "^1.40.0"
}
```

---

## Appendix A: Environment Variables

```bash
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...

# AI Services
GOOGLE_AI_API_KEY=AIza...
ELEVENLABS_API_KEY=sk_...

# Storage (if using external cold storage)
AWS_ACCESS_KEY_ID=AKIA...
AWS_SECRET_ACCESS_KEY=...
AWS_S3_BUCKET=infinite-cinema-masters
AWS_REGION=us-east-1

# Application
NEXT_PUBLIC_APP_URL=http://localhost:3000
NODE_ENV=development
```

---

## Appendix B: File Structure

```
infinite-cinema/
├── app/
│   ├── (auth)/
│   │   ├── login/
│   │   │   └── page.tsx
│   │   ├── signup/
│   │   │   └── page.tsx
│   │   └── reset-password/
│   │       └── page.tsx
│   ├── (dashboard)/
│   │   ├── dashboard/
│   │   │   └── page.tsx
│   │   ├── upload/
│   │   │   └── page.tsx
│   │   ├── videos/
│   │   │   ├── [id]/
│   │   │   │   └── page.tsx
│   │   │   └── page.tsx
│   │   ├── search/
│   │   │   └── page.tsx
│   │   ├── entities/
│   │   │   └── page.tsx
│   │   └── settings/
│   │       └── page.tsx
│   ├── api/
│   │   ├── auth/
│   │   │   └── [...nextauth]/
│   │   ├── videos/
│   │   │   ├── route.ts
│   │   │   ├── [id]/
│   │   │   │   └── route.ts
│   │   │   └── batch-upload/
│   │   │       └── route.ts
│   │   ├── entities/
│   │   │   └── route.ts
│   │   ├── search/
│   │   │   └── route.ts
│   │   ├── process/
│   │   │   └── [videoId]/
│   │   │       └── route.ts
│   │   └── export/
│   │       └── route.ts
│   ├── layout.tsx
│   └── page.tsx
├── components/
│   ├── ui/                    # shadcn/ui components
│   ├── auth/
│   │   ├── LoginForm.tsx
│   │   ├── SignupForm.tsx
│   │   └── AuthProvider.tsx
│   ├── dashboard/
│   │   ├── StatsCards.tsx
│   │   ├── RecentVideos.tsx
│   │   └── ProcessingQueue.tsx
│   ├── upload/
│   │   ├── DropZone.tsx
│   │   ├── FileList.tsx
│   │   ├── MetadataForm.tsx
│   │   ├── CSVImport.tsx
│   │   └── UploadProgress.tsx
│   ├── videos/
│   │   ├── VideoCard.tsx
│   │   ├── VideoGrid.tsx
│   │   ├── VideoPlayer.tsx
│   │   └── VideoDetail.tsx
│   ├── search/
│   │   ├── SearchBar.tsx
│   │   ├── FilterPanel.tsx
│   │   ├── SearchResults.tsx
│   │   └── AtomCard.tsx
│   └── entities/
│       ├── EntityList.tsx
│       ├── EntityForm.tsx
│       └── EntityCard.tsx
├── lib/
│   ├── supabase/
│   │   ├── client.ts
│   │   ├── server.ts
│   │   └── middleware.ts
│   ├── ai/
│   │   ├── gemini.ts
│   │   └── elevenlabs.ts
│   ├── processing/
│   │   ├── proxy.ts
│   │   ├── transcription.ts
│   │   ├── analysis.ts
│   │   └── conform.ts
│   ├── hooks/
│   │   ├── useAuth.ts
│   │   ├── useVideos.ts
│   │   ├── useEntities.ts
│   │   ├── useSearch.ts
│   │   └── useUpload.ts
│   ├── utils/
│   │   ├── validation.ts
│   │   ├── formatters.ts
│   │   └── constants.ts
│   └── types/
│       └── index.ts
├── supabase/
│   ├── migrations/
│   │   ├── 001_initial_schema.sql
│   │   ├── 002_rls_policies.sql
│   │   └── 003_functions.sql
│   └── config.toml
├── public/
├── .env.local
├── .env.example
├── next.config.js
├── tailwind.config.js
├── tsconfig.json
├── package.json
├── CLAUDE.md
└── PRD.md
```

---

## Appendix C: API Error Codes

| Code | HTTP Status | Description |
|------|-------------|-------------|
| AUTH_REQUIRED | 401 | Authentication required |
| AUTH_INVALID | 401 | Invalid credentials |
| AUTH_EXPIRED | 401 | Session expired |
| FORBIDDEN | 403 | Access denied |
| NOT_FOUND | 404 | Resource not found |
| VALIDATION_ERROR | 400 | Invalid request data |
| FILE_TOO_LARGE | 413 | File exceeds size limit |
| FILE_TYPE_INVALID | 415 | Unsupported file type |
| QUOTA_EXCEEDED | 429 | Rate limit exceeded |
| PROCESSING_FAILED | 500 | AI processing error |
| STORAGE_ERROR | 500 | File storage error |
| INTERNAL_ERROR | 500 | Unexpected server error |

---

## Appendix D: Glossary

| Term | Definition |
|------|------------|
| **Atom** | The smallest searchable unit - a specific moment with subject, action, object, and metadata |
| **Cast List** | User-defined list of known entities (people, places, concepts) |
| **Cold Storage** | Low-cost storage for master files that are rarely accessed |
| **Conform** | Process of extracting a clip from the master file using timestamps from proxy analysis |
| **Entity** | A person, place, concept, object, or event tracked across videos |
| **Entity Grounding** | Linking transcript mentions and visual detections to known entities |
| **Hot Storage** | Fast-access storage for proxies and frequently used files |
| **Knowledge Graph** | The network of entities and their relationships across all videos |
| **Master** | Original high-quality (e.g., 1080p/720p) video file |
| **Narrative Block** | A logical scene or segment within a video |
| **Proxy** | Low-resolution (480p) version of video used for AI processing |
| **Semantic Search** | Search that understands meaning and context, not just keywords |
| **Subtext** | AI interpretation of the underlying meaning beyond literal actions |

---

*Document Version: 1.0*
*Last Updated: January 2025*
*Status: Ready for Implementation*
