# Infinite Cinema - Project Intelligence

## Credentials
**Supabase Admin Panel Login:**
- Email: brian.maucere+test1@gmail.com
- Password: testtest

## 🚨 CRITICAL: USER PREFERENCE
**Brian prefers direct action over instructions. DO NOT ask the user to run commands in terminal/PowerShell/CMD. Use the Bash tool directly to execute commands yourself. This applies to:**
- Running diagnostic scripts
- Checking database queries
- Testing code
- Running builds/lints/type checks
- Any other terminal operations

**Exception**: Only ask the user if a command requires user input or confirmation for destructive operations.

## Project Overview
Infinite Cinema is a video content management and AI-powered search system that transforms large video libraries into searchable, intelligent databases capable of automated content creation.

**Core Concept**: The system acts as a "Super-Intelligent Librarian" that watches, listens to, and catalogs every moment of video content, enabling natural language searches like "find a funny moment where Kara eats weird food."

## Tech Stack
- **Frontend**: Next.js 14 (App Router), TypeScript, Tailwind CSS, shadcn/ui
- **Backend**: Supabase (PostgreSQL, Auth, Edge Functions)
- **AI Services**:
  - Google Gemini 3 Pro Preview (video analysis, atomization)
  - ElevenLabs Scribe v2 (transcription with speaker diarization)
  - OpenAI text-embedding-3-small (1536-dim vectors for search)
- **Video Processing**: FFmpeg (proxy generation, clip extraction)
- **Storage**:
  - AWS S3 Glacier Instant Retrieval (masters - cold storage)
  - Supabase Storage (proxies, thumbnails - hot storage)

## Key Documentation

**ALWAYS READ THESE FILES BEFORE IMPLEMENTATION:**

| File | Purpose | When to Reference |
|------|---------|-------------------|
| `docs/01_DATABASE_SCHEMA.md` | Exact SQL schema | Creating tables, writing queries |
| `docs/02_AI_PROMPTS.md` | Gemini prompt templates | AI pipeline implementation |
| `docs/03_API_SPECS.md` | External API configurations | Integrating services |
| `docs/04_INFRA_SETUP.md` | Infrastructure setup guide | Environment setup |
| `PRD.md` | Full product requirements | Understanding features |

## Key Concepts

### Proxy Workflow
- Master files (1080p/720p) stored in S3 Glacier, rarely accessed
- Proxy files (480p) generated via FFmpeg for AI processing
- "Conforming" = extracting clips from master using proxy-derived timestamps
- **FFmpeg command**: `ffmpeg -i input.mp4 -vf scale=-2:480 -c:v libx264 -crf 23 -preset fast -c:a aac -b:a 128k proxy.mp4`

### Entity Grounding
- All people, places, concepts tracked in ENTITIES table
- Cast List = user-defined known entities injected into transcription
- Prevents duplicate entries (one "Kara" across all videos)
- ElevenLabs `keyterms` parameter enables better speaker recognition

### Atoms
- Smallest searchable unit: Subject → Action → Object
- Include "Thought Signature" (psychological subtext analysis)
- Include `emotional_valence` (positive/negative/neutral/mixed) for sentiment queries
- Store 1536-dimension embeddings for vector search
- Target: 1-3 atoms per minute of video
- Include safety fields for copyright/brand detection
- Support user corrections (verify/update atom data)

### Narrative Blocks
- Videos segmented into scenes (30s - 5 min each)
- Semantic labels: "Introduction", "Conflict", "Resolution"
- Help organize atoms and provide context

## Database Quick Reference

```
entities          - Cast List (people, places, concepts)
videos            - Source files with YouTube metadata
video_entities    - Junction: which entities appear in which videos
narrative_blocks  - Scene segmentation
atoms             - Searchable moments with embeddings
transcripts       - Full transcript with speaker segments
upload_batches    - Bulk upload tracking
```

### Safety Agent
- Runs after atomization using Gemini Flash (cost-effective)
- Detects copyright music (foreground vs background)
- Detects visible brand logos/trademarks
- Assigns `safety_score` (0.0-1.0) for monetization guidance
- Sets `copyright_flag` and `brand_flag` with reasons

### Atomization Quality Validation (Added P8)
- **Timestamp Validation**: Rejects atoms with timestamps outside clip duration
- **Transcript Alignment**: Spot-checks that atom excerpts match transcript at expected times
- **Block Coverage**: Flags empty blocks or unusual atom density (<0.5 or >5 atoms/min)
- **Quality Score**: 0-1 score per video, threshold 70% to pass
- **Prompt Improvement**: Only tells Gemini clip duration (not absolute times) to prevent confusion
- Console logs quality report during processing for bulk upload monitoring

