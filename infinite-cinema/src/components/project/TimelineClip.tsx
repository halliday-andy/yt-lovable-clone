'use client';

import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { GripVertical, Trash2, Clock } from 'lucide-react';
import type { ProjectClipWithDetails, UpdateProjectClipRequest } from '@/lib/types/projects';

interface TimelineClipProps {
  clip: ProjectClipWithDetails;
  index: number;
  onRemove: () => void;
  onUpdate: (updates: UpdateProjectClipRequest) => void;
}

export function TimelineClip({ clip, index, onRemove, onUpdate }: TimelineClipProps) {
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

  const startTime = clip.trim_start_seconds ?? clip.atom.start_time_seconds;
  const endTime = clip.trim_end_seconds ?? clip.atom.end_time_seconds;
  const duration = endTime - startTime;

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div ref={setNodeRef} style={style}>
      <Card className="p-3 flex items-center gap-3 hover:bg-accent/50 transition-colors">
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

        {/* Aspect Ratio Badge */}
        {clip.aspect_ratio !== '16:9' && (
          <div className="px-2 py-1 rounded bg-primary/10 text-primary text-xs font-medium">
            {clip.aspect_ratio}
          </div>
        )}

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
      </Card>
    </div>
  );
}
