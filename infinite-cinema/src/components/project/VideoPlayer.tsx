'use client';

import { useRef, useEffect, useState } from 'react';
import type { ProjectClipWithDetails, AspectRatio } from '@/lib/types/projects';

interface VideoPlayerProps {
  clips: ProjectClipWithDetails[];
  aspectRatio: AspectRatio;
}

export function VideoPlayer({ clips, aspectRatio }: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [currentClipIndex, setCurrentClipIndex] = useState(0);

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
  const videoUrl = currentClip?.atom?.video_id
    ? `/api/videos/${currentClip.atom.video_id}/proxy`
    : null;

  useEffect(() => {
    if (videoRef.current && currentClip?.atom) {
      const startTime = currentClip.trim_start_seconds ?? currentClip.atom.start_time_seconds;
      videoRef.current.currentTime = startTime;
    }
  }, [currentClip]);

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

  return (
    <div className={`${getAspectRatioClass()} max-w-4xl`}>
      <video
        ref={videoRef}
        src={videoUrl}
        controls
        className="w-full h-full rounded-lg"
        preload="metadata"
      >
        Your browser does not support video playback.
      </video>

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
