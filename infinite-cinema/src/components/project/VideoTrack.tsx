'use client';

import { useState, useCallback, useEffect } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, Trash2 } from 'lucide-react';
import type { ClipPosition } from '@/stores/editor-store';

const TRACK_HEIGHT = 80;
const TRACK_LABEL_WIDTH = 64;

interface VideoTrackProps {
  clipPositions: ClipPosition[];
  zoomLevel: number;
  selectedClipId: string | null;
  onSelectClip: (clipId: string | null) => void;
  onRemoveClip: (clipId: string) => void;
  onTrimClip: (clipId: string, trimStart: number | null, trimEnd: number | null) => void;
}

interface TimelineClipBlockProps {
  clipPosition: ClipPosition;
  zoomLevel: number;
  isSelected: boolean;
  onSelect: () => void;
  onRemove: () => void;
  onTrim: (trimStart: number | null, trimEnd: number | null) => void;
}

function TimelineClipBlock({
  clipPosition,
  zoomLevel,
  isSelected,
  onSelect,
  onRemove,
  onTrim,
}: TimelineClipBlockProps) {
  const { clip, startTime, duration } = clipPosition;

  // Trim state - when actively trimming, disable drag
  const [trimState, setTrimState] = useState<{
    side: 'left' | 'right';
    startX: number;
    startTrimStart: number;
    startTrimEnd: number;
  } | null>(null);

  // Compute values
  const atomDuration = clip.atom ? clip.atom.end_time_seconds - clip.atom.start_time_seconds : 0;
  const currentTrimStart = clip.trim_start_seconds ?? 0;
  const currentTrimEnd = clip.trim_end_seconds ?? atomDuration;
  const clipWidth = Math.max(duration * zoomLevel, 50); // Min 50px width for usability

  // dnd-kit sortable - DISABLED when trimming
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: clip.id,
    disabled: trimState !== null,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    width: clipWidth,
    left: startTime * zoomLevel,
    opacity: isDragging ? 0.5 : 1,
  };

  // Start trimming
  const handleTrimMouseDown = useCallback((e: React.MouseEvent, side: 'left' | 'right') => {
    e.preventDefault();
    e.stopPropagation();
    onSelect();

    setTrimState({
      side,
      startX: e.clientX,
      startTrimStart: currentTrimStart,
      startTrimEnd: currentTrimEnd,
    });
  }, [currentTrimStart, currentTrimEnd, onSelect]);

  // Handle trim mouse move/up with document listeners
  useEffect(() => {
    if (!trimState) return;

    const handleMouseMove = (e: MouseEvent) => {
      const deltaX = e.clientX - trimState.startX;
      const deltaSeconds = deltaX / zoomLevel;

      if (trimState.side === 'left') {
        const newTrimStart = Math.max(
          0,
          Math.min(trimState.startTrimStart + deltaSeconds, trimState.startTrimEnd - 0.5)
        );
        onTrim(newTrimStart, trimState.startTrimEnd);
      } else {
        const newTrimEnd = Math.max(
          trimState.startTrimStart + 0.5,
          Math.min(trimState.startTrimEnd + deltaSeconds, atomDuration)
        );
        onTrim(trimState.startTrimStart, newTrimEnd);
      }
    };

    const handleMouseUp = () => {
      setTrimState(null);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [trimState, zoomLevel, atomDuration, onTrim]);

  // Early return if no atom
  if (!clip.atom) return null;

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const isTrimming = trimState !== null;

  return (
    <div
      ref={setNodeRef}
      className={`absolute top-0 h-full rounded-md overflow-visible group ${
        isSelected
          ? 'ring-2 ring-blue-500 shadow-lg shadow-blue-500/20 z-20'
          : 'hover:ring-1 hover:ring-white/30 z-10'
      } ${isTrimming ? 'z-50' : ''}`}
      style={style}
    >
      {/* LEFT TRIM HANDLE - OUTSIDE the draggable area */}
      <div
        className={`absolute -left-1 top-0 bottom-0 w-3 cursor-col-resize z-50 flex items-center justify-center
          ${trimState?.side === 'left' ? 'bg-yellow-500/80' : 'hover:bg-yellow-500/50'}
          rounded-l transition-colors`}
        onMouseDown={(e) => handleTrimMouseDown(e, 'left')}
      >
        <div className="w-1 h-10 bg-white rounded-full shadow" />
      </div>

      {/* MAIN CLIP BODY - Draggable */}
      <div
        {...attributes}
        {...listeners}
        className={`relative h-full mx-2 bg-gradient-to-b from-blue-600 to-blue-800 rounded
          ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
      >
        {/* Gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/20 rounded pointer-events-none" />

        {/* Clip info */}
        <div className="absolute inset-0 p-2 flex flex-col justify-between pointer-events-none">
          <div className="flex items-center gap-1">
            <GripVertical className="h-3 w-3 text-white/60 flex-shrink-0" />
            <span className="text-xs font-medium text-white truncate">
              {clip.atom.action}
            </span>
          </div>
          <span className="text-xs text-white/70">{formatTime(duration)}</span>
        </div>

        {/* Delete button */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          onMouseDown={(e) => e.stopPropagation()}
          className={`absolute top-1 right-1 p-1.5 rounded bg-red-500 hover:bg-red-600 text-white
            transition-opacity z-50 ${isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}
          title="Delete (Del key)"
        >
          <Trash2 className="h-3 w-3" />
        </button>
      </div>

      {/* RIGHT TRIM HANDLE - OUTSIDE the draggable area */}
      <div
        className={`absolute -right-1 top-0 bottom-0 w-3 cursor-col-resize z-50 flex items-center justify-center
          ${trimState?.side === 'right' ? 'bg-yellow-500/80' : 'hover:bg-yellow-500/50'}
          rounded-r transition-colors`}
        onMouseDown={(e) => handleTrimMouseDown(e, 'right')}
      >
        <div className="w-1 h-10 bg-white rounded-full shadow" />
      </div>
    </div>
  );
}

export function VideoTrack({
  clipPositions,
  zoomLevel,
  selectedClipId,
  onSelectClip,
  onRemoveClip,
  onTrimClip,
}: VideoTrackProps) {
  const totalDuration = clipPositions.length > 0
    ? clipPositions[clipPositions.length - 1].endTime
    : 0;

  const trackWidth = Math.max((totalDuration + 10) * zoomLevel, 800 - TRACK_LABEL_WIDTH);

  // Keyboard shortcut for delete
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedClipId) {
        e.preventDefault();
        onRemoveClip(selectedClipId);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedClipId, onRemoveClip]);

  return (
    <div className="flex" style={{ height: TRACK_HEIGHT }}>
      {/* Track label */}
      <div
        className="flex-shrink-0 bg-zinc-800 border-r border-zinc-700 flex items-center justify-center"
        style={{ width: TRACK_LABEL_WIDTH }}
      >
        <span className="text-xs text-zinc-400 font-medium">Video</span>
      </div>

      {/* Track content */}
      <div
        className="relative bg-zinc-800/50 flex-1"
        style={{ width: trackWidth }}
        onClick={() => onSelectClip(null)}
      >
        {clipPositions.map((pos) => (
          <TimelineClipBlock
            key={pos.clip.id}
            clipPosition={pos}
            zoomLevel={zoomLevel}
            isSelected={selectedClipId === pos.clip.id}
            onSelect={() => onSelectClip(pos.clip.id)}
            onRemove={() => onRemoveClip(pos.clip.id)}
            onTrim={(trimStart, trimEnd) => onTrimClip(pos.clip.id, trimStart, trimEnd)}
          />
        ))}
      </div>
    </div>
  );
}

export { TRACK_HEIGHT, TRACK_LABEL_WIDTH };
