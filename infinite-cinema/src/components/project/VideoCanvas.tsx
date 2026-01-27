'use client';

import { useRef, useEffect, useState, useCallback } from 'react';
import { Play, Loader2 } from 'lucide-react';
import { useEditorStore } from '@/stores/editor-store';
import type { CaptionMode, CaptionStyle } from './CaptionControls';

interface CaptionChunk {
  text: string;
  start: number;  // Relative to preview video (includes 5s buffer)
  end: number;
}

interface TranscriptData {
  chunks: CaptionChunk[];
  words: Array<{ text: string; relativeStart: number; relativeEnd: number }>;
}

export function VideoCanvas() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Store state
  const clips = useEditorStore((state) => state.clips);
  const currentTime = useEditorStore((state) => state.currentTime);
  const isPlaying = useEditorStore((state) => state.isPlaying);
  const aspectRatio = useEditorStore((state) => state.aspectRatio);
  const captionMode = useEditorStore((state) => state.captionMode);
  const captionStyle = useEditorStore((state) => state.captionStyle);
  const clipPositions = useEditorStore((state) => state.clipPositions);
  const totalDuration = useEditorStore((state) => state.totalDuration);

  const play = useEditorStore((state) => state.play);
  const pause = useEditorStore((state) => state.pause);
  const seekTo = useEditorStore((state) => state.seekTo);
  const getClipAtTime = useEditorStore((state) => state.getClipAtTime);

  // Mute from store
  const isMuted = useEditorStore((state) => state.isMuted);

  // Local state
  const [isLoading, setIsLoading] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [currentCaption, setCurrentCaption] = useState<string | null>(null);
  const [currentClipId, setCurrentClipId] = useState<string | null>(null);
  const [transcriptData, setTranscriptData] = useState<TranscriptData | null>(null);
  const [loadingTranscript, setLoadingTranscript] = useState(false);

  // Get current clip info
  const clipInfo = getClipAtTime(currentTime);
  const currentClip = clipInfo?.clip;

  // Crop offsets for face-aware cropping
  const cropOffsetX = currentClip?.crop_offset_x ?? 0;
  const cropOffsetY = currentClip?.crop_offset_y ?? 0;

  // Video URL for current clip
  const videoUrl = currentClip?.atom?.id
    ? `/api/clips/preview/${currentClip.atom.id}`
    : null;

  // Get container dimensions based on aspect ratio
  const getContainerStyle = (): React.CSSProperties => {
    const maxHeight = 400;

    switch (aspectRatio) {
      case '9:16':
        return {
          width: maxHeight * (9 / 16),
          height: maxHeight,
          maxWidth: '100%',
        };
      case '1:1':
        return {
          width: maxHeight,
          height: maxHeight,
          maxWidth: '100%',
        };
      case '16:9':
      default:
        return {
          width: maxHeight * (16 / 9),
          height: maxHeight,
          maxWidth: '100%',
        };
    }
  };

  // Get video style for face-aware cropping
  const getVideoStyle = (): React.CSSProperties => {
    if (aspectRatio === '16:9') {
      return {
        width: '100%',
        height: '100%',
        objectFit: 'contain' as const,
      };
    }

    // For 9:16 and 1:1, apply crop with face offset
    const xPosition = 50 + (cropOffsetX / 2);
    const yPosition = 50 + (cropOffsetY / 2);

    return {
      width: '100%',
      height: '100%',
      objectFit: 'cover' as const,
      objectPosition: `${xPosition}% ${yPosition}%`,
    };
  };

  // Sync video with store current time when clip changes
  useEffect(() => {
    if (!clipInfo || currentClipId === clipInfo.clip.id) return;

    setCurrentClipId(clipInfo.clip.id);
    setIsLoading(true);
    setHasError(false);

    // When clip changes, video will reload via src change
    // We need to auto-play the new clip if we were playing
  }, [clipInfo, currentClipId]);

  // Auto-play when video is ready and isPlaying is true (for continuous playback)
  useEffect(() => {
    const video = videoRef.current;
    if (!video || isLoading) return;

    if (isPlaying && video.paused) {
      video.play().catch((err) => {
        console.log('[VideoCanvas] Auto-play blocked:', err);
      });
    }
  }, [isLoading, isPlaying]);

  // Handle video playback sync
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !clipInfo) return;

    // Calculate the expected video time based on clip local time
    // The preview API adds a 5s buffer before the clip
    const BUFFER_BEFORE = 5;
    const expectedTime = BUFFER_BEFORE + clipInfo.localTime;

    // Only seek if significantly different
    if (Math.abs(video.currentTime - expectedTime) > 0.5) {
      video.currentTime = expectedTime;
    }
  }, [clipInfo]);

  // Play/pause sync
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (isPlaying && video.paused) {
      video.play().catch(() => {});
    } else if (!isPlaying && !video.paused) {
      video.pause();
    }
  }, [isPlaying]);

  // Update store time from video
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !clipInfo) return;

    const BUFFER_BEFORE = 5;

    const handleTimeUpdate = () => {
      // Convert video time back to global timeline time
      const videoLocalTime = video.currentTime - BUFFER_BEFORE;
      const clipPosition = clipPositions.find((p) => p.clip.id === clipInfo.clip.id);
      if (clipPosition) {
        const globalTime = clipPosition.startTime + videoLocalTime;
        // Only update if playing to avoid feedback loops
        if (isPlaying) {
          seekTo(globalTime);
        }
      }
    };

    const handleEnded = () => {
      // Move to next clip or stop
      const currentIndex = clipPositions.findIndex((p) => p.clip.id === clipInfo.clip.id);
      if (currentIndex < clipPositions.length - 1) {
        const nextClip = clipPositions[currentIndex + 1];
        // Seek to next clip - the video URL will change and trigger reload
        seekTo(nextClip.startTime + 0.01); // Small offset to ensure we're in the next clip
      } else {
        pause();
        seekTo(0);
      }
    };

    video.addEventListener('timeupdate', handleTimeUpdate);
    video.addEventListener('ended', handleEnded);

    return () => {
      video.removeEventListener('timeupdate', handleTimeUpdate);
      video.removeEventListener('ended', handleEnded);
    };
  }, [clipInfo, clipPositions, isPlaying, seekTo, pause]);

  // Fetch transcript data when clip changes
  useEffect(() => {
    if (!currentClip?.atom?.id) {
      setTranscriptData(null);
      return;
    }

    // Don't fetch if captions are off
    if (captionMode === 'none') {
      setTranscriptData(null);
      return;
    }

    const fetchTranscript = async () => {
      setLoadingTranscript(true);
      try {
        const response = await fetch(`/api/atoms/${currentClip.atom!.id}/transcript`);
        if (response.ok) {
          const data = await response.json();
          setTranscriptData({
            chunks: data.chunks || [],
            words: data.words || [],
          });
        } else {
          // Fallback to static transcript if API fails
          console.warn('[VideoCanvas] Failed to fetch transcript, using fallback');
          setTranscriptData(null);
        }
      } catch (error) {
        console.error('[VideoCanvas] Transcript fetch error:', error);
        setTranscriptData(null);
      } finally {
        setLoadingTranscript(false);
      }
    };

    fetchTranscript();
  }, [currentClip?.atom?.id, captionMode]);

  // Caption sync - update current caption based on video time
  useEffect(() => {
    if (captionMode === 'none') {
      setCurrentCaption(null);
      return;
    }

    const video = videoRef.current;
    if (!video) return;

    // Use video.currentTime for accurate sync (not store currentTime)
    const videoTime = video.currentTime;

    // If we have transcript chunks, find the current one
    if (transcriptData?.chunks && transcriptData.chunks.length > 0) {
      const currentChunk = transcriptData.chunks.find(
        (chunk) => videoTime >= chunk.start && videoTime <= chunk.end
      );
      setCurrentCaption(currentChunk?.text || null);
    } else if (currentClip?.atom?.transcript_excerpt) {
      // Fallback: show static transcript excerpt
      setCurrentCaption(currentClip.atom.transcript_excerpt);
    } else {
      setCurrentCaption(null);
    }
  }, [captionMode, currentClip, transcriptData]);

  // Update captions on video timeupdate for smooth sync
  useEffect(() => {
    const video = videoRef.current;
    if (!video || captionMode === 'none') return;

    const handleTimeUpdate = () => {
      const videoTime = video.currentTime;

      if (transcriptData?.chunks && transcriptData.chunks.length > 0) {
        const currentChunk = transcriptData.chunks.find(
          (chunk) => videoTime >= chunk.start && videoTime <= chunk.end
        );
        setCurrentCaption(currentChunk?.text || null);
      }
    };

    video.addEventListener('timeupdate', handleTimeUpdate);
    return () => video.removeEventListener('timeupdate', handleTimeUpdate);
  }, [captionMode, transcriptData]);

  const handleCanPlay = () => {
    setIsLoading(false);
  };

  const handleError = () => {
    setIsLoading(false);
    setHasError(true);
  };

  // Get caption style classes - responsive to aspect ratio
  // Caption box should fill ~80% of visible video width regardless of aspect ratio
  const getCaptionClasses = () => {
    // Position and size varies by aspect ratio
    // - 16:9 (wide): larger text, positioned near bottom
    // - 9:16 (vertical): smaller text, uses full width, positioned higher to avoid controls
    // - 1:1 (square): medium text, balanced positioning
    const aspectConfig: Record<string, { bottom: string; width: string; text: string; padding: string }> = {
      '16:9': { bottom: 'bottom-4', width: 'w-[80%]', text: 'text-lg', padding: 'px-4 py-2' },
      '9:16': { bottom: 'bottom-8', width: 'w-[92%]', text: 'text-xs leading-relaxed', padding: 'px-2 py-1.5' },
      '1:1':  { bottom: 'bottom-5', width: 'w-[85%]', text: 'text-sm', padding: 'px-3 py-2' },
    };

    const config = aspectConfig[aspectRatio] || aspectConfig['16:9'];
    const baseClasses = `absolute ${config.bottom} left-1/2 -translate-x-1/2 ${config.width} text-center ${config.padding} rounded transition-opacity z-20 ${config.text}`;

    // Style variants
    switch (captionStyle) {
      case 'bold':
        return `${baseClasses} font-bold text-yellow-400 [text-shadow:_-2px_-2px_0_#000,_2px_-2px_0_#000,_-2px_2px_0_#000,_2px_2px_0_#000]`;
      case 'minimal':
        return `${baseClasses} text-white drop-shadow-lg`;
      case 'clean':
      default:
        return `${baseClasses} bg-black/80 text-white font-medium`;
    }
  };

  // Empty state
  if (!videoUrl || !currentClip) {
    return (
      <div className="flex-1 flex items-center justify-center bg-black">
        <div className="text-center text-zinc-500">
          <Play className="h-12 w-12 mx-auto mb-2 opacity-50" />
          <p>
            {clips.length === 0
              ? 'Add clips to your timeline to preview'
              : 'Select a clip to preview'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col items-center justify-center bg-black p-4">
      {/* Video Container */}
      <div
        ref={containerRef}
        className="relative bg-zinc-900 rounded-lg overflow-hidden"
        style={getContainerStyle()}
      >
        {/* Loading overlay */}
        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/80 z-30">
            <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
          </div>
        )}

        {/* Error overlay */}
        {hasError && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/80 z-30">
            <div className="text-center">
              <p className="text-white/70 mb-2">Failed to load preview</p>
              <button
                className="px-3 py-1 rounded bg-blue-600 text-white text-sm"
                onClick={() => {
                  setHasError(false);
                  setIsLoading(true);
                  videoRef.current?.load();
                }}
              >
                Retry
              </button>
            </div>
          </div>
        )}

        {/* Video element */}
        <video
          ref={videoRef}
          src={videoUrl}
          style={getVideoStyle()}
          preload="auto"
          onLoadStart={() => setIsLoading(true)}
          onCanPlay={handleCanPlay}
          onError={handleError}
          onClick={() => (isPlaying ? pause() : play())}
          className="cursor-pointer"
          muted={isMuted}
        />

        {/* Caption overlay */}
        {captionMode === 'preview' && currentCaption && (
          <div className={getCaptionClasses()}>
            {currentCaption}
          </div>
        )}
      </div>
    </div>
  );
}
