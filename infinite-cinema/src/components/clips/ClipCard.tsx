'use client';

import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Clock, Trash2, FolderOpen } from 'lucide-react';
import type { SavedClipWithDetails } from '@/lib/types/clips';

interface ClipCardProps {
  clip: SavedClipWithDetails;
  onDelete?: () => void;
  onEdit?: () => void;
}

export function ClipCard({ clip, onDelete, onEdit }: ClipCardProps) {
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const startTime = clip.custom_start_seconds ?? clip.atom?.start_time_seconds ?? 0;
  const endTime = clip.custom_end_seconds ?? clip.atom?.end_time_seconds ?? 0;
  const duration = Math.round(endTime - startTime);

  return (
    <Card className="p-4 hover:shadow-lg transition-shadow">
      {/* Video Title */}
      {clip.atom?.video && (
        <div className="text-xs text-muted-foreground mb-2 font-medium">
          {clip.atom.video.title}
        </div>
      )}

      {/* Action */}
      {clip.atom && (
        <div className="font-semibold text-lg mb-2">{clip.atom.action}</div>
      )}

      {/* Transcript */}
      {clip.atom?.transcript_excerpt && (
        <div className="text-sm bg-muted/50 p-2 rounded mb-3 line-clamp-2">
          {clip.atom.transcript_excerpt}
        </div>
      )}

      {/* Notes */}
      {clip.notes && (
        <div className="text-sm text-muted-foreground mb-3 italic">
          {clip.notes}
        </div>
      )}

      {/* Metadata */}
      <div className="flex flex-wrap gap-2 mb-3">
        {clip.folder && (
          <Badge
            variant="outline"
            style={{ borderColor: clip.folder.color || undefined }}
          >
            <FolderOpen className="h-3 w-3 mr-1" />
            {clip.folder.name}
          </Badge>
        )}
        {clip.atom?.emotion && (
          <Badge variant="secondary" className="capitalize">
            {clip.atom.emotion}
          </Badge>
        )}
        <Badge variant="outline">{clip.aspect_ratio}</Badge>
        {clip.tags.map((tag) => (
          <Badge key={tag} variant="outline">
            #{tag}
          </Badge>
        ))}
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {duration}s
          </span>
          <span>
            {formatTime(startTime)} - {formatTime(endTime)}
          </span>
        </div>

        <div className="flex gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={onEdit}
          >
            Edit
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={onDelete}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </Card>
  );
}
