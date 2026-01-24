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

// Ghost Editor buffer: fetch ±10 seconds around the atom
const CLIP_BUFFER = {
  BEFORE_SECONDS: 10,
  AFTER_SECONDS: 10,
};

export function ClipPreview({ atom }: ClipPreviewProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const { showToast } = useToast();

  const startTime = Math.max(0, atom.start_time_seconds - CLIP_BUFFER.BEFORE_SECONDS);
  const endTime = atom.end_time_seconds + CLIP_BUFFER.AFTER_SECONDS;

  // Prefer YouTube embed with timestamp over S3 streaming
  const youtubeUrl = atom.video?.youtube_url;
  const useYouTube = !!youtubeUrl;

  // Convert YouTube watch URL to embed URL with start time
  const getYouTubeEmbedUrl = (url: string, startSeconds: number) => {
    const videoIdMatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([^&?]+)/);
    if (!videoIdMatch) return null;
    const videoId = videoIdMatch[1];
    return `https://www.youtube.com/embed/${videoId}?start=${Math.floor(startSeconds)}&autoplay=1`;
  };

  const embedUrl = useYouTube && youtubeUrl ? getYouTubeEmbedUrl(youtubeUrl, atom.start_time_seconds) : null;
  const fallbackVideoUrl = !useYouTube && atom.video_id ? `/api/videos/${atom.video_id}/proxy` : null;

  useEffect(() => {
    if (videoRef.current && fallbackVideoUrl) {
      // Start playback at the atom's start time (only for fallback S3 streaming)
      videoRef.current.currentTime = atom.start_time_seconds;
    }
  }, [atom, fallbackVideoUrl]);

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
      {/* Video Player */}
      {embedUrl ? (
        <div className="relative bg-black rounded-lg overflow-hidden aspect-video">
          <iframe
            src={embedUrl}
            className="w-full h-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            title="Video preview"
          />
        </div>
      ) : fallbackVideoUrl ? (
        <div className="relative bg-black rounded-lg overflow-hidden aspect-video">
          <video
            ref={videoRef}
            src={`${fallbackVideoUrl}#t=${startTime}`}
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
