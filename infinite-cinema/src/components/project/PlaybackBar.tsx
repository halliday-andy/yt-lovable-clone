'use client';

import { Play, Pause, SkipBack, SkipForward, Volume2, VolumeX, Maximize2 } from 'lucide-react';
import { useEditorStore } from '@/stores/editor-store';
import { CaptionControls } from './CaptionControls';

interface PlaybackBarProps {
  containerRef?: React.RefObject<HTMLDivElement>;
}

export function PlaybackBar({ containerRef }: PlaybackBarProps) {
  const currentTime = useEditorStore((state) => state.currentTime);
  const totalDuration = useEditorStore((state) => state.totalDuration);
  const isPlaying = useEditorStore((state) => state.isPlaying);
  const isMuted = useEditorStore((state) => state.isMuted);
  const captionMode = useEditorStore((state) => state.captionMode);
  const captionStyle = useEditorStore((state) => state.captionStyle);

  const play = useEditorStore((state) => state.play);
  const pause = useEditorStore((state) => state.pause);
  const seekTo = useEditorStore((state) => state.seekTo);
  const toggleMute = useEditorStore((state) => state.toggleMute);
  const setCaptionMode = useEditorStore((state) => state.setCaptionMode);
  const setCaptionStyle = useEditorStore((state) => state.setCaptionStyle);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const skipBack = () => {
    seekTo(Math.max(0, currentTime - 5));
  };

  const skipForward = () => {
    seekTo(Math.min(totalDuration, currentTime + 5));
  };

  const toggleFullscreen = () => {
    if (containerRef?.current) {
      if (document.fullscreenElement) {
        document.exitFullscreen();
      } else {
        containerRef.current.requestFullscreen();
      }
    }
  };

  return (
    <div className="h-12 bg-zinc-900 border-t border-zinc-800 flex items-center justify-between px-4">
      {/* Left: Playback controls */}
      <div className="flex items-center gap-1">
        <button
          onClick={skipBack}
          className="p-2 rounded hover:bg-zinc-800 text-zinc-400 hover:text-white transition-colors"
          title="Skip back 5s (J)"
        >
          <SkipBack className="h-4 w-4" />
        </button>
        <button
          onClick={() => (isPlaying ? pause() : play())}
          className="p-2 rounded hover:bg-zinc-800 text-white transition-colors"
          title={isPlaying ? 'Pause (K)' : 'Play (K)'}
        >
          {isPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
        </button>
        <button
          onClick={skipForward}
          className="p-2 rounded hover:bg-zinc-800 text-zinc-400 hover:text-white transition-colors"
          title="Skip forward 5s (L)"
        >
          <SkipForward className="h-4 w-4" />
        </button>
      </div>

      {/* Center: Time display + Captions */}
      <div className="flex items-center gap-6">
        <div className="flex items-center gap-2 text-sm">
          <span className="text-white font-mono">{formatTime(currentTime)}</span>
          <span className="text-zinc-500">/</span>
          <span className="text-zinc-400 font-mono">{formatTime(totalDuration)}</span>
        </div>

        <CaptionControls
          mode={captionMode}
          style={captionStyle}
          onModeChange={setCaptionMode}
          onStyleChange={setCaptionStyle}
          compact
        />
      </div>

      {/* Right: Volume and Fullscreen */}
      <div className="flex items-center gap-1">
        <button
          onClick={toggleMute}
          className="p-2 rounded hover:bg-zinc-800 text-zinc-400 hover:text-white transition-colors"
          title={isMuted ? 'Unmute (M)' : 'Mute (M)'}
        >
          {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
        </button>
        {containerRef && (
          <button
            onClick={toggleFullscreen}
            className="p-2 rounded hover:bg-zinc-800 text-zinc-400 hover:text-white transition-colors"
            title="Fullscreen (F)"
          >
            <Maximize2 className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
