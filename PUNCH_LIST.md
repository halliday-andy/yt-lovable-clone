# Infinite Cinema - Phase 8 Punch List
**Last Updated**: 2026-01-25
**Current Status**: 37-min video successfully atomized and in cold storage
**Phase**: Phase 8 - Multi-Clip Project Editor & Export

---

## 🎯 CRITICAL PATH (Must Have for MVP)

### P8-001: Multi-Clip Project Editor (New Feature - HIGH EFFORT)
**Status**: Not Started
**Priority**: CRITICAL
**Estimated Effort**: 2-3 days
**Dependencies**: None

**Description**:
Build the core project-based editing workflow that replaces the current "saved clips library" approach.

**Implementation Tasks**:
1. **Database Schema** (1-2 hours)
   - Create `projects` table:
     ```sql
     - id (uuid)
     - user_id (uuid, FK)
     - name (text)
     - created_at, updated_at (timestamp)
     ```
   - Create `project_clips` table:
     ```sql
     - id (uuid)
     - project_id (uuid, FK)
     - atom_id (uuid, FK)
     - sort_order (integer)
     - trim_start_seconds (float, nullable)
     - trim_end_seconds (float, nullable)
     - created_at (timestamp)
     ```

2. **Search Results UX Update** (2-3 hours)
   - Add checkbox selection to AtomCard component
   - Add "Add to Queue (N)" floating action button
   - Implement multi-select state management
   - Add "Open Editor" button (appears when clips selected)

3. **Project Editor Page** (8-12 hours)
   - Route: `/projects/[id]`
   - **Top Section**: Timeline preview (full width)
   - **Middle Section**: Timeline with draggable clips
   - **Bottom Section**: Staging area (selected clips not yet in timeline)
   - Drag-and-drop between staging → timeline
   - Drag-and-drop reordering within timeline
   - Real-time duration calculation
   - "Back to Search" button (minimizes editor to side panel)

4. **Timeline Component** (4-6 hours)
   - Horizontal scrollable timeline
   - Clip thumbnails with duration labels
   - Drag handles for reordering
   - Delete button per clip
   - Trim handles (constrained by buffer limits)
   - Visual playhead indicator

5. **Staging Area Component** (2-3 hours)
   - Grid of unplaced clips
   - Drag to timeline or remove
   - Visual feedback on drag state

6. **API Routes** (2-3 hours)
   - `POST /api/projects` - Create new project
   - `GET /api/projects/[id]` - Get project with clips
   - `PATCH /api/projects/[id]` - Update project metadata
   - `DELETE /api/projects/[id]` - Delete project and cleanup
   - `POST /api/projects/[id]/clips` - Add clip to project
   - `PATCH /api/projects/[id]/clips/[clipId]` - Update clip (trim, order)
   - `DELETE /api/projects/[id]/clips/[clipId]` - Remove clip from project

**Acceptance Criteria**:
- [ ] User can select multiple clips from search results
- [ ] "Open Editor" creates new project and navigates to project editor
- [ ] Clips appear in staging area below timeline
- [ ] User can drag clips from staging to timeline
- [ ] User can reorder clips in timeline via drag-and-drop
- [ ] User can remove clips from timeline
- [ ] Timeline shows accurate total duration
- [ ] "Back to Search" minimizes editor, allows adding more clips

**Files to Create**:
- `src/app/(dashboard)/projects/[id]/page.tsx`
- `src/components/project/TimelineEditor.tsx`
- `src/components/project/Timeline.tsx`
- `src/components/project/StagingArea.tsx`
- `src/components/project/ClipThumbnail.tsx`
- `src/app/api/projects/route.ts`
- `src/app/api/projects/[id]/route.ts`
- `src/app/api/projects/[id]/clips/route.ts`
- `src/lib/types/projects.ts`
- `src/hooks/use-project.ts`

**Files to Modify**:
- `src/components/search/AtomCard.tsx` (add checkbox)
- `src/app/(dashboard)/search/page.tsx` (add selection state)

---

