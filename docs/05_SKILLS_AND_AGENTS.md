# Skills and Subagents - Infinite Cinema

> **Purpose**: Define reusable Claude Code skills and subagents for common project tasks.

---

## Available Skills

### `/init-project`

**Purpose**: Initialize the Next.js project with all dependencies and configuration.

**When to use**: At project start, after infrastructure setup is complete.

**Actions**:
1. Create Next.js 14 app with TypeScript
2. Install all dependencies (see package.json below)
3. Configure Tailwind CSS
4. Set up shadcn/ui
5. Create folder structure
6. Copy environment template

**Example invocation**:
```
Claude, run /init-project to scaffold the Infinite Cinema application.
```

---

### `/setup-db`

**Purpose**: Run database migrations in Supabase.

**When to use**: After Supabase project is created and configured.

**Actions**:
1. Read `docs/01_DATABASE_SCHEMA.md`
2. Generate migration files in `supabase/migrations/`
3. Provide instructions to run via Supabase CLI or dashboard

**Example invocation**:
```
Claude, run /setup-db to create the database schema.
```

---

### `/process-video [videoId]`

**Purpose**: Run the full AI processing pipeline on a single video.

**When to use**: After a video is uploaded and needs processing.

**Actions**:
1. Generate 480p proxy (FFmpeg)
2. Upload proxy to Supabase Storage
3. Run ElevenLabs transcription
4. Run Gemini segmentation
5. Run Gemini atomization
6. Generate embeddings
7. Store all results in database
8. Update video status to READY

**Example invocation**:
```
Claude, run /process-video abc123-def456 to process the uploaded video.
```

---

### `/debug-pipeline [videoId]`

**Purpose**: Diagnose why a video is stuck in processing.

**When to use**: When a video status is ERROR or stuck in a processing state.

**Actions**:
1. Check video status and status_message
2. Review processing timestamps
3. Check for missing data (transcript, blocks, atoms)
4. Identify failure point
5. Suggest fix or retry

**Example invocation**:
```
Claude, run /debug-pipeline abc123 to figure out why this video failed.
```

---

### `/search [query]`

**Purpose**: Test semantic search functionality.

**When to use**: During development to verify search is working.

**Actions**:
1. Generate embedding for query
2. Run vector similarity search
3. Return top results with metadata
4. Show relevance scores

**Example invocation**:
```
Claude, run /search "funny moment eating strange food" to test the search.
```

---

### `/add-entity`

**Purpose**: Add a new entity to the Cast List.

**When to use**: When user wants to add a person, place, or concept.

**Actions**:
1. Prompt for entity details (name, type, aliases, description)
2. Check for duplicates
3. Generate embedding for entity
4. Insert into database

**Example invocation**:
```
Claude, run /add-entity to add a new person to my Cast List.
```

---

## Subagent Definitions

### Backend Subagent

**Purpose**: Handle server-side implementation tasks.

**Capabilities**:
- Create API routes
- Implement database queries
- Set up authentication
- Configure external service integrations

**Context files to read**:
- `docs/01_DATABASE_SCHEMA.md`
- `docs/03_API_SPECS.md`
- `lib/supabase/` files

**Example delegation**:
```
Spin up a Backend Subagent to implement the /api/videos/upload endpoint.
Use the exact schema from docs/01_DATABASE_SCHEMA.md.
```

---

### Frontend Subagent

**Purpose**: Handle client-side UI implementation.

**Capabilities**:
- Create React components
- Implement forms and validation
- Set up state management
- Build responsive layouts with Tailwind

**Context files to read**:
- `PRD.md` Section 7 (UI/UX Specifications)
- `components/` existing patterns

**Example delegation**:
```
Spin up a Frontend Subagent to build the bulk upload interface.
Follow the wireframes in PRD.md Section 7.3.
```

---

### AI Pipeline Subagent

**Purpose**: Handle AI service integration and processing logic.

**Capabilities**:
- Implement Gemini prompts
- Configure ElevenLabs transcription
- Generate and store embeddings
- Build processing queue logic

**Context files to read**:
- `docs/02_AI_PROMPTS.md` (REQUIRED - use prompts as constants)
- `docs/03_API_SPECS.md`
- `lib/ai/` files

**Example delegation**:
```
Spin up an AI Pipeline Subagent to implement video atomization.
Use the EXACT prompts from docs/02_AI_PROMPTS.md - do not modify them.
```

