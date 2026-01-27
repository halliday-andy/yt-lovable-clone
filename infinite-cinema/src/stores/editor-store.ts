/**
 * Zustand store for the video editor
 *
 * Manages:
 * - Project and clip state
 * - Playback state (time, playing)
 * - UI state (zoom, aspect ratio, captions)
 * - Undo/redo history
 */

import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import type {
  ProjectWithClips,
  ProjectClipWithDetails,
  AspectRatio,
} from '@/lib/types/projects';
import type { CaptionMode, CaptionStyle } from '@/components/project/CaptionControls';

// Audio track type (will be added to database later)
export interface AudioTrack {
  id: string;
  projectId: string;
  filename: string;
  storagePath: string;
  startTimeSeconds: number;
  durationSeconds: number;
  volume: number;
  trimStartSeconds: number | null;
  trimEndSeconds: number | null;
}

// History entry for undo/redo
interface HistoryEntry {
  clips: ProjectClipWithDetails[];
  audioTracks: AudioTrack[];
}

// Computed clip position for timeline rendering
export interface ClipPosition {
  clip: ProjectClipWithDetails;
  startTime: number; // Cumulative start in timeline
  endTime: number;   // Cumulative end in timeline
  duration: number;
}

interface EditorState {
  // Project data
  project: ProjectWithClips | null;
  clips: ProjectClipWithDetails[];
  audioTracks: AudioTrack[];

  // Playback state
  isPlaying: boolean;
  currentTime: number; // Global timeline time in seconds
  isMuted: boolean;

  // Selection
  selectedClipId: string | null;
  selectedAudioId: string | null;

  // UI state
  zoomLevel: number; // Pixels per second (20-200)
  aspectRatio: AspectRatio;
  captionMode: CaptionMode;
  captionStyle: CaptionStyle;
  showSettings: boolean;

  // History for undo/redo
  past: HistoryEntry[];
  future: HistoryEntry[];
  maxHistoryLength: number;

  // Computed values (derived)
  totalDuration: number;
  clipPositions: ClipPosition[];

  // Initialization
  initializeProject: (project: ProjectWithClips) => void;
  reset: () => void;

  // Playback actions
  play: () => void;
  pause: () => void;
  togglePlay: () => void;
  seekTo: (time: number) => void;
  seekToClip: (clipIndex: number) => void;
  toggleMute: () => void;

  // Clip actions
  selectClip: (clipId: string | null) => void;
  addClip: (clip: ProjectClipWithDetails) => void;
  removeClip: (clipId: string) => void;
  updateClip: (clipId: string, updates: Partial<ProjectClipWithDetails>) => void;
  trimClip: (clipId: string, trimStart: number | null, trimEnd: number | null) => void;
  reorderClips: (clipIds: string[]) => void;
  setCropOffset: (clipId: string, offsetX: number, offsetY: number) => void;

  // Audio actions
  selectAudio: (audioId: string | null) => void;
  addAudioTrack: (track: AudioTrack) => void;
  removeAudioTrack: (audioId: string) => void;
  updateAudioTrack: (audioId: string, updates: Partial<AudioTrack>) => void;

  // UI actions
  setZoomLevel: (level: number) => void;
  setAspectRatio: (ratio: AspectRatio) => void;
  setCaptionMode: (mode: CaptionMode) => void;
  setCaptionStyle: (style: CaptionStyle) => void;
  toggleSettings: () => void;

  // History actions
  undo: () => void;
  redo: () => void;
  saveSnapshot: () => void;

  // Utility
  getClipAtTime: (time: number) => { clip: ProjectClipWithDetails; localTime: number; index: number } | null;
  recalculatePositions: () => void;
}

// Helper to get clip duration
function getClipDuration(clip: ProjectClipWithDetails): number {
  if (!clip.atom) return 0;
  const atomDuration = clip.atom.end_time_seconds - clip.atom.start_time_seconds;
  const trimStart = clip.trim_start_seconds ?? 0;
  const trimEnd = clip.trim_end_seconds ?? atomDuration;
  return Math.max(0, trimEnd - trimStart);
}

// Helper to calculate clip positions
function calculateClipPositions(clips: ProjectClipWithDetails[]): ClipPosition[] {
  const positions: ClipPosition[] = [];
  let currentTime = 0;

  for (const clip of clips) {
    const duration = getClipDuration(clip);
    positions.push({
      clip,
      startTime: currentTime,
      endTime: currentTime + duration,
      duration,
    });
    currentTime += duration;
  }

  return positions;
}