### P8-002: Aspect Ratio Switching with Face Tracking (HIGH EFFORT)
**Status**: Partially Implemented
**Priority**: CRITICAL
**Estimated Effort**: 1-2 days
**Dependencies**: P8-001

**Description**:
Allow editors to switch between 16:9, 9:16, and 1:1 aspect ratios with automatic face tracking for vertical formats.

**Implementation Tasks**:
1. **Timeline Preview Aspect Ratio** (2-3 hours)
   - Add aspect ratio selector (3 buttons: 16:9, 9:16, 1:1)
   - Update video player container to match selected ratio
   - Apply CSS transforms to preview

2. **Face Tracking Integration** (6-8 hours)
   - Research: Use MediaPipe Face Detection or FFmpeg's `cropdetect` filter
   - Backend API: `POST /api/clips/analyze-faces`
     - Takes video segment, returns face bounding boxes over time
     - Cache results in database to avoid re-analysis
   - Apply face tracking only for 9:16 and 1:1 formats
   - Store face position data per clip in `project_clips` table

3. **Manual Crop Adjustments** (2-3 hours)
   - Add horizontal/vertical position sliders (already in GhostEditor)
   - Override auto face tracking when user adjusts manually
   - Store custom crop offsets in project_clips

**Acceptance Criteria**:
- [ ] Aspect ratio selector defaults to 16:9
- [ ] Switching to 9:16 triggers face tracking analysis
- [ ] Timeline preview updates in real-time
- [ ] Face tracking smoothly follows subject
- [ ] User can manually adjust crop position
- [ ] Crop settings saved per clip

**Files to Create**:
- `src/app/api/clips/analyze-faces/route.ts`
- `src/lib/processing/face-tracking.ts`

**Files to Modify**:
- `src/components/project/TimelineEditor.tsx`
- `src/components/editor/GhostEditor.tsx` (reuse crop controls)
- Database: Add `face_tracking_data` JSONB field to `project_clips`

---

### P8-003: Multi-Clip Export with FFmpeg Stitching (HIGH EFFORT)
**Status**: Not Started
**Priority**: CRITICAL
**Estimated Effort**: 1-2 days
**Dependencies**: P8-001, P8-002

**Description**:
Export project as single MP4 video with all clips stitched together, respecting trim points, aspect ratios, and captions.

**Implementation Tasks**:
1. **Export API Endpoint** (4-6 hours)
   - Route: `POST /api/projects/[id]/export`
   - Parameters: `aspect_ratio`, `include_captions`, `caption_style`
   - Process:
     1. Fetch all project clips in order
     2. Download each clip segment from S3 (conform from master)
     3. Apply trim points using FFmpeg `-ss` and `-t`
     4. Apply aspect ratio crop/pad
     5. Overlay captions if enabled
     6. Concatenate all clips using FFmpeg `concat` demuxer
     7. Upload final video to Supabase Storage
     8. Return download URL

2. **Batch Export** (2-3 hours)
   - Add "Export All Formats" checkbox
   - Queue 3 export jobs (16:9, 9:16, 1:1)
   - Show progress for each format
   - Auto-suffix filenames: `project_16x9.mp4`, etc.

3. **Progress Tracking** (2-3 hours)
   - Use BullMQ job queue for export jobs
   - WebSocket or polling to show export progress
   - Show estimated time remaining

4. **Post-Export Actions** (1-2 hours)
   - Modal with 3 options:
     - "Keep Editing" - Return to editor
     - "Finish & Delete" - Delete project and all clips
     - "Back to Search" - Keep project, return to search

**Acceptance Criteria**:
- [ ] "Export" button generates single MP4 file
- [ ] Clips are stitched in correct order
- [ ] Trim points are respected
- [ ] Aspect ratio applied correctly
- [ ] Captions burned in if enabled
- [ ] Batch export creates 3 files simultaneously
- [ ] Progress shown during export
- [ ] Download links provided on completion
- [ ] Post-export cleanup works

**Files to Create**:
- `src/app/api/projects/[id]/export/route.ts`
- `src/lib/processing/video-export.ts`
- `src/workers/export-worker.ts`
- `src/components/project/ExportModal.tsx`
- `src/components/project/ExportProgress.tsx`

