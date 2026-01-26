'use client';

import { useRef, useEffect, useState } from 'react';
import { Loader2, Play, Pause, Volume2, VolumeX, Maximize2 } from 'lucide-react';
import type { ProjectClipWithDetails, AspectRatio } from '@/lib/types/projects';
import type { CaptionMode, CaptionStyle } from './CaptionControls';

interface CaptionChunk {
  text: string;
  start: number;
  end: number;
}

interface VideoPlayerProps {
  clips: ProjectClipWithDetails[];
  aspectRatio: AspectRatio;
  captionMode?: CaptionMode;
  captionStyle?: CaptionStyle;
  currentClipIndex?: number;
  onClipChange?: (index: number) => void;
  currentTime?: number;
  onTimeUpdate?: (time: number) => void;
}

/**
 * Video Player with real aspect ratio cropping
 *
 * Instead of just resizing the container, this component:
 * 1. Uses CSS object-fit and object-position to crop the video
 * 2. Applies the crop offset from clip settings
 * 3. Shows a preview that matches what the export will look like
 */
export function VideoPlayer({
  clips,
  aspectRatio,
  captionMode = 'none',
  captionStyle = 'clean',
  currentClipIndex: externalClipIndex,
  onClipChange,
  currentTime: externalTime,
  onTimeUpdate,
}: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [internalClipIndex, setInternalClipIndex] = useState(0);
  const [internalTime, setInternalTime] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [captionChunks, setCaptionChunks] = useState<CaptionChunk[]>([]);
  const [currentCaption, setCurrentCaption] = useState<string | null>(null);

  // Use external state if provided, otherwise internal
  const currentClipIndex = externalClipIndex ?? internalClipIndex;
  const currentTime = externalTime ?? internalTime;
  const setCurrentClipIndex = onClipChange ?? setInternalClipIndex;

  const currentClip = clips[currentClipIndex];

  // Get crop offset from clip (for face-aware cropping)
  const cropOffsetX = currentClip?.crop_offset_x ?? 0;
  const cropOffsetY = currentClip?.crop_offset_y ?? 0;

  // Get video URL for current clip
  const videoUrl = currentClip?.atom?.id
    ? `/api/clips/preview/${currentClip.atom.id}`
    : null;

  // Calculate container dimensions based on aspect ratio
  // The container will be the "viewport" through which we see the cropped video
  const getContainerStyle = (): React.CSSProperties => {
    const baseHeight = 320; // Max height for preview area

    switch (aspectRatio) {
      case '9:16':
        // Vertical: 9:16 ratio
        return {
          width: baseHeight * (9 / 16),
          height: baseHeight,
          maxWidth: '100%',
        };
      case '1:1':
        // Square: 1:1 ratio
        return {
          width: baseHeight,
          height: baseHeight,
          maxWidth: '100%',
        };
      case '16:9':
      default:
        // Landscape: 16:9 ratio - use more width
        return {
          width: baseHeight * (16 / 9),
          height: baseHeight,
          maxWidth: '100%',
        };
    }
  };

  // Calculate video transform to simulate the crop
  // This makes the preview show exactly what the export will look like
  const getVideoStyle = (): React.CSSProperties => {
    // Source video is 16:9 (1920x1080)
    // We need to scale and position it to show the cropped portion

    if (aspectRatio === '16:9') {
      // No crop needed for 16:9
      return {
        width: '100%',
        height: '100%',
        objectFit: 'contain' as const,
      };
    }

    if (aspectRatio === '9:16') {
      // Vertical crop: we need to crop horizontally from 16:9
      // The video needs to be scaled to fill height, then positioned
      // cropOffsetX: -100 = show left, 0 = center, +100 = show right

      // Position: 50% is center, offset shifts it
      // offset -100 = objectPosition 0% (show left edge)
      // offset 0 = objectPosition 50% (center)
      // offset +100 = objectPosition 100% (show right edge)
      const xPosition = 50 + (cropOffsetX / 2);

      return {
        width: '100%',
        height: '100%',
        objectFit: 'cover' as const,
        objectPosition: `${xPosition}% 50%`,
      };
    }

    if (aspectRatio === '1:1') {
      // Square crop from 16:9
      // Video fills height, we crop width
      const xPosition = 50 + (cropOffsetX / 2);
      const yPosition = 50 + (cropOffsetY / 2);

      return {
        width: '100%',
        height: '100%',
        objectFit: 'cover' as const,
        objectPosition: `${xPosition}% ${yPosition}%`,
      };
    }

    return {
      width: '100%',
      height: '100%',
      objectFit: 'contain' as const,
    };
  };

  // Initialize video position on load
  useEffect(() => {
    if (videoRef.current && currentClip?.atom) {
      const BUFFER_BEFORE = 5;
      videoRef.current.currentTime = BUFFER_BEFORE;
    }
  }, [currentClip]);

  // Reset loading state when clip changes
  useEffect(() => {
    setIsLoading(true);
    setHasError(false);
  }, [videoUrl]);

  // Fetch word-level transcript for captions
  useEffect(() => {
    if (captionMode === 'none' || !currentClip?.atom?.id) {
      setCaptionChunks([]);
      return;
    }

    const fetchTranscript = async () => {
      try {
        const response = await fetch(`/api/atoms/${currentClip.atom!.id}/transcript`);
        if (response.ok) {
          const data = await response.json();
          setCaptionChunks(data.chunks || []);
        }
      } catch (error) {
        console.error('Failed to fetch transcript:', error);
        setCaptionChunks([]);
      }
    };

    fetchTranscript();
  }, [currentClip?.atom?.id, captionMode]);

  // Update current caption based on video time
  useEffect(() => {
    if (captionMode === 'none') {
      setCurrentCaption(null);
      return;
    }

    const activeChunk = captionChunks.find(
      (chunk) => currentTime >= chunk.start && currentTime <= chunk.end
    );

    if (activeChunk) {
      setCurrentCaption(activeChunk.text);
    } else if (captionChunks.length === 0 && currentClip?.atom?.transcript_excerpt) {
      setCurrentCaption(currentClip.atom.transcript_excerpt);
    } else {
      setCurrentCaption(null);
    }
  }, [currentTime, captionChunks, captionMode, currentClip?.atom?.transcript_excerpt]);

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
      const time = video.currentTime;
      setInternalTime(time);
      onTimeUpdate?.(time);
    };

    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => setIsPlaying(false);

    video.addEventListener('timeupdate', handleTimeUpdate);
    video.addEventListener('play', handlePlay);
    video.addEventListener('pause', handlePause);

    return () => {
      video.removeEventListener('timeupdate', handleTimeUpdate);
      video.removeEventListener('play', handlePlay);
      video.removeEventListener('pause', handlePause);
    };
  }, [onTimeUpdate]);

  const togglePlay = () => {
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause();
      } else {
        videoRef.current.play();
      }
    }
  };

  const toggleMute = () => {
    if (videoRef.current) {
      videoRef.current.muted = !videoRef.current.muted;
      setIsMuted(!isMuted);
    }
  };

  const toggleFullscreen = () => {
    if (containerRef.current) {
      if (document.fullscreenElement) {
        document.exitFullscreen();
      } else {
        containerRef.current.requestFullscreen();
      }
    }
  };

  // Get caption style classes
  const getCaptionClasses = () => {
    if (captionMode === 'none') return '';

    const baseClasses = 'absolute bottom-12 left-1/2 -translate-x-1/2 max-w-[90%] text-center px-4 py-2 rounded transition-opacity z-20';

    switch (captionStyle) {
      case 'bold':
        return `${baseClasses} text-xl font-bold text-yellow-400 [text-shadow:_-2px_-2px_0_#000,_2px_-2px_0_#000,_-2px_2px_0_#000,_2px_2px_0_#000]`;
      case 'minimal':
        return `${baseClasses} text-sm text-white`;
      case 'clean':
      default:
        return `${baseClasses} bg-black/80 text-white text-base`;
    }
  };

  if (!videoUrl || !currentClip) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center text-muted-foreground">
          <Play className="h-12 w-12 mx-auto mb-2 opacity-50" />
          <p>
            {clips.length === 0
              ? 'Add clips to your timeline to preview'
              : 'No video available for preview'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-3">
      {/* Video Container - aspect ratio viewport */}
      <div
        ref={containerRef}
        className="relative bg-black rounded-lg overflow-hidden"
        style={getContainerStyle()}
      >
        {/* Loading indicator */}
        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/80 z-30">
            <div className="text-center">
              <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto mb-2" />
              <p className="text-sm text-white/70">Loading preview...</p>
            </div>
          </div>
        )}

        {/* Error state */}
        {hasError && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/80 z-30">
            <div className="text-center">
              <p className="text-white/70 mb-2">Failed to load preview</p>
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

        {/* Video element with crop styling */}
        <video
          ref={videoRef}
          src={videoUrl}
          style={getVideoStyle()}
          preload="auto"
          onLoadStart={handleLoadStart}
          onCanPlay={handleCanPlay}
          onError={handleError}
          onClick={togglePlay}
          className="cursor-pointer"
        >
          Your browser does not support video playback.
        </video>

        {/* Caption Overlay */}
        {captionMode === 'preview' && currentCaption && (
          <div className={getCaptionClasses()}>
            {currentCaption}
          </div>
        )}

        {/* Custom Controls Overlay */}
        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-3 z-10">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <button
                onClick={togglePlay}
                className="p-1.5 rounded hover:bg-white/20 text-white"
              >
                {isPlaying ? (
                  <Pause className="h-5 w-5" />
                ) : (
                  <Play className="h-5 w-5" />
                )}
              </button>
              <button
                onClick={toggleMute}
                className="p-1.5 rounded hover:bg-white/20 text-white"
              >
                {isMuted ? (
                  <VolumeX className="h-5 w-5" />
                ) : (
                  <Volume2 className="h-5 w-5" />
                )}
              </button>
            </div>
            <button
              onClick={toggleFullscreen}
              className="p-1.5 rounded hover:bg-white/20 text-white"
            >
              <Maximize2 className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Clip Navigation */}
      {clips.length > 1 && (
        <div className="flex items-center gap-3">
          <button
            onClick={() => setCurrentClipIndex(Math.max(0, currentClipIndex - 1))}
            disabled={currentClipIndex === 0}
            className="px-3 py-1.5 rounded bg-white/10 text-white text-sm disabled:opacity-30 hover:bg-white/20"
          >
            Previous
          </button>
          <span className="text-sm text-white/70">
            Clip {currentClipIndex + 1} of {clips.length}
          </span>
          <button
            onClick={() => setCurrentClipIndex(Math.min(clips.length - 1, currentClipIndex + 1))}
            disabled={currentClipIndex === clips.length - 1}
            className="px-3 py-1.5 rounded bg-white/10 text-white text-sm disabled:opacity-30 hover:bg-white/20"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