---

### Infrastructure Subagent

**Purpose**: Handle deployment and DevOps tasks.

**Capabilities**:
- Configure environment variables
- Set up Vercel deployment
- Configure S3 buckets and policies
- Manage Supabase settings

**Context files to read**:
- `docs/04_INFRA_SETUP.md`
- `.env.example`

**Example delegation**:
```
Spin up an Infrastructure Subagent to configure the S3 lifecycle rules.
Follow docs/04_INFRA_SETUP.md exactly.
```

---

## Orchestration Patterns

### Pattern 1: Full Feature Implementation

```
1. Read PRD.md for feature requirements
2. Delegate to Backend Subagent for API routes
3. Delegate to Frontend Subagent for UI components
4. Integrate and test
```

### Pattern 2: Processing Pipeline Build

```
1. Read docs/02_AI_PROMPTS.md and docs/03_API_SPECS.md
2. Delegate to AI Pipeline Subagent for transcription service
3. Delegate to AI Pipeline Subagent for Gemini analysis
4. Delegate to Backend Subagent for database storage
5. Integrate into processing queue
```

### Pattern 3: Debug and Fix

```
1. Run /debug-pipeline to identify issue
2. Check relevant docs for correct implementation
3. Fix the specific component
4. Retest with /process-video
```

---

## Package.json Dependencies

Use this as the starting point for `/init-project`:

```json
{
  "name": "infinite-cinema",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "next lint",
    "test": "vitest"
  },
  "dependencies": {
    "next": "^14.2.0",
    "react": "^18.2.0",
    "react-dom": "^18.2.0",
    "@supabase/supabase-js": "^2.43.0",
    "@supabase/ssr": "^0.3.0",
    "@google/generative-ai": "^0.7.0",
    "openai": "^4.47.0",
    "@aws-sdk/client-s3": "^3.569.0",
    "@aws-sdk/lib-storage": "^3.569.0",
    "@aws-sdk/s3-request-presigner": "^3.569.0",
    "@tanstack/react-query": "^5.37.0",
    "zustand": "^4.5.2",
    "react-dropzone": "^14.2.3",
    "papaparse": "^5.4.1",
    "fluent-ffmpeg": "^2.1.3",
    "class-variance-authority": "^0.7.0",
    "clsx": "^2.1.1",
    "tailwind-merge": "^2.3.0",
    "lucide-react": "^0.379.0",
    "@radix-ui/react-dialog": "^1.0.5",
    "@radix-ui/react-dropdown-menu": "^2.0.6",
    "@radix-ui/react-label": "^2.0.2",
    "@radix-ui/react-progress": "^1.0.3",
    "@radix-ui/react-select": "^2.0.0",
    "@radix-ui/react-slot": "^1.0.2",
    "@radix-ui/react-tabs": "^1.0.4",
    "@radix-ui/react-toast": "^1.1.5"
  },
  "devDependencies": {
    "typescript": "^5.4.5",
    "@types/node": "^20.12.12",
    "@types/react": "^18.3.2",
    "@types/react-dom": "^18.3.0",
    "@types/papaparse": "^5.3.14",
    "@types/fluent-ffmpeg": "^2.1.24",
    "tailwindcss": "^3.4.3",
    "postcss": "^8.4.38",
    "autoprefixer": "^10.4.19",
    "eslint": "^8.57.0",
    "eslint-config-next": "^14.2.0",
    "vitest": "^1.6.0",
    "@testing-library/react": "^15.0.7"
  }
}
```

---

## Environment Template

Create `.env.example` with:

```bash
# ===================
# SUPABASE
# ===================
NEXT_PUBLIC_SUPABASE_URL=your-project-url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# ===================
# AWS S3 (Cold Storage for Masters)
# ===================
AWS_ACCESS_KEY_ID=your-access-key
AWS_SECRET_ACCESS_KEY=your-secret-key
AWS_REGION=us-east-1
AWS_S3_BUCKET=infinite-cinema-masters

# ===================
# AI SERVICES
# ===================
GOOGLE_AI_API_KEY=your-gemini-api-key
ELEVENLABS_API_KEY=your-elevenlabs-api-key
OPENAI_API_KEY=your-openai-api-key

# ===================
# APPLICATION
# ===================
NEXT_PUBLIC_APP_URL=http://localhost:3000
NODE_ENV=development
```
