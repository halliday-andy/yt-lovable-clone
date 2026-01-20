# Corrected Scope - User Clarifications

**Date:** 2025-01-19
**Status:** Requirements Clarified

---

## Q1: Multi-Clip Assembly - REQUIRED ✓

**User Response:**
> "Of course the editor needs to stitch the clips into one exported video. How else is the editor going to publish new YouTube shorts or TikToks of 'best sunrises of 2025' or similar if all they get is a bunch of new mp4 clips. not helpful at all"

**Clear Use Case:**
- Editor searches: "beautiful sunrise moments"
- Gets 15 results across 100 videos
- Selects best 5 clips
- Assembles into "Best Sunrises of 2025" compilation
- Exports as single MP4 for YouTube Shorts/TikTok

**What This Requires:**

### 1. Multi-Clip Timeline in Ghost Editor
**File:** `src/components/editor/GhostEditor.tsx` - needs major refactor

**New Features Needed:**
- Accept array of clips instead of single clip
- Timeline view showing all clips in sequence
- Drag-and-drop reordering
- Individual trim handles per clip
- Gap/overlap handling
- Total duration display

**UI Mockup:**
```
┌─ Ghost Editor - Multi-Clip Timeline ───────────────────────────┐
│                                                                 │
│  Timeline (Total: 2:34)                                        │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │ [Clip 1: 0:05] [Clip 2: 0:08] [Clip 3: 0:12] ...       │   │
│  │ ═══════════════════════════════════════════════════════ │   │
│  │      ^drag to reorder                                   │   │
│  └─────────────────────────────────────────────────────────┘   │
│                                                                 │
│  Currently Editing: Clip 2 of 5                                │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │ [Video Preview]                                         │   │
│  │                                                         │   │
│  │ Trim: [====|████████|====] 0:08                        │   │
│  └─────────────────────────────────────────────────────────┘   │
│                                                                 │
│  [< Previous Clip]  [Next Clip >]                              │
│  [Remove This Clip] [Add More Clips]                           │
│                                                                 │
│  [Export Compilation]                                          │
└─────────────────────────────────────────────────────────────────┘
```

**Implementation:**
- State management for clip array
- Clip ordering logic
- Individual clip trim settings
- Preview switching between clips
- ETA: 8 hours

### 2. FFmpeg Concatenation in Conform Engine
**File:** `src/lib/conform/engine.ts` - add concat support

**What Needs to Happen:**
1. Download each master video from S3
2. Extract each clip segment with FFmpeg
3. Apply individual transformations (aspect ratio, captions)
4. Concatenate all clips into single video
5. Upload final compilation
6. Return download URL

**FFmpeg Concat Methods:**

**Option A: Concat Demuxer (Fast, requires re-encoding)**
```bash
# Create concat list file
file 'clip1.mp4'
file 'clip2.mp4'
file 'clip3.mp4'

# Concatenate
ffmpeg -f concat -safe 0 -i concat_list.txt \
  -c:v libx264 -preset fast -crf 23 \
  -c:a aac -b:a 128k \
  output.mp4
```

**Option B: Filter Complex (Flexible, slower)**
```bash
ffmpeg -i clip1.mp4 -i clip2.mp4 -i clip3.mp4 \
  -filter_complex "[0:v][0:a][1:v][1:a][2:v][2:a]concat=n=3:v=1:a=1[v][a]" \
  -map "[v]" -map "[a]" \
  -c:v libx264 -preset fast -crf 23 \
  output.mp4
```

**Recommendation:** Use Option A (concat demuxer) for speed.

