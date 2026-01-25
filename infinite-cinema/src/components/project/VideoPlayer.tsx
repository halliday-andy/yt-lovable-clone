'use client';

import { useRef, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import type { ProjectClipWithDetails, AspectRatio } from '@/lib/types/projects';
import type { CaptionMode, CaptionStyle } from './CaptionControls';

interface VideoPlayerProps {
  clips: ProjectClipWithDetails[];
  aspectRatio: AspectRatio;
  captionMode?: CaptionMode;
  captionStyle?: CaptionStyle;
}

export function VideoPlayer({ clips, aspectRatio, captionMode = 'none', captionStyle = 'clean' }: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [currentClipIndex, setCurrentClipIndex] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [hasError, setHasError] = useState(false);

  const currentClip = clips[currentClipIndex];

  const getAspectRatioClass = () => {
    switch (aspectRatio) {
      case '9:16':
        return 'aspect-[9/16] max-h-full';
      case '1:1':
        return 'aspect-square max-h-full';
      default:
        return 'aspect-video w-full';
    }
  };

  // Get video URL for current clip
  // Use buffered preview API instead of full video proxy
  const videoUrl = currentClip?.atom?.id
    ? `/api/clips/preview/${currentClip.atom.id}`
    : null;

  useEffect(() => {
    if (videoRef.current && currentClip?.atom) {
      // Preview clip is buffered (+5s before, +10s after)
      // So the actual clip starts at 5 seconds into the preview
      const BUFFER_BEFORE = 5;
      videoRef.current.currentTime = BUFFER_BEFORE;
    }
  }, [currentClip]);

  // Reset loading state when clip changes
  useEffect(() => {
    setIsLoading(true);
    setHasError(false);
  }, [videoUrl]);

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

  // Track video time for caption display
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handleTimeUpdate = () => {
      setCurrentTime(video.currentTime);
    };

    video.addEventListener('timeupdate', handleTimeUpdate);
    return () => video.removeEventListener('timeupdate', handleTimeUpdate);
  }, []);

  // Get caption style classes
  const getCaptionClasses = () => {
    if (captionMode === 'none') return '';

    const baseClasses = 'absolute bottom-16 left-1/2 -translate-x-1/2 max-w-[90%] text-center px-4 py-2 rounded transition-opacity';

    switch (captionStyle) {
      case 'bold':
        return `${baseClasses} text-3xl font-bold text-yellow-400 [text-shadow:_-2px_-2px_0_#000,_2px_-2px_0_#000,_-2px_2px_0_#000,_2px_2px_0_#000]`;
      case 'minimal':
        return `${baseClasses} text-sm text-white`;
      case 'clean':
      default:
        return `${baseClasses} bg-black/80 text-white text-lg`;
    }
  };

  // Get current caption text based on video time
  const getCurrentCaption = () => {
    if (captionMode === 'none' || !currentClip?.atom?.transcript_excerpt) return null;

    // For now, show the transcript excerpt as a placeholder
    // TODO: Fetch actual word-level transcript data and show current words
    return currentClip.atom.transcript_excerpt;
  };

  if (!videoUrl || !currentClip) {
    return (
      <div className={`${getAspectRatioClass()} bg-muted rounded-lg flex items-center justify-center max-w-4xl`}>
        <p className="text-muted-foreground">
          {clips.length === 0
            ? 'Add clips to your timeline to preview'
            : 'No video available for preview'}
        </p>
      </div>
    );
  }

  const currentCaption = getCurrentCaption();

  return (
    <div className={`${getAspectRatioClass()} max-w-4xl`}>
      <div className="relative bg-black rounded-lg overflow-hidden">
        {/* Loading indicator */}
        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/80 z-10">
            <div className="text-center">
              <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">Loading clip preview...</p>
              <p className="text-xs text-muted-foreground mt-1">
                Extracting from master video...
              </p>
            </div>
          </div>
        )}

        {/* Error state */}
        {hasError && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/80 z-10">
            <div className="text-center">
              <p className="text-muted-foreground mb-2">Failed to load preview</p>
              <button
                className="px-3 py-1 rounded bg-primary text-primary-foreground text-sm"
                onClick={() => {
                  setHasError(false);
                  setIsLoading(true);
                  if (videoRef.current) {
                    videoRef.current.load();
                  }
                }}
              >
                Retry
              </button>
            </div>
          </div>
        )}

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

        {/* Caption Overlay (Preview Mode Only) */}
        {captionMode === 'preview' && currentCaption && (
          <div className={getCaptionClasses()}>
            {currentCaption}
          </div>
        )}
      </div>

      {/* Clip Navigation */}
      {clips.length > 1 && (
        <div className="mt-2 flex items-center justify-center gap-2">
          <button
            onClick={() => setCurrentClipIndex(Math.max(0, currentClipIndex - 1))}
            disabled={currentClipIndex === 0}
            className="px-3 py-1 rounded bg-primary/10 text-sm disabled:opacity-50"
          >
            Previous
          </button>
          <span className="text-sm text-muted-foreground">
            Clip {currentClipIndex + 1} of {clips.length}
          </span>
          <button
            onClick={() => setCurrentClipIndex(Math.min(clips.length - 1, currentClipIndex + 1))}
            disabled={currentClipIndex === clips.length - 1}
            className="px-3 py-1 rounded bg-primary/10 text-sm disabled:opacity-50"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