**Files to Modify**:
- `src/components/project/TimelineEditor.tsx` (add export button)

---

### P8-004: Caption System with 3 Modes (MEDIUM EFFORT)
**Status**: Not Started
**Priority**: HIGH
**Estimated Effort**: 1 day
**Dependencies**: P8-001

**Description**:
Implement caption system with preview-only and burn-in modes, 3 caption styles.

**Implementation Tasks**:
1. **Caption Mode Selector** (1 hour)
   - Radio buttons: None / Preview Only / Burned In
   - Applies to entire project

2. **Caption Style Selector** (1 hour)
   - 3 preset styles:
     - **Clean**: White text, black background bar
     - **Bold**: Yellow text, large size, black outline
     - **Minimal**: Small white text, no background

3. **Timeline Preview Captions** (3-4 hours)
   - Overlay captions on timeline video player
   - Use WebVTT or custom subtitle renderer
   - Sync with playback position
   - Apply selected style

4. **FFmpeg Caption Burn-In** (3-4 hours)
   - Generate SRT file from transcript data
   - Use FFmpeg `subtitles` filter to burn in
   - Apply style parameters (font, color, size, position)
   - Adjust position for aspect ratio (bottom center)

**Acceptance Criteria**:
- [ ] Caption mode selector visible in project editor
- [ ] Preview mode shows captions in timeline, not in export
- [ ] Burned-in mode includes captions in export
- [ ] 3 caption styles render correctly
- [ ] Captions sync perfectly with audio
- [ ] Captions position correctly for all aspect ratios

**Files to Create**:
- `src/lib/processing/captions.ts`
- `src/components/project/CaptionStyleSelector.tsx`
- `src/components/project/VideoPlayerWithCaptions.tsx`

**Files to Modify**:
- `src/lib/processing/video-export.ts` (add caption burn-in)
- `src/components/project/TimelineEditor.tsx` (add caption controls)

---

### P8-005: Clip Preview Shows Buffered Range Only (MEDIUM EFFORT)
**Status**: Issue Identified
**Priority**: HIGH
**Estimated Effort**: 4-6 hours
**Dependencies**: None

**Description**:
Currently, clip preview loads entire 37-min video. Should only show buffered clip range (+5s/-10s).

**Problem**:
The `#t=${startTime}` URL fragment is just a playback hint. Browser still loads and allows scrubbing through full video.

**Solution Options**:

**Option A: Backend Clip Extraction** (Recommended)
- Create API: `GET /api/clips/preview/[atomId]`
- Use FFmpeg to extract buffered segment on-demand
- Cache extracted clips temporarily (auto-cleanup after 1 hour)
- Return extracted clip URL

**Option B: Media Source Extensions**
- Use MSE to limit playable range on frontend
- More complex, browser compatibility issues

**Implementation (Option A)**:
1. **Preview Extraction API** (3-4 hours)
   - Route: `GET /api/clips/preview/[atomId]`
   - Process:
     1. Get atom start/end times
     2. Calculate buffer range
     3. Check cache for existing preview
     4. If not cached, extract from S3 master using FFmpeg
     5. Store in temp directory with TTL
     6. Return streaming URL

2. **Update ClipPreview Component** (1 hour)
   - Change video src from `/api/videos/[id]/proxy#t=...`
   - To: `/api/clips/preview/[atomId]`

3. **Cleanup Job** (1 hour)
   - Cron job to delete preview clips older than 1 hour
   - Keeps temp storage under control

**Acceptance Criteria**:
- [ ] Clip preview loads only buffered range
- [ ] User cannot scrub beyond clip bounds
- [ ] Preview loads within 2-3 seconds
- [ ] Cleanup job prevents storage bloat

**Files to Create**:
- `src/app/api/clips/preview/[atomId]/route.ts`
- `src/lib/processing/preview-extractor.ts`

**Files to Modify**:
- `src/components/search/ClipPreview.tsx`

---

## 🔧 MEDIUM PRIORITY (Important but not blocking)