**Process:**
```typescript
async function conformMultipleClips(clips: ConformRequest[]): Promise<ConformResult> {
  const tempDir = await createTempDir();
  const extractedClips: string[] = [];

  // Step 1: Extract each clip
  for (const clip of clips) {
    const masterPath = await downloadFromS3(clip.masterUrl);
    const extractedPath = await extractClip(masterPath, clip.startTime, clip.endTime, {
      aspectRatio: clip.aspectRatio,
      includeCaptions: clip.includeCaptions,
      captionText: clip.captionText,
    });
    extractedClips.push(extractedPath);
  }

  // Step 2: Create concat list
  const concatList = extractedClips.map(p => `file '${p}'`).join('\n');
  await fs.writeFile(path.join(tempDir, 'concat.txt'), concatList);

  // Step 3: Concatenate
  const outputPath = path.join(tempDir, 'final.mp4');
  await execFFmpeg([
    '-f', 'concat',
    '-safe', '0',
    '-i', path.join(tempDir, 'concat.txt'),
    '-c:v', 'libx264',
    '-preset', 'fast',
    '-crf', '23',
    '-c:a', 'aac',
    '-b:a', '128k',
    outputPath
  ]);

  // Step 4: Upload and return URL
  const downloadUrl = await uploadToStorage(outputPath);
  return { outputUrl: downloadUrl, duration: totalDuration, fileSize: fileSize };
}
```

**ETA:** 4 hours (on top of single-clip conform)

### 3. Saved Clips to Timeline Workflow
**Files:**
- `src/app/(dashboard)/clips/page.tsx` - add "Edit Selected" button
- `src/components/clips/ClipCard.tsx` - add checkbox for multi-select

**Workflow:**
1. User searches → saves 5 clips to "Sunrises" folder
2. Opens Clips page → selects all clips in folder
3. Clicks "Edit Selected" → Opens Ghost Editor with all 5 clips
4. Reorders, trims each clip
5. Exports as single compilation video

**ETA:** 2 hours

**Total for Q1:** 14 hours

---

## Q2: Face Tracking Quality - PRODUCTION GRADE ✓

**User Response:**
> "It should be as good as any other tool out there. Whatever it takes for it to be perfect. Editors have no use for 9:16 videos that don't show the subject in it."

**Competitive Standard:**
- **Descript:** Basic center crop
- **Runway:** AI face tracking
- **Opus Clip:** Auto-reframe with face detection
- **CapCut:** Smart reframe with subject tracking

**Our Standard:** Match or exceed Opus Clip / Runway

### Required Features

#### 1. Face Detection Per Frame
**Library:** OpenCV (opencv4nodejs or @techstark/opencv-js)

**Process:**
```typescript
import cv from 'opencv4nodejs';

async function detectFaces(videoPath: string): Promise<FacePosition[]> {
  const video = new cv.VideoCapture(videoPath);
  const classifier = new cv.CascadeClassifier(cv.HAAR_FRONTALFACE_ALT2);

  const facePositions: FacePosition[] = [];

  let frame = video.read();
  while (!frame.empty) {
    const grayFrame = frame.cvtColor(cv.COLOR_BGR2GRAY);
    const faces = classifier.detectMultiScale(grayFrame).objects;

    if (faces.length > 0) {
      // Find largest face (primary subject)
      const primaryFace = faces.reduce((largest, face) =>
        face.width * face.height > largest.width * largest.height ? face : largest
      );

      facePositions.push({
        timestamp: video.get(cv.CAP_PROP_POS_MSEC) / 1000,
        x: primaryFace.x + primaryFace.width / 2,
        y: primaryFace.y + primaryFace.height / 2,
        width: primaryFace.width,
        height: primaryFace.height,
      });
    }

    frame = video.read();
  }

  return facePositions;
}
```

**ETA:** 4 hours

#### 2. Smooth Crop Window Tracking
**Challenge:** Face position jumps frame-to-frame
**Solution:** Smooth tracking with interpolation

```typescript
function smoothFaceTracking(facePositions: FacePosition[]): CropWindow[] {
  const cropWindows: CropWindow[] = [];
  const smoothingWindow = 30; // frames

  for (let i = 0; i < facePositions.length; i++) {
    const windowStart = Math.max(0, i - smoothingWindow);
    const windowEnd = Math.min(facePositions.length, i + smoothingWindow);
    const windowFaces = facePositions.slice(windowStart, windowEnd);

    // Average position over window
    const avgX = windowFaces.reduce((sum, f) => sum + f.x, 0) / windowFaces.length;
    const avgY = windowFaces.reduce((sum, f) => sum + f.y, 0) / windowFaces.length;

    // Calculate 9:16 crop window centered on face
    const cropX = Math.max(0, avgX - (1080 / 2));
    const cropY = Math.max(0, avgY - (1920 / 2));

    cropWindows.push({
      timestamp: facePositions[i].timestamp,
      x: cropX,
      y: cropY,
      width: 1080,
      height: 1920,
    });
  }

  return cropWindows;
}
```

