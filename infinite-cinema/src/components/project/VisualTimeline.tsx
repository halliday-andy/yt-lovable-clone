'use client';

import { useRef, useState, useEffect, useCallback } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Trash2, GripVertical, Volume2 } from 'lucide-react';
import type { ProjectClipWithDetails, UpdateProjectClipRequest } from '@/lib/types/projects';

// Pixels per second - controls zoom level
const PIXELS_PER_SECOND = 20;
const TRACK_HEIGHT = 80;
const THUMBNAIL_WIDTH = 120;

interface VisualTimelineProps {
  clips: ProjectClipWithDetails[];
  onRemoveClip: (clipId: string) => void;
  onUpdateClip: (clipId: string, updates: UpdateProjectClipRequest) => void;
  onReorderClips: (clipIds: string[]) => void;
  currentTime?: number;
  onSeek?: (time: number) => void;
  selectedClipId?: string;
  onSelectClip?: (clipId: string | null) => void;
}

interface TimelineClipBlockProps {
  clip: ProjectClipWithDetails;
  startOffset: number; // Cumulative start time in the timeline
  onRemove: () => void;
  onUpdate: (updates: UpdateProjectClipRequest) => void;
  isSelected: boolean;
  onSelect: () => void;
}

/**
 * Visual representation of a single clip on the timeline
 */
