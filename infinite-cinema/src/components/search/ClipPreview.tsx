'use client';

import { useEffect, useRef, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { Download, Clock, Check } from 'lucide-react';
import type { AtomResult } from '@/hooks/use-search';

interface ClipPreviewProps {
  atom: AtomResult;
}

// Ghost Editor buffer: fetch extra seconds around the atom for editing flexibility
// User sees clip bounds visually, gets 5s lead-in and 10s tail for clean cuts
const CLIP_BUFFER = {
  BEFORE_SECONDS: 5,
  AFTER_SECONDS: 10,
};

export function ClipPreview({ atom }: ClipPreviewProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const { showToast } = useToast();

  // Calculate buffered clip bounds for preview and saving
  const startTime = Math.max(0, atom.start_time_seconds - CLIP_BUFFER.BEFORE_SECONDS);
  const endTime = atom.end_time_seconds + CLIP_BUFFER.AFTER_SECONDS;

  // S3 streaming URL with timestamp fragment for preview
  const videoUrl = atom.video_id ? `/api/videos/${atom.video_id}/proxy#t=${startTime}` : null;

  useEffect(() => {
    if (videoRef.current) {
      // Set video to start at the buffered start time
      videoRef.current.currentTime = startTime;
    }
  }, [startTime]);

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
      {/* Video Player - S3 Streaming with Buffer */}
      {videoUrl ? (
        <div className="relative bg-black rounded-lg overflow-hidden aspect-video">
          <video
            ref={videoRef}
            src={videoUrl}
            controls
            className="w-full h-full"
            preload="metadata"
          >
            Your browser does not support video playback.
          </video>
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