**ETA:** 2 hours

#### 3. Dynamic FFmpeg Crop Filter
**Challenge:** FFmpeg crop filter is static, but we need dynamic positioning

**Solution:** Use `crop` filter with expressions

```bash
ffmpeg -i input.mp4 \
  -filter_complex "crop=w=1080:h=1920:x='if(between(t,0,5),100,if(between(t,5,10),200,300))':y=0" \
  output.mp4
```

**Better Solution:** Generate crop filter from face tracking data

```typescript
function buildDynamicCropFilter(cropWindows: CropWindow[]): string {
  // Build piecewise linear expression for x position
  let xExpr = '';
  let yExpr = '';

  for (let i = 0; i < cropWindows.length; i++) {
    const curr = cropWindows[i];
    const next = cropWindows[i + 1];

    if (next) {
      // Linear interpolation between keyframes
      xExpr += `if(between(t,${curr.timestamp},${next.timestamp}),`;
      xExpr += `${curr.x}+(t-${curr.timestamp})*${(next.x - curr.x) / (next.timestamp - curr.timestamp)},`;

      yExpr += `if(between(t,${curr.timestamp},${next.timestamp}),`;
      yExpr += `${curr.y}+(t-${curr.timestamp})*${(next.y - curr.y) / (next.timestamp - curr.timestamp)},`;
    } else {
      // Last frame
      xExpr += `${curr.x}`;
      yExpr += `${curr.y}`;
      break;
    }
  }

  // Close all if statements
  xExpr += ')'.repeat(cropWindows.length - 1);
  yExpr += ')'.repeat(cropWindows.length - 1);

  return `crop=w=1080:h=1920:x='${xExpr}':y='${yExpr}'`;
}
```

**ETA:** 3 hours

#### 4. Fallback for No Faces
**Scenario:** Video has no faces (landscapes, objects, B-roll)

**Solution:** Use center crop or active region detection

```typescript
async function determineCropStrategy(videoPath: string, aspectRatio: string): Promise<CropStrategy> {
  if (aspectRatio !== '9:16') {
    return { type: 'static', position: 'center' };
  }

  // Try face detection
  const faces = await detectFaces(videoPath);

  if (faces.length > 10) {  // Has faces in at least 10 frames
    return { type: 'face_tracking', facePositions: faces };
  }

  // Fallback: detect active region
  const activeRegion = await detectActiveRegion(videoPath);
  return { type: 'active_region', region: activeRegion };
}

async function detectActiveRegion(videoPath: string): Promise<Region> {
  // Use FFmpeg cropdetect filter
  const { stdout } = await execFFmpeg([
    '-i', videoPath,
    '-vf', 'cropdetect=24:16:0',
    '-f', 'null',
    '-'
  ]);

  // Parse cropdetect output to find most common crop region
  const cropRegex = /crop=(\d+):(\d+):(\d+):(\d+)/g;
  const matches = [...stdout.matchAll(cropRegex)];

  // Return most common region
  // ... (aggregate and return)
}
```

**ETA:** 2 hours

#### 5. Manual Override UI
**User Control:** Let editors adjust crop position if AI gets it wrong

**Ghost Editor Enhancement:**
```
┌─ 9:16 Crop Preview ─────────────────────────────────────────┐
│                                                             │
│  [✓] Smart Face Tracking    [ ] Center Crop                │
│                                                             │
│  ┌────────────────────────┐                                │
│  │  ║                ║    │    Horizontal Position:        │
│  │  ║    [face]      ║    │    [====|====] Center          │
│  │  ║                ║    │                                 │
│  │  ║                ║    │    Vertical Position:          │
│  │  ║                ║    │    [==|======] Upper Third     │
│  └────────────────────────┘                                │
│                                                             │
│  [Preview Full Clip] [Reset to Auto]                       │
└─────────────────────────────────────────────────────────────┘
```

**Implementation:**
- Slider to adjust crop offset from face position
- Preview shows crop window overlay
- Manual position overrides AI tracking
- ETA: 3 hours

**Total for Q2:** 14 hours

---

## Updated Time Estimates

### Previous P0 Fixes: 22 hours
1. Video analysis with Gemini - 6 hours
2. Scene segmentation fix - 3 hours
3. Conform engine (single clip) - 6 hours
4. Audio events storage - 1 hour
5. MP4 metadata - 1 hour
6. Dashboard data fetching - 2 hours
7. Face tracking (simplified) - 3 hours ~~REMOVED~~

### New P0 Fixes Based on Clarifications:
1. Video analysis with Gemini - 6 hours
2. Scene segmentation fix - 3 hours
3. Conform engine (single clip) - 6 hours
4. Audio events storage - 1 hour
5. MP4 metadata - 1 hour
6. Dashboard data fetching - 2 hours
7. **Multi-clip timeline in Ghost Editor - 8 hours** ✓
8. **FFmpeg concatenation - 4 hours** ✓
9. **Saved clips to timeline workflow - 2 hours** ✓
10. **Face detection with OpenCV - 4 hours** ✓
11. **Smooth crop tracking - 2 hours** ✓
12. **Dynamic FFmpeg crop filter - 3 hours** ✓
13. **Active region fallback - 2 hours** ✓
14. **Manual override UI - 3 hours** ✓

**New Total: 47 hours**

---

## Priority Order (Recommended)

### Week 1: Core Functionality (22 hours)
1. Video analysis with Gemini (6h) - Fixes all search
2. Scene segmentation (3h) - Fixes continuity
3. Conform engine single clip (6h) - Basic export works
4. Audio events (1h) - Audio search works
5. Dashboard data (2h) - UI shows status
6. MP4 metadata (1h) - Professional exports
7. Video detail enhancements (3h) - Complete UI

**Milestone:** Individual clip export works, search is accurate

### Week 2: Advanced Export (28 hours)
8. Multi-clip timeline UI (8h) - Can arrange clips
9. FFmpeg concatenation (4h) - Can export compilations
10. Saved clips workflow (2h) - End-to-end flow complete
11. Face detection (4h) - Identifies subjects
12. Smooth tracking (2h) - No jittery crops
13. Dynamic crop filter (3h) - FFmpeg executes tracking
14. Active region fallback (2h) - Works without faces
15. Manual override UI (3h) - User control

**Milestone:** Multi-clip compilations with face-tracked 9:16 exports

### Week 3: Testing & Polish (8 hours)
16. Integration testing with real 100+ video library
17. Performance optimization
18. Bug fixes
19. Documentation

**Total Development Time:** 6-8 weeks (one developer, focused work)
**Compressed Timeline:** 2-3 weeks (two developers working in parallel)

---

## Critical Path Dependencies

**Phase 1 blocks Phase 2:**
- Can't test multi-clip export until single clip export works
- Can't test face tracking until conform engine executes FFmpeg

**Parallel Work Possible:**
- Video analysis (Developer A) + Conform engine (Developer B)
- Face detection (Developer A) + Multi-clip UI (Developer B)

---

## Competitive Positioning After Fixes

| Feature | Descript | Runway | Opus | Infinite Cinema (Fixed) |
|---------|----------|--------|------|-------------------------|
| Multi-video search | ⚠️ Limited | ❌ | ❌ | ✅ 100+ videos |
| Visual analysis | ⚠️ Basic | ✅ | ⚠️ Basic | ✅ Advanced |
| Thought signatures | ❌ | ❌ | ❌ | ✅ Unique |
| Face tracking | ❌ | ✅ | ✅ | ✅ Match |
| Multi-clip assembly | ✅ | ⚠️ Limited | ❌ | ✅ Full timeline |
| Entity tracking | ❌ | ❌ | ❌ | ✅ Cast List |
| Audio scene search | ❌ | ⚠️ Basic | ❌ | ✅ Comprehensive |

**Verdict:** After fixes, Infinite Cinema is best-in-class for YouTube editors with large libraries.

---

**Status:** SCOPE CONFIRMED
**Total Work:** 47 hours development + 8 hours testing = 55 hours
**Timeline:** 2-3 weeks (two developers) or 6-8 weeks (one developer)
**Next Step:** Begin implementation with Phase 1 (Core Functionality)