function TimelineClipBlock({
  clip,
  startOffset,
  onRemove,
  onUpdate,
  isSelected,
  onSelect,
}: TimelineClipBlockProps) {
  const clipRef = useRef<HTMLDivElement>(null);
  const [isDraggingLeft, setIsDraggingLeft] = useState(false);
  const [isDraggingRight, setIsDraggingRight] = useState(false);
  const [localTrimStart, setLocalTrimStart] = useState(clip.trim_start_seconds ?? 0);
  const [localTrimEnd, setLocalTrimEnd] = useState<number | null>(clip.trim_end_seconds);

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: clip.id });

  if (!clip.atom) return null;

  const atomDuration = clip.atom.end_time_seconds - clip.atom.start_time_seconds;
  const effectiveTrimStart = localTrimStart;
  const effectiveTrimEnd = localTrimEnd ?? atomDuration;
  const clipDuration = effectiveTrimEnd - effectiveTrimStart;
  const clipWidth = clipDuration * PIXELS_PER_SECOND;

  // Generate thumbnail URL (use video poster or frame from clip)
  const thumbnailUrl = clip.atom.video?.supabase_proxy_path
    ? `/api/videos/${clip.atom.video_id}/thumbnail`
    : null;

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    width: clipWidth,
    left: startOffset * PIXELS_PER_SECOND,
    opacity: isDragging ? 0.5 : 1,
  };

  // Handle trim drag start
  const handleTrimStart = (e: React.MouseEvent, side: 'left' | 'right') => {
    e.stopPropagation();
    e.preventDefault();

    if (side === 'left') {
      setIsDraggingLeft(true);
    } else {
      setIsDraggingRight(true);
    }

    const startX = e.clientX;
    const startTrimStart = effectiveTrimStart;
    const startTrimEnd = effectiveTrimEnd;

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const deltaX = moveEvent.clientX - startX;
      const deltaSeconds = deltaX / PIXELS_PER_SECOND;

      if (side === 'left') {
        // Trim from start
        const newTrimStart = Math.max(0, Math.min(startTrimStart + deltaSeconds, startTrimEnd - 0.5));
        setLocalTrimStart(newTrimStart);
      } else {
        // Trim from end
        const newTrimEnd = Math.max(startTrimStart + 0.5, Math.min(startTrimEnd + deltaSeconds, atomDuration));
        setLocalTrimEnd(newTrimEnd);
      }
    };

    const handleMouseUp = () => {
      setIsDraggingLeft(false);
      setIsDraggingRight(false);

      // Save the trim values
      onUpdate({
        trim_start_seconds: localTrimStart > 0 ? localTrimStart : null,
        trim_end_seconds: (localTrimEnd ?? atomDuration) < atomDuration ? localTrimEnd : null,
      });

      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };

  // Format time display
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div
      ref={setNodeRef}
      className={`absolute top-0 h-full rounded-md overflow-hidden cursor-pointer transition-shadow ${
        isSelected ? 'ring-2 ring-primary shadow-lg' : 'hover:ring-1 hover:ring-white/50'
      }`}
      style={style}
      onClick={onSelect}
    >
      {/* Clip visual representation */}
      <div className="relative h-full bg-gradient-to-b from-blue-600/80 to-blue-800/80 border border-blue-400/30">
        {/* Thumbnail strip - repeating pattern */}
        <div
          className="absolute inset-0 opacity-60"
          style={{
            backgroundImage: thumbnailUrl ? `url(${thumbnailUrl})` : undefined,
            backgroundSize: `${THUMBNAIL_WIDTH}px 100%`,
            backgroundRepeat: 'repeat-x',
          }}
        />

        {/* Gradient overlay for readability */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/30" />

        {/* Clip info overlay */}
        <div className="absolute inset-x-0 top-0 p-1.5 flex items-center gap-1">
          {/* Drag handle */}
          <div
            {...attributes}
            {...listeners}
            className="cursor-grab active:cursor-grabbing p-0.5 rounded hover:bg-white/20"
          >
            <GripVertical className="h-3 w-3 text-white/70" />
          </div>
          <span className="text-xs font-medium text-white truncate flex-1">
            {clip.atom.action}
          </span>
        </div>

        {/* Duration label */}
        <div className="absolute inset-x-0 bottom-0 p-1.5 flex items-center justify-between">
          <span className="text-xs text-white/70">{formatTime(clipDuration)}</span>
          {/* Audio indicator */}
          <Volume2 className="h-3 w-3 text-white/50" />
        </div>

        {/* Left trim handle */}
        <div
          className={`absolute left-0 top-0 bottom-0 w-2 cursor-ew-resize group ${
            isDraggingLeft ? 'bg-yellow-500' : 'hover:bg-yellow-500/50'
          }`}
          onMouseDown={(e) => handleTrimStart(e, 'left')}
        >
          <div className="absolute inset-y-2 left-0.5 w-0.5 bg-white/50 rounded-full" />
        </div>

        {/* Right trim handle */}
        <div
          className={`absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize group ${
            isDraggingRight ? 'bg-yellow-500' : 'hover:bg-yellow-500/50'
          }`}
          onMouseDown={(e) => handleTrimStart(e, 'right')}
        >
          <div className="absolute inset-y-2 right-0.5 w-0.5 bg-white/50 rounded-full" />
        </div>

        {/* Delete button (visible on hover/select) */}
        {isSelected && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              if (confirm('Remove this clip?')) onRemove();
            }}
            className="absolute top-1 right-1 p-1 rounded bg-red-500/80 hover:bg-red-500 text-white"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Visual Timeline - horizontal timeline like professional video editors
 *
 * Features:
 * - Clips shown as blocks proportional to their duration
 * - Drag to reorder clips
 * - Drag handles on edges to trim
 * - Playhead for current position
 * - Time ruler with markers
 */