### P8-P1-001: Keyboard Shortcuts for Editor
**Status**: Not Started
**Priority**: MEDIUM
**Estimated Effort**: 2-3 hours
**Dependencies**: P8-001

**Shortcuts**:
- `Space` - Play/Pause
- `I` - Mark In (trim start)
- `O` - Mark Out (trim end)
- `Delete` - Remove selected clip
- `Cmd/Ctrl + E` - Export
- `Cmd/Ctrl + Z` - Undo
- `Cmd/Ctrl + Shift + Z` - Redo

**Implementation**:
- Use `useKeyboardShortcuts` hook
- Show shortcut hints on hover
- Add "Keyboard Shortcuts" help panel

**Files to Create**:
- `src/hooks/use-keyboard-shortcuts.ts`
- `src/components/project/ShortcutHelp.tsx`

---

### P8-P1-002: Undo/Redo for Editor Actions
**Status**: Not Started
**Priority**: MEDIUM
**Estimated Effort**: 3-4 hours
**Dependencies**: P8-001

**Implementation**:
- Track action history (clip add, remove, reorder, trim)
- Implement command pattern
- Store in React state with history stack
- Max 50 undo steps

**Files to Create**:
- `src/lib/editor/commands.ts`
- `src/hooks/use-undo-redo.ts`

---

### P8-P1-003: Transition Effects Between Clips
**Status**: Not Started
**Priority**: LOW
**Estimated Effort**: 4-6 hours
**Dependencies**: P8-003

**Transitions**:
- None (cut)
- Fade (0.5s, 1s, 2s)
- Crossfade (0.5s, 1s)

**Implementation**:
- Add `transition_type` and `transition_duration` to `project_clips`
- FFmpeg filter: `xfade` for crossfades
- Apply during export stitching

**Files to Modify**:
- `src/lib/processing/video-export.ts`
- `src/components/project/Timeline.tsx` (add transition selector)

---

### P8-P1-004: Audio Normalization
**Status**: Not Started
**Priority**: MEDIUM
**Estimated Effort**: 2-3 hours
**Dependencies**: P8-003

**Description**:
Normalize audio levels across clips so volume is consistent.

**Implementation**:
- Use FFmpeg `loudnorm` filter during export
- Target: -16 LUFS (broadcast standard)

**Files to Modify**:
- `src/lib/processing/video-export.ts`

---

### P8-P1-005: Save Clips to Library (Optional Feature)
**Status**: Not Started
**Priority**: LOW
**Estimated Effort**: 2 hours
**Dependencies**: P8-001

**Description**:
Allow users to save favorite clips for reuse across projects.

**Implementation**:
- Add "Save to Library" button in project editor
- Keep existing `saved_clips` table
- Add UI to browse library when creating new project
- Drag from library → staging area

**Files to Create**:
- `src/app/(dashboard)/library/page.tsx` (repurpose existing saved clips page)

---

## 🐛 BUG FIXES (Should fix before MVP)

### B1-001: Atom Timestamp Offset Bug
**Status**: ✅ FIXED (2026-01-24)
**PR**: Commit 5a4e248

---

### B2-001: Gemini JSON Parsing Error
**Status**: ✅ FIXED (2026-01-25)
**PR**: Commit 9ae1bd8

---

### B3-001: Ghost Editor Video Loading
**Status**: ✅ FIXED (2026-01-25)
**PR**: Commit 403ba49

---

### B4-001: Saved Clips API Query Structure
**Status**: ✅ FIXED (2026-01-25)
**PR**: Commit 87d7d6b

---

## 📋 TECHNICAL DEBT

### T1-001: Replace Simple Keyword Search with Vector Search
**Status**: Not Started
**Priority**: LOW
**Estimated Effort**: 4-6 hours

**Description**:
Current search uses keyword matching. Should use vector similarity for semantic search.

**Implementation**:
- Install Supabase vector extension
- Create `match_atoms` function
- Update search API to use vector search

**Files to Modify**:
- `src/app/api/search-simple/route.ts`

---