### User Corrections
- Users can verify/correct AI-generated atom data
- Simple field update approach (no audit log)
- Tracks: `is_user_verified`, `corrected_at`, `corrected_by`

## Processing Pipeline

```
1. UPLOAD → User uploads MP4 + YouTube metadata
2. STORAGE → Master to S3 Glacier Instant Retrieval
3. MP3 CONVERSION → Convert to MP3 for transcription (90% size reduction)
4. TRANSCRIBE → ElevenLabs Scribe v2 with Cast List injection
5. SEGMENT → Gemini text-only analysis (no video upload)
6. ATOMIZE → Gemini extracts Atoms with Thought Signatures
7. SAFETY → Gemini Flash audits for copyright/brand issues
8. EMBED → OpenAI generates search embeddings
9. INDEX → Store everything in PostgreSQL
10. SEARCHABLE → Video ready for semantic queries
```

## Video Playback Architecture

**Master Storage**: S3 Glacier Instant Retrieval (cold storage, rarely accessed)
**Proxy Generation**: NOT IMPLEMENTED - `supabase_proxy_path` is null

### Clip Preview Strategy (Updated 2026-01-26)
**S3 Clip Extraction** (Primary - Used by Search):
- `/api/clips/preview/[atomId]` extracts clip segment from S3 master
- FFmpeg extracts exact timestamps +5s before, +10s after for buffer
- Clip is cached locally in `tmp/previews/` for subsequent requests
- Returns standalone MP4 file (not streaming from full video)

**Full Video Proxy** (For editor/timeline):
- `/api/videos/[id]/proxy` streams full master from S3
- Use `#t={seconds}` fragment for seeking (browser hint only)

**Important**: Do NOT use YouTube embeds for clip previews - they can't guarantee frame-accurate seeking

### Clip Editing Workflow
1. **Preview**: S3 streaming with buffer (+5s before, +10s after)
2. **Save for editing**: Clip saved with buffer included
3. **Ghost Editor**: Trim handles allow fine-tuning within buffered range
4. **Export**: Final clip with captions, aspect ratio conversion

**Buffer Rationale**:
- +5s before: Minimal lead-in context (user sees moment start quickly)
- +10s after: Extra tail for clean editing cuts
- User sees exact clip bounds in preview, can save immediately or adjust

**Timestamp Accuracy**: ElevenLabs transcription timestamps are single source of truth. Atom timestamps are adjusted by block start_time offset to ensure absolute accuracy within full video.

## Environment Variables Required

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