export function VisualTimeline({
  clips,
  onRemoveClip,
  onUpdateClip,
  onReorderClips,
  currentTime = 0,
  onSeek,
  selectedClipId,
  onSelectClip,
}: VisualTimelineProps) {
  const timelineRef = useRef<HTMLDivElement>(null);
  const [isDraggingPlayhead, setIsDraggingPlayhead] = useState(false);

  // Calculate cumulative start times for each clip
  const clipPositions = clips.reduce<{ clip: ProjectClipWithDetails; start: number; end: number }[]>(
    (acc, clip) => {
      const prevEnd = acc.length > 0 ? acc[acc.length - 1].end : 0;
      const duration = clip.atom
        ? (clip.trim_end_seconds ?? clip.atom.end_time_seconds) -
          (clip.trim_start_seconds ?? 0)
        : 0;
      acc.push({ clip, start: prevEnd, end: prevEnd + duration });
      return acc;
    },
    []
  );

  const totalDuration = clipPositions.length > 0 ? clipPositions[clipPositions.length - 1].end : 0;
  const timelineWidth = Math.max(totalDuration * PIXELS_PER_SECOND, 800);

  // Generate time markers (every 5 seconds)
  const timeMarkers: number[] = [];
  for (let t = 0; t <= totalDuration + 5; t += 5) {
    timeMarkers.push(t);
  }

  // Handle playhead drag
  const handlePlayheadDrag = useCallback((e: React.MouseEvent) => {
    if (!timelineRef.current || !onSeek) return;

    const rect = timelineRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left + timelineRef.current.scrollLeft;
    const time = Math.max(0, Math.min(x / PIXELS_PER_SECOND, totalDuration));
    onSeek(time);
  }, [onSeek, totalDuration]);

  // Handle click to seek
  const handleTimelineClick = (e: React.MouseEvent) => {
    // Only seek if clicking on empty space (not on a clip)
    if ((e.target as HTMLElement).closest('.timeline-clip')) return;
    handlePlayheadDrag(e);
  };

  // Format time for ruler
  const formatRulerTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="bg-zinc-900 rounded-lg border border-zinc-700 overflow-hidden">
      {/* Time ruler */}
      <div className="h-6 bg-zinc-800 border-b border-zinc-700 overflow-x-auto" style={{ width: '100%' }}>
        <div className="relative h-full" style={{ width: timelineWidth }}>
          {timeMarkers.map((t) => (
            <div
              key={t}
              className="absolute top-0 h-full flex flex-col items-center"
              style={{ left: t * PIXELS_PER_SECOND }}
            >
              <span className="text-[10px] text-zinc-400 px-1">{formatRulerTime(t)}</span>
              <div className="flex-1 w-px bg-zinc-600" />
            </div>
          ))}
        </div>
      </div>

      {/* Timeline tracks container */}
      <div
        ref={timelineRef}
        className="overflow-x-auto overflow-y-hidden"
        onClick={handleTimelineClick}
        style={{ height: TRACK_HEIGHT + 40 }}
      >
        <div className="relative" style={{ width: timelineWidth, height: '100%' }}>
          {/* Video track */}
          <div
            className="absolute left-0 right-0 bg-zinc-800/50"
            style={{ top: 20, height: TRACK_HEIGHT }}
          >
            {/* Track label */}
            <div className="absolute -left-0 top-0 bottom-0 w-16 bg-zinc-800 border-r border-zinc-700 flex items-center justify-center">
              <span className="text-xs text-zinc-400 font-medium">Video</span>
            </div>

            {/* Clip blocks */}
            <div className="absolute left-16 right-0 top-0 bottom-0">
              {clipPositions.map(({ clip, start }) => (
                <TimelineClipBlock
                  key={clip.id}
                  clip={clip}
                  startOffset={start}
                  onRemove={() => onRemoveClip(clip.id)}
                  onUpdate={(updates) => onUpdateClip(clip.id, updates)}
                  isSelected={selectedClipId === clip.id}
                  onSelect={() => onSelectClip?.(clip.id)}
                />
              ))}
            </div>
          </div>

          {/* Playhead */}
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-red-500 z-20 cursor-ew-resize"
            style={{ left: 16 + currentTime * PIXELS_PER_SECOND }}
            onMouseDown={(e) => {
              e.preventDefault();
              setIsDraggingPlayhead(true);
            }}
          >
            {/* Playhead handle */}
            <div className="absolute -top-1 left-1/2 -translate-x-1/2 w-3 h-3 bg-red-500 rounded-b-sm" />
          </div>
        </div>
      </div>

      {/* Empty state */}
      {clips.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="text-center text-zinc-500">
            <p className="text-sm">Drag clips here to build your timeline</p>
          </div>
        </div>
      )}
    </div>
  );
}
