'use client';

import { TimelineClip } from './TimelineClip';
import type { ProjectClipWithDetails, UpdateProjectClipRequest } from '@/lib/types/projects';

interface TimelineProps {
  clips: ProjectClipWithDetails[];
  onRemoveClip: (clipId: string) => void;
  onUpdateClip: (clipId: string, updates: UpdateProjectClipRequest) => void;
}

export function Timeline({ clips, onRemoveClip, onUpdateClip }: TimelineProps) {
  return (
    <div className="space-y-2">
      {clips.map((clip, index) => (
        <TimelineClip
          key={clip.id}
          clip={clip}
          index={index}
          onRemove={() => onRemoveClip(clip.id)}
          onUpdate={(updates) => onUpdateClip(clip.id, updates)}
        />
      ))}
    </div>
  );
}