# Application
NEXT_PUBLIC_APP_URL=
NODE_ENV=
```

## Development Commands

```bash
npm run dev          # Start development server
npm run build        # Production build
npm run lint         # Run ESLint
npm run test         # Run tests
```

## File Structure

```
infinite-cinema/
├── app/                    # Next.js App Router pages
│   ├── (auth)/            # Auth routes (login, signup)
│   ├── (dashboard)/       # Protected routes
│   │   ├── dashboard/    # Dashboard home
│   │   ├── upload/       # Video upload
│   │   ├── library/      # Video library browser (renamed from /videos)
│   │   ├── search/       # Semantic search
│   │   ├── saved/        # Saved clips (renamed from /clips)
│   │   ├── entities/     # Cast List management
│   │   ├── videos/[id]/  # Video detail page
│   │   ├── admin/        # Admin panel
│   │   └── settings/     # User settings
│   └── api/               # API routes
│       ├── videos/[id]/proxy/  # S3 video streaming endpoint
│       ├── search-simple/      # Keyword-based search
│       ├── clips/              # Saved clips API
│       └── ...
├── components/            # React components
│   ├── ui/               # shadcn/ui base components
│   └── [feature]/        # Feature-specific components
├── lib/                   # Shared utilities
│   ├── supabase/         # Supabase client config
│   ├── ai/               # AI service integrations
│   ├── processing/       # Video processing logic
│   ├── hooks/            # React hooks
│   └── types/            # TypeScript types
├── docs/                  # Specification documents
│   ├── 01_DATABASE_SCHEMA.md
│   ├── 02_AI_PROMPTS.md
│   ├── 03_API_SPECS.md
│   └── 04_INFRA_SETUP.md
├── supabase/             # Supabase migrations
└── public/               # Static assets
```

## Implementation Phases

### Phase 1-7: Foundation through Search ✅
- [x] Project setup (Next.js 14, Supabase)
- [x] Database schema implementation
- [x] Authentication system
- [x] Basic dashboard UI
- [x] Single/bulk video upload with metadata
- [x] Entity management (Cast List)
- [x] ElevenLabs Scribe integration
- [x] Gemini 3 Pro Preview integration
- [x] Atom extraction and storage
- [x] Vector similarity search
- [x] Natural language query processing
- [x] Search results UI

### Phase 8: Multi-Clip Project Editor ✅ (Completed 2026-01-26)
- [x] Project creation and management
- [x] Clip saving from search results
- [x] Timeline editor with drag-and-drop reordering
- [x] Visual timeline component (horizontal layout)
- [x] Aspect ratio preview (16:9, 9:16, 1:1) with CSS cropping
- [x] Caption controls (font, size, position)
- [x] S3 clip preview extraction with buffering
- [x] **Critical Fix**: Atomization timestamp validation
- [x] **Critical Fix**: Gemini prompt improvement to prevent timestamp confusion
- [x] **Quality System**: Atomization quality validation with scoring

### Phase 9: Professional Video Editor (Next)

**Goal**: Build a professional, Clipchamp/DaVinci-style video editor with intelligent automation.

#### Core Editor Features
- [ ] Professional timeline interface
  - Visual clip blocks proportional to duration
  - Trim handles at clip edges for fine-tuning
  - Playhead with click-to-seek and scrubbing
  - Zoom in/out on timeline
  - Snap-to-edge behavior
- [ ] Multi-track support (video + audio tracks)
- [ ] Keyboard shortcuts (J/K/L for playback, I/O for in/out points)

#### Face Tracking Integration (CRITICAL - FILE EXISTS BUT UNUSED)
- [ ] Enable `src/lib/processing/face-tracking.ts` - currently written but never called
- [ ] Call `analyzeVideoForFaces()` when clip is saved or added to project
- [ ] Store `crop_offset_x` and `crop_offset_y` in saved_clips table
- [ ] Pass offsets to FFmpeg crop filter on export
- [ ] Add manual crop offset override in editor UI

**Current State**: Face tracking module is complete (`face-tracking.ts`) and video-export.ts already supports crop offsets, but nothing connects them. The `analyzeVideoForFaces()` function needs to be called somewhere in the clip save flow.

#### Caption System Enhancements
- [ ] Word-level captions using ElevenLabs transcript word data
- [ ] Caption preview in editor (real-time burn-in preview)
- [ ] Multiple caption styles: TikTok bold, YouTube clean, minimal
- [ ] Font customization (family, size, color, position)
- [ ] Per-word timing from transcript `words` array

**Transcript Word Data**: ElevenLabs provides word-level timestamps in `transcripts.speaker_segments[].words[]`:
```typescript
interface TranscriptWord {
  text: string;
  start: number;  // seconds
  end: number;    // seconds
  speaker_id?: string;
}
```

#### Export Pipeline
- [ ] FFmpeg export with:
  - Face-aware aspect ratio conversion (9:16, 1:1, 16:9)
  - Caption burn-in (uses SRT or ASS format)
  - Quality presets (high/medium/low)
  - Progress tracking
- [ ] Export queue with background processing
- [ ] Download manager for completed exports

#### Ghost Editor Improvements
- [ ] Visual indicator showing AI-detected bounds vs buffered range
- [ ] Waveform visualization for audio
- [ ] Frame-accurate scrubbing (thumbnail strip)

#### Existing Code to Leverage
| File | Purpose | Status |
|------|---------|--------|
| `src/lib/processing/face-tracking.ts` | Face detection + crop calculation | Written, UNUSED |
| `src/lib/processing/video-export.ts` | FFmpeg export with crop offsets | Working, needs face data |
| `src/lib/utils/transcript-words.ts` | Word-level caption utilities | May need creation |
| `src/components/project/CaptionControls.tsx` | Caption UI | Basic, needs enhancement |

## Phase 9 Implementation Notes

### Face Tracking Gap Analysis
The face tracking system is **built but disconnected**:

1. **Module exists**: `src/lib/processing/face-tracking.ts`
   - `analyzeVideoForFaces(videoPath, targetAspect)` → Returns `FaceTrackingResult`
   - `getFaceAwareCropFilter(aspectRatio, offsetX, offsetY)` → Returns FFmpeg filter string

2. **Export supports it**: `src/lib/processing/video-export.ts`
   - `ClipSegment` interface has `crop_offset_x` and `crop_offset_y` fields
   - `getAspectRatioFilter()` uses offsets in FFmpeg crop expression
   - `concatenateClips()` passes per-clip offsets

3. **Missing connection**: Nothing calls `analyzeVideoForFaces()` to populate the offsets
   - When a clip is saved, face analysis should run
   - Results should be stored in database (saved_clips or atoms table)
   - Export should read and apply these offsets

**Fix Priority**: Call `analyzeVideoForFaces()` in the clip save API (`/api/clips/POST`) or as a post-save background job.

### Word-Level Caption Implementation
ElevenLabs transcript structure for word timing:
```typescript
// From transcripts.speaker_segments JSON
{
  "segments": [
    {
      "speaker_id": "speaker_1",
      "start": 0.0,
      "end": 5.2,
      "text": "Hello everyone welcome to the show",
      "words": [
        { "text": "Hello", "start": 0.0, "end": 0.4 },
        { "text": "everyone", "start": 0.5, "end": 1.1 },
        // ... etc
      ]
    }
  ]
}
```

Use this for TikTok-style word-by-word highlighting in exports.

## Ghost Editor Buffer Concept

When serving clips for editing, always fetch ±10 seconds beyond the AI-detected timestamp:

```typescript
export const CLIP_BUFFER = {
  BEFORE_SECONDS: 10,
  AFTER_SECONDS: 10,
  MIN_CLIP_DURATION: 0.5,
};

