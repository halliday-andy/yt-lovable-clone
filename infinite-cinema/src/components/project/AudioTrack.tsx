'use client';

import { useState, useCallback } from 'react';
import { Music, Volume2, VolumeX, Trash2, GripVertical } from 'lucide-react';
import type { AudioTrack as AudioTrackType } from '@/stores/editor-store';

const AUDIO_TRACK_HEIGHT = 60;
const TRACK_LABEL_WIDTH = 64;

interface AudioTrackProps {
  audioTracks: AudioTrackType[];
  zoomLevel: number;
  totalDuration: number;
  selectedAudioId: string | null;
  onSelectAudio: (audioId: string | null) => void;
  onRemoveAudio: (audioId: string) => void;
  onUpdateAudio: (audioId: string, updates: Partial<AudioTrackType>) => void;
}

interface AudioClipBlockProps {
  track: AudioTrackType;
  zoomLevel: number;
  isSelected: boolean;
  onSelect: () => void;
  onRemove: () => void;
  onUpdateVolume: (volume: number) => void;
}

function AudioClipBlock({
  track,
  zoomLevel,
  isSelected,
  onSelect,
  onRemove,
  onUpdateVolume,
}: AudioClipBlockProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [isMuted, setIsMuted] = useState(track.volume === 0);

  const effectiveDuration = track.trimEndSeconds
    ? (track.trimEndSeconds - (track.trimStartSeconds ?? 0))
    : track.durationSeconds;

  const clipWidth = effectiveDuration * zoomLevel;
  const clipLeft = track.startTimeSeconds * zoomLevel;

  const toggleMute = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    if (isMuted) {
      onUpdateVolume(1.0);
      setIsMuted(false);
    } else {
      onUpdateVolume(0);
      setIsMuted(true);
    }
  }, [isMuted, onUpdateVolume]);

  // Generate pseudo-waveform bars
  const waveformBars = [];
  const barCount = Math.max(10, Math.floor(clipWidth / 4));
  for (let i = 0; i < barCount; i++) {
    // Pseudo-random heights based on position
    const height = 20 + Math.sin(i * 0.5) * 15 + Math.cos(i * 0.3) * 10;
    waveformBars.push(
      <div
        key={i}
        className="w-0.5 bg-purple-300/60 rounded-full"
        style={{ height: `${Math.max(4, Math.min(40, height))}px` }}
      />
    );
  }

  return (
    <div
      className={`absolute top-1 bottom-1 rounded-md overflow-hidden cursor-pointer transition-all ${
        isSelected
          ? 'ring-2 ring-purple-500 shadow-lg shadow-purple-500/20'
          : 'hover:ring-1 hover:ring-white/30'
      }`}
      style={{
        width: clipWidth,
        left: clipLeft,
        opacity: isDragging ? 0.5 : 1,
      }}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      {/* Audio clip visual */}
      <div className="relative h-full bg-gradient-to-b from-purple-600/80 to-purple-800/80 border border-purple-400/30">
        {/* Top info bar */}
        <div className="absolute inset-x-0 top-0 px-2 py-1 flex items-center gap-1">
          <GripVertical className="h-3 w-3 text-white/50 cursor-grab" />
          <Music className="h-3 w-3 text-white/70" />
          <span className="text-xs font-medium text-white truncate flex-1">
            {track.filename}
          </span>
        </div>

        {/* Waveform visualization */}
        <div className="absolute inset-x-2 bottom-5 top-6 flex items-center justify-around gap-0.5 overflow-hidden">
          {waveformBars}
        </div>

        {/* Bottom controls */}
        <div className="absolute inset-x-0 bottom-0 px-2 py-1 flex items-center justify-between">
          <button
            onClick={toggleMute}
            className="p-0.5 rounded hover:bg-white/20 transition-colors"
            title={isMuted ? 'Unmute' : 'Mute'}
          >
            {isMuted ? (
              <VolumeX className="h-3 w-3 text-white/50" />
            ) : (
              <Volume2 className="h-3 w-3 text-white/70" />
            )}
          </button>
          <span className="text-xs text-white/50">
            {Math.round(track.volume * 100)}%
          </span>
        </div>

        {/* Delete button (selected only) */}
        {isSelected && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onRemove();
            }}
            className="absolute top-1 right-1 p-1 rounded bg-red-500/80 hover:bg-red-500 text-white transition-colors"
            title="Remove audio"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        )}
      </div>
    </div>
  );
}

export function AudioTrack({
  audioTracks,
  zoomLevel,
  totalDuration,
  selectedAudioId,
  onSelectAudio,
  onRemoveAudio,
  onUpdateAudio,
}: AudioTrackProps) {
  const trackWidth = Math.max((totalDuration + 10) * zoomLevel, 800 - TRACK_LABEL_WIDTH);

  if (audioTracks.length === 0) {
    return (
      <div className="flex" style={{ height: AUDIO_TRACK_HEIGHT }}>
        {/* Track label */}
        <div
          className="flex-shrink-0 bg-zinc-800 border-r border-zinc-700 flex items-center justify-center"
          style={{ width: TRACK_LABEL_WIDTH }}
        >
          <span className="text-xs text-zinc-400 font-medium">Audio</span>
        </div>

        {/* Empty track placeholder */}
        <div
          className="relative bg-zinc-800/30 flex-1 flex items-center justify-center border-t border-zinc-700/50"
          style={{ width: trackWidth }}
        >
          <div className="flex items-center gap-2 text-zinc-500">
            <Music className="h-4 w-4" />
            <span className="text-xs">Drop audio here or add from library</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex" style={{ height: AUDIO_TRACK_HEIGHT }}>
      {/* Track label */}
      <div
        className="flex-shrink-0 bg-zinc-800 border-r border-zinc-700 flex items-center justify-center"
        style={{ width: TRACK_LABEL_WIDTH }}
      >
        <span className="text-xs text-zinc-400 font-medium">Audio</span>
      </div>

      {/* Track content */}
      <div
        className="relative bg-zinc-800/30 flex-1 border-t border-zinc-700/50"
        style={{ width: trackWidth }}
        onClick={() => onSelectAudio(null)}
      >
        {audioTracks.map((track) => (
          <AudioClipBlock
            key={track.id}
            track={track}
            zoomLevel={zoomLevel}
            isSelected={selectedAudioId === track.id}
            onSelect={() => onSelectAudio(track.id)}
            onRemove={() => onRemoveAudio(track.id)}
            onUpdateVolume={(volume) => onUpdateAudio(track.id, { volume })}
          />
        ))}
      </div>
    </div>
  );
}

export { AUDIO_TRACK_HEIGHT };
