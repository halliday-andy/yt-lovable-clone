'use client';

import { useEffect, useRef, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { Download, Clock, Check, Loader2 } from 'lucide-react';
import type { AtomResult } from '@/hooks/use-search';

interface ClipPreviewProps {
  atom: AtomResult;
}

// Ghost Editor buffer: the preview API extracts +5s before, +10s after
// The video file itself is pre-trimmed, so we start at 0
const CLIP_BUFFER = {
  BEFORE_SECONDS: 5,
  AFTER_SECONDS: 10,
};

export function ClipPreview({ atom }: ClipPreviewProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const { showToast } = useToast();

  // Use the buffered preview endpoint - extracts just the clip segment from S3
  // This is MUCH faster than loading the full 37-minute video
  const videoUrl = atom.id ? `/api/clips/preview/${atom.id}` : null;

  useEffect(() => {
    if (videoRef.current) {
      // The preview is already trimmed - start at the buffer point (5s in)
      // This shows the actual atom start, with 5s before available for scrubbing back
      videoRef.current.currentTime = CLIP_BUFFER.BEFORE_SECONDS;
    }
  }, [atom.id]);

  const handleLoadStart = () => {
    setIsLoading(true);
    setHasError(false);
  };

  const handleCanPlay = () => {
    setIsLoading(false);
  };

  const handleError = () => {
    setIsLoading(false);
    setHasError(true);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleSaveClip = async () => {
    setIsSaving(true);
    try {
      const response = await fetch('/api/clips', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          atom_id: atom.id,
        }),
      });

      if (response.ok) {
        setIsSaved(true);
        showToast('Clip saved successfully!', 'success');
      } else if (response.status === 409) {
        // Already saved
        setIsSaved(true);
        showToast('Clip already saved', 'info');
      } else {
        const data = await response.json();
        throw new Error(data.error || 'Failed to save clip');
      }
    } catch (error) {
      console.error('Save clip error:', error);
      showToast(error instanceof Error ? error.message : 'Failed to save clip', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Video Player - Buffered Clip Preview */}
      {videoUrl ? (
        <div className="relative bg-black rounded-lg overflow-hidden aspect-video">
          {isLoading && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/80 z-10">
              <div className="text-center">
                <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">Loading clip preview...</p>
              </div>
            </div>
          )}
          {hasError ? (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="text-center">
                <p className="text-muted-foreground mb-2">Failed to load preview</p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setHasError(false);
                    setIsLoading(true);
                    if (videoRef.current) {
                      videoRef.current.load();
                    }
                  }}
                >
                  Retry
                </Button>
              </div>
            </div>
          ) : (
            <video
              ref={videoRef}
              src={videoUrl}
              controls
              className="w-full h-full"
              preload="auto"
              onLoadStart={handleLoadStart}
              onCanPlay={handleCanPlay}
              onError={handleError}
            >
              Your browser does not support video playback.
            </video>
          )}
        </div>
      ) : (
        <div className="bg-muted rounded-lg aspect-video flex items-center justify-center">
          <p className="text-muted-foreground">Video preview not available</p>
        </div>
      )}

      {/* Atom Metadata */}
      <div className="space-y-3">
        {/* Action */}
        <div>
          <h3 className="font-semibold text-lg">{atom.action}</h3>
        </div>

        {/* Thought Signature */}
        {atom.thought_signature && (
          <div className="text-sm text-muted-foreground italic">
            &ldquo;{atom.thought_signature}&rdquo;
          </div>
        )}

        {/* Transcript */}
        {atom.transcript_excerpt && (
          <div className="bg-muted/50 p-3 rounded-lg">
            <div className="text-sm font-medium mb-1">Transcript:</div>
            <div className="text-sm">{atom.transcript_excerpt}</div>
          </div>
        )}

        {/* Metadata Badges */}
        <div className="flex flex-wrap gap-2">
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

        {/* Timing Info */}
        <div className="flex items-center gap-4 text-sm text-muted-foreground">
          <span className="flex items-center gap-1">
            <Clock className="h-4 w-4" />
            {formatTime(atom.start_time_seconds)} - {formatTime(atom.end_time_seconds)}
          </span>
          <span>
            Duration: {Math.round(atom.end_time_seconds - atom.start_time_seconds)}s
          </span>
          <span>
            Match: {Math.round(atom.similarity * 100)}%
          </span>
        </div>

        {/* Actions */}
        <div className="flex gap-2 pt-2">
          <Button
            onClick={handleSaveClip}
            className="flex-1"
            disabled={isSaving || isSaved}
            variant={isSaved ? 'secondary' : 'default'}
          >
            {isSaved ? (
              <>
                <Check className="mr-2 h-4 w-4" />
                Saved
              </>
            ) : (
              <>
                <Download className="mr-2 h-4 w-4" />
                {isSaving ? 'Saving...' : 'Save Clip'}
              </>
            )}
          </Button>
        </div>

        {/* Buffer Info */}
        <div className="text-xs text-muted-foreground">
          Note: Video includes ±{CLIP_BUFFER.BEFORE_SECONDS}s buffer for context
        </div>
      </div>
    </div>
  );
}