### T1-002: Proxy Generation (Currently Disabled)
**Status**: Deferred
**Priority**: LOW

**Note**: We're streaming masters directly from S3. This works fine. Proxies would speed up preview but add complexity and storage cost. Defer until performance becomes an issue.

---

## 🎨 UI/UX IMPROVEMENTS (Nice to Have)

### U1-001: Loading States for Long Operations
**Status**: Partially Done
**Priority**: LOW

**Add loading indicators for**:
- Video upload
- Search results
- Face tracking analysis
- Export progress (already planned in P8-003)

---

### U1-002: Error Handling and User Feedback
**Status**: Partially Done
**Priority**: MEDIUM

**Improve**:
- Toast notifications for all actions
- Friendly error messages (no technical jargon)
- Retry buttons for failed operations

---

### U1-003: Onboarding Tutorial
**Status**: Not Started
**Priority**: LOW

**Add**:
- First-time user walkthrough
- Example project to try
- Tooltips on key features

---

## 📊 TESTING CHECKLIST

Once P0 items are complete, test:

- [ ] **Full Workflow Test**
  1. Search for "Kara tries weird food"
  2. Select 5 clips
  3. Open editor
  4. Drag clips to timeline in story order
  5. Trim each clip
  6. Switch to 9:16 aspect ratio
  7. Enable captions (Bold style)
  8. Preview full timeline
  9. Export all 3 formats
  10. Download and verify exports

- [ ] **Edge Cases**
  - Empty search results
  - No clips selected
  - Trimming beyond buffer limits
  - Deleting all clips from timeline
  - Export with 0 clips
  - Very long project (20+ clips)

- [ ] **Performance**
  - Timeline with 10+ clips
  - Face tracking on long clips
  - Export time for 5-min compilation
  - Search results with 50+ atoms

---

## 🚀 RECOMMENDED IMPLEMENTATION ORDER

### Day 1: Foundation
1. ✅ Database schema for projects (P8-001 Task 1)
2. ✅ API routes for projects (P8-001 Task 6)
3. ✅ Search results checkbox UI (P8-001 Task 2)

### Day 2: Core Editor
4. ✅ Project editor page structure (P8-001 Task 3)
5. ✅ Timeline component (P8-001 Task 4)
6. ✅ Staging area component (P8-001 Task 5)
7. ✅ Drag-and-drop functionality

### Day 3: Playback & Preview
8. ✅ Clip preview buffering (P8-005)
9. ✅ Timeline video player
10. ✅ Aspect ratio switching UI (P8-002 Task 1)

### Day 4: Export & Captions
11. ✅ Caption system (P8-004)
12. ✅ Single-clip export (P8-003 Task 1)
13. ✅ Multi-clip stitching

### Day 5: Face Tracking & Polish
14. ✅ Face tracking integration (P8-002 Task 2)
15. ✅ Batch export (P8-003 Task 2)
16. ✅ Post-export cleanup
17. ✅ Bug fixes and testing

### Day 6: Final Testing
18. ✅ Full workflow test
19. ✅ Edge case testing
20. ✅ Performance optimization
21. ✅ Documentation updates

---

## 📝 NOTES

### Current Working State
- ✅ 37-minute Kara & Nate video successfully atomized
- ✅ Search returns accurate results
- ✅ Timestamps aligned with YouTube
- ✅ Buffer timing (+5s/-10s) working well
- ✅ Ghost Editor loads videos correctly
- ✅ Saved Clips API returns proper data

### Known Limitations
- Preview shows entire video (see P8-005)
- No multi-clip compilation yet (see P8-001)
- Captions not implemented (see P8-004)
- Face tracking not implemented (see P8-002)

### Performance Considerations
- S3 Glacier Instant Retrieval has 1-5 min first-byte latency
  - **Impact**: First preview load may be slow
  - **Mitigation**: Show loading state, cache previews
- FFmpeg export time scales linearly with clip count
  - **Estimate**: ~1 min per 10 clips for 5-min compilation
  - **Mitigation**: Background job queue, show progress

---

**End of Punch List**
*Last Updated: 2026-01-25 02:00 AM*
