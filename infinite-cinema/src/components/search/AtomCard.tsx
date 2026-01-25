'use client';

import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Clock, AlertCircle, Shield, Check } from 'lucide-react';
import type { AtomResult } from '@/hooks/use-search';

interface AtomCardProps {
  atom: AtomResult;
  onClick?: () => void;
  isSelected?: boolean;
  onSelect?: (atomId: string, selected: boolean) => void;
}

export function AtomCard({ atom, onClick, isSelected, onSelect }: AtomCardProps) {
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const similarityPercent = Math.round(atom.similarity * 100);

  const handleCardClick = (e: React.MouseEvent) => {
    // If clicking checkbox area, don't trigger card click
    if ((e.target as HTMLElement).closest('.checkbox-area')) {
      return;
    }
    onClick?.();
  };

  const handleCheckboxClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onSelect?.(atom.id, !isSelected);
  };

  return (
    <Card
      className={`p-4 hover:shadow-lg transition-all cursor-pointer relative ${
        isSelected ? 'ring-2 ring-primary' : ''
      }`}
      onClick={handleCardClick}
    >
      {/* Selection Checkbox */}
      {onSelect && (
        <div
          className="checkbox-area absolute top-2 right-2 z-10"
          onClick={handleCheckboxClick}
        >
          <div
            className={`w-6 h-6 rounded border-2 flex items-center justify-center transition-colors ${
              isSelected
                ? 'bg-primary border-primary text-primary-foreground'
                : 'border-muted-foreground hover:border-primary'
            }`}
          >
            {isSelected && <Check className="h-4 w-4" />}
          </div>
        </div>
      )}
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
