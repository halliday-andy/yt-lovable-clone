'use client';

import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Clock, AlertCircle, Shield } from 'lucide-react';
import type { AtomResult } from '@/hooks/use-search';

interface AtomCardProps {
  atom: AtomResult;
  onClick?: () => void;
}

export function AtomCard({ atom, onClick }: AtomCardProps) {
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const similarityPercent = Math.round(atom.similarity * 100);

  return (
    <Card
      className="p-4 hover:shadow-lg transition-shadow cursor-pointer"
      onClick={onClick}
    >
      {/* Video Title */}
      {atom.video && (
        <div className="text-xs text-muted-foreground mb-2 font-medium">
          {atom.video.title}
        </div>
      )}

      {/* Action (Main Content) */}
      <div className="font-semibold text-lg mb-2">{atom.action}</div>

      {/* Thought Signature */}
      {atom.thought_signature && (
        <div className="text-sm text-muted-foreground italic mb-3">
          &ldquo;{atom.thought_signature}&rdquo;
        </div>
      )}

      {/* Transcript Excerpt */}
      {atom.transcript_excerpt && (
        <div className="text-sm bg-muted/50 p-2 rounded mb-3">
          {atom.transcript_excerpt}
        </div>
      )}

      {/* Metadata Badges */}
      <div className="flex flex-wrap gap-2 mb-3">
        {atom.emotion && (
          <Badge variant="secondary" className="capitalize">
            {atom.emotion}
          </Badge>
        )}
        {atom.emotional_valence && (
          <Badge variant="outline" className="capitalize">
            {atom.emotional_valence}
          </Badge>
        )}
        {atom.shot_type && (
          <Badge variant="outline">{atom.shot_type}</Badge>
        )}
        {atom.camera_movement && atom.camera_movement !== 'Static' && (
          <Badge variant="outline">{atom.camera_movement}</Badge>
        )}
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {formatTime(atom.start_time_seconds)} - {formatTime(atom.end_time_seconds)}
          </span>
          <span className="flex items-center gap-1">
            <Shield className="h-3 w-3" />
            {similarityPercent}% match
          </span>
        </div>
      </div>
    </Card>
  );
}