// AI detects moment at 45.2s-48.0s
// Fetch 35.2s-58.0s for editing
// User can trim anywhere within that range
```

This prevents the "90% correct but unusable" problem where clips are perfectly identified but lack context for actual editing.

## Important Implementation Notes

1. **Vector Dimensions**: Always use 1536 for embeddings (OpenAI standard)
2. **Entity Types**: Use UPPERCASE: `PERSON`, `LOCATION`, `OBJECT`, `CONCEPT`
3. **Status Values**: Use UPPERCASE: `UPLOADED`, `PROCESSING`, `READY`, `ERROR`
4. **Timestamps**: Store as FLOAT (seconds with decimal precision)
5. **RLS Policies**: All tables have Row Level Security - users only see their own data
6. **Cast List Injection**: Always pass entity names to ElevenLabs `keyterms` parameter
7. **Thinking Levels**: Use HIGH for atomization, LOW for segmentation/entity resolution
8. **Safety Agent**: Use Gemini Flash (not Pro) for cost-effective safety audits
9. **Emotional Valence**: Classify atoms as `positive`, `negative`, `neutral`, or `mixed`
10. **Clip Buffer**: Always fetch ±10s around AI timestamps for Ghost Editor trim capability
11. **Video Proxy**: Use `/api/videos/[id]/proxy` endpoint - streams masters from S3, no proxy files generated
12. **MP3 Conversion**: Always convert to MP3 before ElevenLabs (90% size reduction, prevents timeouts)
13. **Text-Only Segmentation**: Gemini segmentation uses transcript only, no video upload (90% cost reduction)

---

## Ralph Loop (Autonomous Implementation)

The `/ralph/` directory contains infrastructure for running autonomous implementation loops.

### Files

| File | Purpose |
|------|---------|
| `ralph/tasks.json` | Structured task list with dependencies, acceptance criteria |
| `ralph/progress.txt` | Human-readable progress tracker (update this as you complete tasks) |
| `ralph/ralph-once.sh` | HITL mode: runs one iteration, exits for review |
| `ralph/afk-ralph.sh` | AFK mode: continuous loop until completion or error |

### How It Works

1. Read `ralph/progress.txt` to find next pending task `[ ]`
2. Read task details from `ralph/tasks.json`
3. Read any `reference_docs` specified (always read docs/ files)
4. Implement according to `acceptance_criteria`
5. Run feedback loops: `npx tsc --noEmit`, `npm run lint`, `npm run build`
6. If all pass, update `progress.txt`: `[ ]` → `[X]`
7. Commit: `git commit -m "feat(TASK_ID): title"`
8. Exit (HITL) or continue to next task (AFK)

### Progress File Format

```
[ ] P1-001 - Task title (complexity)   # Pending
[>] P1-002 - Task title (complexity)   # In progress
[X] P1-003 - Task title (complexity)   # Complete
[!] P1-004 - Task title (complexity)   # Blocked
```

### Running Ralph

**HITL Mode** (watch each iteration):
```bash
./ralph/ralph-once.sh
```

**AFK Mode** (continuous execution):
```bash
./ralph/afk-ralph.sh --max-iterations 50
```

### Rules for Ralph

1. **Complete ONE task per iteration** - don't jump ahead
2. **Always run feedback loops** before marking complete
3. **Read reference docs** - prompts in `docs/02_AI_PROMPTS.md` are constants
4. **Commit after each task** - enables easy rollback
5. **Mark blocked tasks with [!]** - don't spin on unsolvable problems
6. **Update progress.txt** - this is the source of truth for loop state