// Helper to calculate total duration
function calculateTotalDuration(clips: ProjectClipWithDetails[]): number {
  return clips.reduce((sum, clip) => sum + getClipDuration(clip), 0);
}

export const useEditorStore = create<EditorState>()(
  immer((set, get) => ({
    // Initial state
    project: null,
    clips: [],
    audioTracks: [],
    isPlaying: false,
    currentTime: 0,
    isMuted: false,
    selectedClipId: null,
    selectedAudioId: null,
    zoomLevel: 50, // 50 pixels per second
    aspectRatio: '16:9',
    captionMode: 'none',
    captionStyle: 'clean',
    showSettings: false,
    past: [],
    future: [],
    maxHistoryLength: 50,
    totalDuration: 0,
    clipPositions: [],

    // Initialize with project data
    initializeProject: (project) => {
      set((state) => {
        state.project = project;
        state.clips = project.clips || [];
        state.clipPositions = calculateClipPositions(state.clips);
        state.totalDuration = calculateTotalDuration(state.clips);
        state.currentTime = 0;
        state.isPlaying = false;
        state.selectedClipId = null;
        state.past = [];
        state.future = [];
      });
    },

    // Reset store
    reset: () => {
      set((state) => {
        state.project = null;
        state.clips = [];
        state.audioTracks = [];
        state.isPlaying = false;
        state.currentTime = 0;
        state.selectedClipId = null;
        state.selectedAudioId = null;
        state.past = [];
        state.future = [];
        state.totalDuration = 0;
        state.clipPositions = [];
      });
    },

    // Playback
    play: () => set({ isPlaying: true }),
    pause: () => set({ isPlaying: false }),
    togglePlay: () => set((state) => ({ isPlaying: !state.isPlaying })),
    toggleMute: () => set((state) => ({ isMuted: !state.isMuted })),

    seekTo: (time) => {
      const { totalDuration } = get();
      const clampedTime = Math.max(0, Math.min(time, totalDuration));
      set({ currentTime: clampedTime });
    },

    seekToClip: (clipIndex) => {
      const { clipPositions } = get();
      if (clipIndex >= 0 && clipIndex < clipPositions.length) {
        set({ currentTime: clipPositions[clipIndex].startTime });
      }
    },

    // Selection
    selectClip: (clipId) => set({ selectedClipId: clipId, selectedAudioId: null }),
    selectAudio: (audioId) => set({ selectedAudioId: audioId, selectedClipId: null }),

    // Clip management
    addClip: (clip) => {
      get().saveSnapshot();
      set((state) => {
        state.clips.push(clip);
        state.recalculatePositions();
      });
    },

    removeClip: (clipId) => {
      get().saveSnapshot();
      set((state) => {
        state.clips = state.clips.filter((c) => c.id !== clipId);
        if (state.selectedClipId === clipId) {
          state.selectedClipId = null;
        }
        state.recalculatePositions();
      });
    },

    updateClip: (clipId, updates) => {
      set((state) => {
        const index = state.clips.findIndex((c) => c.id === clipId);
        if (index !== -1) {
          state.clips[index] = { ...state.clips[index], ...updates };
          state.recalculatePositions();
        }
      });
    },

    trimClip: (clipId, trimStart, trimEnd) => {
      get().saveSnapshot();
      set((state) => {
        const index = state.clips.findIndex((c) => c.id === clipId);
        if (index !== -1) {
          state.clips[index].trim_start_seconds = trimStart;
          state.clips[index].trim_end_seconds = trimEnd;
          state.recalculatePositions();
        }
      });
    },

    reorderClips: (clipIds) => {
      get().saveSnapshot();
      set((state) => {
        const reordered = clipIds
          .map((id, index) => {
            const clip = state.clips.find((c) => c.id === id);
            if (clip) {
              return { ...clip, sort_order: index };
            }
            return null;
          })
          .filter((c): c is ProjectClipWithDetails => c !== null);
        state.clips = reordered;
        state.recalculatePositions();
      });
    },

    setCropOffset: (clipId, offsetX, offsetY) => {
      get().saveSnapshot();
      set((state) => {
        const index = state.clips.findIndex((c) => c.id === clipId);
        if (index !== -1) {
          state.clips[index].crop_offset_x = offsetX;
          state.clips[index].crop_offset_y = offsetY;
        }
      });
    },

    // Audio track management
    addAudioTrack: (track) => {
      get().saveSnapshot();
      set((state) => {
        state.audioTracks.push(track);
      });
    },

    removeAudioTrack: (audioId) => {
      get().saveSnapshot();
      set((state) => {
        state.audioTracks = state.audioTracks.filter((t) => t.id !== audioId);
        if (state.selectedAudioId === audioId) {
          state.selectedAudioId = null;
        }
      });
    },

    updateAudioTrack: (audioId, updates) => {
      set((state) => {
        const index = state.audioTracks.findIndex((t) => t.id === audioId);
        if (index !== -1) {
          state.audioTracks[index] = { ...state.audioTracks[index], ...updates };
        }
      });
    },

    // UI
    setZoomLevel: (level) => set({ zoomLevel: Math.max(20, Math.min(200, level)) }),
    setAspectRatio: (ratio) => set({ aspectRatio: ratio }),
    setCaptionMode: (mode) => set({ captionMode: mode }),
    setCaptionStyle: (style) => set({ captionStyle: style }),
    toggleSettings: () => set((state) => ({ showSettings: !state.showSettings })),

    // Undo/Redo
    saveSnapshot: () => {
      set((state) => {
        const snapshot: HistoryEntry = {
          clips: JSON.parse(JSON.stringify(state.clips)),
          audioTracks: JSON.parse(JSON.stringify(state.audioTracks)),
        };
        state.past.push(snapshot);
        if (state.past.length > state.maxHistoryLength) {
          state.past.shift();
        }
        state.future = []; // Clear redo stack on new action
      });
    },

    undo: () => {
      set((state) => {
        if (state.past.length === 0) return;

        // Save current state to future
        const current: HistoryEntry = {
          clips: JSON.parse(JSON.stringify(state.clips)),
          audioTracks: JSON.parse(JSON.stringify(state.audioTracks)),
        };
        state.future.unshift(current);

        // Restore from past
        const previous = state.past.pop();
        if (previous) {
          state.clips = previous.clips;
          state.audioTracks = previous.audioTracks;
          state.recalculatePositions();
        }
      });
    },

    redo: () => {
      set((state) => {
        if (state.future.length === 0) return;

        // Save current state to past
        const current: HistoryEntry = {
          clips: JSON.parse(JSON.stringify(state.clips)),
          audioTracks: JSON.parse(JSON.stringify(state.audioTracks)),
        };
        state.past.push(current);

        // Restore from future
        const next = state.future.shift();
        if (next) {
          state.clips = next.clips;
          state.audioTracks = next.audioTracks;
          state.recalculatePositions();
        }
      });
    },

    // Get clip at specific timeline time
    getClipAtTime: (time) => {
      const { clipPositions } = get();
      for (let i = 0; i < clipPositions.length; i++) {
        const pos = clipPositions[i];
        if (time >= pos.startTime && time < pos.endTime) {
          return {
            clip: pos.clip,
            localTime: time - pos.startTime,
            index: i,
          };
        }
      }
      // If past all clips, return last clip at end
      if (clipPositions.length > 0 && time >= clipPositions[clipPositions.length - 1].endTime) {
        const last = clipPositions[clipPositions.length - 1];
        return {
          clip: last.clip,
          localTime: last.duration,
          index: clipPositions.length - 1,
        };
      }
      return null;
    },

    // Recalculate derived values
    recalculatePositions: () => {
      set((state) => {
        state.clipPositions = calculateClipPositions(state.clips);
        state.totalDuration = calculateTotalDuration(state.clips);
      });
    },
  }))
);

// Selector hooks for common derived values
export const useClips = () => useEditorStore((state) => state.clips);
export const useCurrentTime = () => useEditorStore((state) => state.currentTime);
export const useIsPlaying = () => useEditorStore((state) => state.isPlaying);
export const useSelectedClip = () => {
  const clips = useEditorStore((state) => state.clips);
  const selectedId = useEditorStore((state) => state.selectedClipId);
  return clips.find((c) => c.id === selectedId) ?? null;
};
export const useClipPositions = () => useEditorStore((state) => state.clipPositions);
export const useTotalDuration = () => useEditorStore((state) => state.totalDuration);
export const useCanUndo = () => useEditorStore((state) => state.past.length > 0);
export const useCanRedo = () => useEditorStore((state) => state.future.length > 0);
