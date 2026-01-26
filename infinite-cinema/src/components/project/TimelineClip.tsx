'use client';

import { useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { GripVertical, Trash2, Clock, Scissors, ChevronDown, ChevronUp, Move } from 'lucide-react';
import type { ProjectClipWithDetails, UpdateProjectClipRequest } from '@/lib/types/projects';

interface TimelineClipProps {
  clip: ProjectClipWithDetails;
  index: number;
  onRemove: () => void;
  onUpdate: (updates: UpdateProjectClipRequest) => void;
}

export function TimelineClip({ clip, index, onRemove, onUpdate }: TimelineClipProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [trimStart, setTrimStart] = useState(clip.trim_start_seconds ?? 0);
  const [trimEnd, setTrimEnd] = useState(clip.trim_end_seconds ?? 0);
  const [cropOffsetX, setCropOffsetX] = useState(clip.crop_offset_x ?? 0);
  const [cropOffsetY, setCropOffsetY] = useState(clip.crop_offset_y ?? 0);

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: clip.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  if (!clip.atom) return null;

  // Calculate actual times based on trim or atom defaults
  const atomDuration = clip.atom.end_time_seconds - clip.atom.start_time_seconds;
  const effectiveStart = trimStart || 0;
  const effectiveEnd = trimEnd || atomDuration;
  const duration = effectiveEnd - effectiveStart;

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleSave = () => {
    // Only save if values changed from defaults
    const updates: UpdateProjectClipRequest = {};

    if (trimStart > 0) {
      updates.trim_start_seconds = trimStart;
    } else {
      updates.trim_start_seconds = null;
    }

    if (trimEnd > 0 && trimEnd < atomDuration) {
      updates.trim_end_seconds = trimEnd;
    } else {
      updates.trim_end_seconds = null;
    }

    // Save crop offsets (for face-aware cropping in vertical exports)
    updates.crop_offset_x = cropOffsetX;
    updates.crop_offset_y = cropOffsetY;

    onUpdate(updates);
    setIsExpanded(false);
  };

  const isTrimmed = (clip.trim_start_seconds && clip.trim_start_seconds > 0) ||
                   (clip.trim_end_seconds && clip.trim_end_seconds < atomDuration);

  const hasCropOffset = (clip.crop_offset_x && clip.crop_offset_x !== 0) ||
                        (clip.crop_offset_y && clip.crop_offset_y !== 0);

  return (
    <div ref={setNodeRef} style={style}>
      <Card className={`transition-colors ${isExpanded ? 'ring-2 ring-primary' : 'hover:bg-accent/50'}`}>
        {/* Main Row */}
        <div className="p-3 flex items-center gap-3">
          {/* Drag Handle */}
          <div
            {...attributes}
            {...listeners}
            className="cursor-grab active:cursor-grabbing text-muted-foreground hover:text-foreground"
          >
            <GripVertical className="h-5 w-5" />
          </div>

          {/* Index */}
          <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center text-sm font-medium">
            {index + 1}
          </div>

          {/* Clip Info */}
          <div className="flex-1 min-w-0">
            <div className="font-medium truncate">{clip.atom.action}</div>
            {clip.atom.transcript_excerpt && (
              <div className="text-sm text-muted-foreground truncate">
                {clip.atom.transcript_excerpt}
              </div>
            )}
          </div>

          {/* Duration */}
          <div className="flex items-center gap-1 text-sm text-muted-foreground">
            <Clock className="h-4 w-4" />
            {formatTime(duration)}
          </div>

          {/* Trimmed indicator */}
          {isTrimmed && (
            <div className="px-2 py-1 rounded bg-yellow-500/10 text-yellow-500 text-xs font-medium flex items-center gap-1">
              <Scissors className="h-3 w-3" />
              Trimmed
            </div>
          )}

          {/* Crop offset indicator */}
          {hasCropOffset && (
            <div className="px-2 py-1 rounded bg-blue-500/10 text-blue-500 text-xs font-medium flex items-center gap-1">
              <Move className="h-3 w-3" />
              Cropped
            </div>
          )}

          {/* Expand/Trim Button */}
          <Button
            variant="ghost"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              setIsExpanded(!isExpanded);
            }}
          >
            {isExpanded ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </Button>

          {/* Remove Button */}
          <Button
            variant="ghost"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              if (confirm('Remove this clip from timeline?')) {
                onRemove();
              }
            }}
            className="text-destructive hover:text-destructive hover:bg-destructive/10"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>

        {/* Expanded Trim Controls */}
        {isExpanded && (
          <div className="border-t p-4 space-y-4 bg-muted/30">
            <div className="text-sm font-medium flex items-center gap-2">
              <Scissors className="h-4 w-4" />
              Trim Controls
            </div>

            <div className="grid grid-cols-2 gap-4">
              {/* Start Trim */}
              <div className="space-y-2">
                <label className="text-sm text-muted-foreground">Trim Start</label>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min={0}
                    max={atomDuration - 0.5}
                    step={0.1}
                    value={trimStart}
                    onChange={(e) => setTrimStart(parseFloat(e.target.value))}
                    className="flex-1"
                  />
                  <span className="text-sm font-mono w-12">
                    {formatTime(trimStart)}
                  </span>
                </div>
              </div>

              {/* End Trim */}
              <div className="space-y-2">
                <label className="text-sm text-muted-foreground">Trim End</label>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min={trimStart + 0.5}
                    max={atomDuration}
                    step={0.1}
                    value={trimEnd || atomDuration}
                    onChange={(e) => setTrimEnd(parseFloat(e.target.value))}
                    className="flex-1"
                  />
                  <span className="text-sm font-mono w-12">
                    {formatTime(trimEnd || atomDuration)}
                  </span>
                </div>
              </div>
            </div>

            {/* Preview info */}
            <div className="text-xs text-muted-foreground">
              Original: {formatTime(atomDuration)} → Trimmed: {formatTime(duration)}
            </div>

            {/* Crop Offset Controls (for vertical/square exports) */}
            <div className="pt-4 border-t space-y-4">
              <div className="text-sm font-medium flex items-center gap-2">
                <Move className="h-4 w-4" />
                Face Position (for 9:16 and 1:1 exports)
              </div>

              <div className="grid grid-cols-2 gap-4">
                {/* Horizontal Position */}
                <div className="space-y-2">
                  <label className="text-sm text-muted-foreground">Horizontal Position</label>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">←</span>
                    <input
                      type="range"
                      min={-100}
                      max={100}
                      step={5}
                      value={cropOffsetX}
                      onChange={(e) => setCropOffsetX(parseInt(e.target.value))}
                      className="flex-1"
                    />
                    <span className="text-xs text-muted-foreground">→</span>
                    <span className="text-sm font-mono w-10 text-center">
                      {cropOffsetX > 0 ? '+' : ''}{cropOffsetX}
                    </span>
                  </div>
                </div>

                {/* Vertical Position */}
                <div className="space-y-2">
                  <label className="text-sm text-muted-foreground">Vertical Position</label>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">↑</span>
                    <input
                      type="range"
                      min={-100}
                      max={100}
                      step={5}
                      value={cropOffsetY}
                      onChange={(e) => setCropOffsetY(parseInt(e.target.value))}
                      className="flex-1"
                    />
                    <span className="text-xs text-muted-foreground">↓</span>
                    <span className="text-sm font-mono w-10 text-center">
                      {cropOffsetY > 0 ? '+' : ''}{cropOffsetY}
                    </span>
                  </div>
                </div>
              </div>

              <div className="text-xs text-muted-foreground">
                Adjust to keep faces centered when exporting to vertical or square formats.
                <br />
                0 = center crop, negative = shift left/up, positive = shift right/down
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex gap-2 pt-4 border-t">
              <Button
                size="sm"
                onClick={handleSave}
              >
                Apply Changes
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setTrimStart(0);
                  setTrimEnd(atomDuration);
                  setCropOffsetX(0);
                  setCropOffsetY(0);
                }}
              >
                Reset All
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setIsExpanded(false)}
              >
                Cancel
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
