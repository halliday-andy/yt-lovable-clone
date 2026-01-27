'use client';

import { useRef, useState, useCallback, useEffect } from 'react';

interface PlayheadProps {
  currentTime: number;
  zoomLevel: number;
  totalDuration: number;
  height: number;
  offsetLeft: number; // Account for track label width
  onSeek: (time: number) => void;
}

export function Playhead({
  currentTime,
  zoomLevel,
  totalDuration,
  height,
  offsetLeft,
  onSeek,
}: PlayheadProps) {
  const playheadRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const position = offsetLeft + currentTime * zoomLevel;

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  useEffect(() => {
    if (!isDragging) return;

    const handleMouseMove = (e: MouseEvent) => {
      const parent = playheadRef.current?.parentElement;
      if (!parent) return;

      const rect = parent.getBoundingClientRect();
      const scrollLeft = parent.scrollLeft;
      const x = e.clientX - rect.left + scrollLeft - offsetLeft;
      const time = Math.max(0, Math.min(x / zoomLevel, totalDuration));
      onSeek(time);
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, zoomLevel, totalDuration, offsetLeft, onSeek]);

  return (
    <div
      ref={playheadRef}
      className={`absolute top-0 z-20 cursor-ew-resize ${
        isDragging ? 'opacity-100' : 'opacity-90 hover:opacity-100'
      }`}
      style={{ left: position, height }}
      onMouseDown={handleMouseDown}
    >
      {/* Playhead line */}
      <div className="w-0.5 h-full bg-red-500" />

      {/* Playhead handle (triangle) */}
      <div
        className="absolute -top-0.5 left-1/2 -translate-x-1/2"
        style={{
          width: 0,
          height: 0,
          borderLeft: '6px solid transparent',
          borderRight: '6px solid transparent',
          borderTop: '8px solid #ef4444',
        }}
      />

      {/* Time tooltip while dragging */}
      {isDragging && (
        <div className="absolute -top-7 left-1/2 -translate-x-1/2 px-2 py-0.5 bg-red-500 text-white text-xs font-medium rounded whitespace-nowrap">
          {formatTime(currentTime)}
        </div>
      )}
    </div>
  );
}

function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const ms = Math.floor((seconds % 1) * 10);
  return `${mins}:${secs.toString().padStart(2, '0')}.${ms}`;
}
