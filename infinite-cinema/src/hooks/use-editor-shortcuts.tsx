'use client';

import { useEffect, useCallback } from 'react';
import { useEditorStore } from '@/stores/editor-store';

/**
 * Keyboard shortcuts for the video editor
 *
 * | Key | Action |
 * |-----|--------|
 * | Space | Play/Pause |
 * | J | Jump back 5 seconds |
 * | K | Pause |
 * | L | Jump forward 5 seconds |
 * | I | Set in-point (trim start) |
 * | O | Set out-point (trim end) |
 * | Delete/Backspace | Remove selected clip |
 * | Cmd/Ctrl+Z | Undo |
 * | Cmd/Ctrl+Shift+Z | Redo |
 * | ← | Frame step back (when paused) |
 * | → | Frame step forward (when paused) |
 * | Home | Go to start |
 * | End | Go to end |
 * | [ | Zoom out |
 * | ] | Zoom in |
 * | Escape | Deselect |
 */

const FRAME_DURATION = 1 / 30; // Assume 30fps
const JUMP_DURATION = 5; // 5 seconds for J/L keys

export function useEditorShortcuts() {
  const togglePlay = useEditorStore((state) => state.togglePlay);
  const pause = useEditorStore((state) => state.pause);
  const seekTo = useEditorStore((state) => state.seekTo);
  const currentTime = useEditorStore((state) => state.currentTime);
  const totalDuration = useEditorStore((state) => state.totalDuration);
  const isPlaying = useEditorStore((state) => state.isPlaying);
  const selectedClipId = useEditorStore((state) => state.selectedClipId);
  const clips = useEditorStore((state) => state.clips);
  const removeClip = useEditorStore((state) => state.removeClip);
  const trimClip = useEditorStore((state) => state.trimClip);
  const selectClip = useEditorStore((state) => state.selectClip);
  const undo = useEditorStore((state) => state.undo);
  const redo = useEditorStore((state) => state.redo);
  const zoomLevel = useEditorStore((state) => state.zoomLevel);
  const setZoomLevel = useEditorStore((state) => state.setZoomLevel);
  const clipPositions = useEditorStore((state) => state.clipPositions);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      // Don't handle shortcuts when typing in input fields
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        (e.target as HTMLElement).isContentEditable
      ) {
        return;
      }

      const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
      const cmdKey = isMac ? e.metaKey : e.ctrlKey;

      switch (e.key.toLowerCase()) {
        // Playback controls
        case ' ':
          e.preventDefault();
          togglePlay();
          break;

        case 'k':
          e.preventDefault();
          pause();
          break;

        case 'j':
          e.preventDefault();
          seekTo(Math.max(0, currentTime - JUMP_DURATION));
          break;

        case 'l':
          e.preventDefault();
          seekTo(Math.min(totalDuration, currentTime + JUMP_DURATION));
          break;

        // Frame stepping (when paused)
        case 'arrowleft':
          if (!isPlaying) {
            e.preventDefault();
            seekTo(Math.max(0, currentTime - FRAME_DURATION));
          }
          break;

        case 'arrowright':
          if (!isPlaying) {
            e.preventDefault();
            seekTo(Math.min(totalDuration, currentTime + FRAME_DURATION));
          }
          break;

        // Navigation
        case 'home':
          e.preventDefault();
          seekTo(0);
          break;

        case 'end':
          e.preventDefault();
          seekTo(totalDuration);
          break;

        // Trim controls
        case 'i':
          if (selectedClipId) {
            e.preventDefault();
            const clip = clips.find((c) => c.id === selectedClipId);
            const clipPos = clipPositions.find((p) => p.clip.id === selectedClipId);
            if (clip && clipPos && clip.atom) {
              // Calculate local time within clip
              const localTime = Math.max(0, currentTime - clipPos.startTime);
              const currentTrimStart = clip.trim_start_seconds ?? 0;
              const newTrimStart = currentTrimStart + localTime;
              trimClip(selectedClipId, newTrimStart, clip.trim_end_seconds);
            }
          }
          break;

        case 'o':
          if (selectedClipId) {
            e.preventDefault();
            const clip = clips.find((c) => c.id === selectedClipId);
            const clipPos = clipPositions.find((p) => p.clip.id === selectedClipId);
            if (clip && clipPos && clip.atom) {
              // Calculate local time within clip
              const localTime = Math.min(clipPos.duration, currentTime - clipPos.startTime);
              const currentTrimStart = clip.trim_start_seconds ?? 0;
              const newTrimEnd = currentTrimStart + localTime;
              trimClip(selectedClipId, clip.trim_start_seconds, newTrimEnd);
            }
          }
          break;

        // Delete selected clip
        case 'delete':
        case 'backspace':
          if (selectedClipId && !cmdKey) {
            e.preventDefault();
            removeClip(selectedClipId);
          }
          break;

        // Undo/Redo
        case 'z':
          if (cmdKey) {
            e.preventDefault();
            if (e.shiftKey) {
              redo();
            } else {
              undo();
            }
          }
          break;

        // Zoom controls
        case '[':
          e.preventDefault();
          setZoomLevel(Math.max(20, zoomLevel - 10));
          break;

        case ']':
          e.preventDefault();
          setZoomLevel(Math.min(200, zoomLevel + 10));
          break;

        // Escape to deselect
        case 'escape':
          e.preventDefault();
          selectClip(null);
          break;
      }
    },
    [
      togglePlay,
      pause,
      seekTo,
      currentTime,
      totalDuration,
      isPlaying,
      selectedClipId,
      clips,
      clipPositions,
      removeClip,
      trimClip,
      selectClip,
      undo,
      redo,
      zoomLevel,
      setZoomLevel,
    ]
  );

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [handleKeyDown]);
}

// Helper component to display keyboard shortcuts
export function KeyboardShortcutsHelp() {
  const shortcuts = [
    { key: 'Space', action: 'Play/Pause' },
    { key: 'K', action: 'Pause' },
    { key: 'J', action: 'Back 5s' },
    { key: 'L', action: 'Forward 5s' },
    { key: '←/→', action: 'Frame step' },
    { key: 'I', action: 'Set in-point' },
    { key: 'O', action: 'Set out-point' },
    { key: 'Del', action: 'Delete clip' },
    { key: '⌘Z', action: 'Undo' },
    { key: '⌘⇧Z', action: 'Redo' },
    { key: '[/]', action: 'Zoom' },
    { key: 'Esc', action: 'Deselect' },
  ];

  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
      {shortcuts.map(({ key, action }) => (
        <div key={key} className="flex items-center gap-2">
          <kbd className="px-1.5 py-0.5 bg-zinc-800 rounded text-zinc-400 font-mono text-[10px]">
            {key}
          </kbd>
          <span className="text-zinc-500">{action}</span>
        </div>
      ))}
    </div>
  );
}
