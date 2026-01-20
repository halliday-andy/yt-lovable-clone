'use client';

import { useState, useRef, useEffect, useCallback } from 'react';

interface TrimSliderProps {
  minTime: number;
  maxTime: number;
  startTime: number;
  endTime: number;
  onTrimChange: (start: number, end: number) => void;
  disabled?: boolean;
}

export function TrimSlider({
  minTime,
  maxTime,
  startTime,
  endTime,
  onTrimChange,
  disabled = false,
}: TrimSliderProps) {
  const [isDraggingStart, setIsDraggingStart] = useState(false);
  const [isDraggingEnd, setIsDraggingEnd] = useState(false);
  const sliderRef = useRef<HTMLDivElement>(null);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getPercentage = (time: number) => {
    return ((time - minTime) / (maxTime - minTime)) * 100;
  };

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!sliderRef.current || disabled) return;

    const rect = sliderRef.current.getBoundingClientRect();
    const percentage = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const time = minTime + (percentage / 100) * (maxTime - minTime);

    if (isDraggingStart) {
      const newStart = Math.max(minTime, Math.min(time, endTime - 0.5));
      onTrimChange(newStart, endTime);
    } else if (isDraggingEnd) {
      const newEnd = Math.max(startTime + 0.5, Math.min(time, maxTime));
      onTrimChange(startTime, newEnd);
    }
  }, [isDraggingStart, isDraggingEnd, startTime, endTime, minTime, maxTime, onTrimChange, disabled]);

  const handleMouseUp = useCallback(() => {
    setIsDraggingStart(false);
    setIsDraggingEnd(false);
  }, []);

  useEffect(() => {
    if (isDraggingStart || isDraggingEnd) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
      return () => {
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [isDraggingStart, isDraggingEnd, handleMouseMove, handleMouseUp]);

  const startPercentage = getPercentage(startTime);
  const endPercentage = getPercentage(endTime);
  const duration = endTime - startTime;

  return (
    <div className="space-y-2">
      {/* Time Display */}
      <div className="flex items-center justify-between text-sm">
        <span className="font-mono text-muted-foreground">
          {formatTime(minTime)}
        </span>
        <span className="font-mono font-semibold">
          {formatTime(startTime)} - {formatTime(endTime)} ({Math.round(duration)}s)
        </span>
        <span className="font-mono text-muted-foreground">
          {formatTime(maxTime)}
        </span>
      </div>

      {/* Slider */}
      <div
        ref={sliderRef}
        className={`relative h-12 bg-muted rounded-lg ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
      >
        {/* Selected Range */}
        <div
          className="absolute top-0 bottom-0 bg-primary/30 border-l-2 border-r-2 border-primary"
          style={{
            left: `${startPercentage}%`,
            width: `${endPercentage - startPercentage}%`,
          }}
        />

        {/* Start Handle */}
        <div
          className={`absolute top-0 bottom-0 w-1 bg-primary ${disabled ? '' : 'cursor-ew-resize hover:w-2'} transition-all`}
          style={{ left: `${startPercentage}%` }}
          onMouseDown={(e) => {
            if (!disabled) {
              e.preventDefault();
              setIsDraggingStart(true);
            }
          }}
        >
          <div className="absolute top-1/2 -translate-y-1/2 -left-2 w-4 h-4 bg-primary rounded-full border-2 border-background shadow-lg" />
        </div>

        {/* End Handle */}
        <div
          className={`absolute top-0 bottom-0 w-1 bg-primary ${disabled ? '' : 'cursor-ew-resize hover:w-2'} transition-all`}
          style={{ left: `${endPercentage}%` }}
          onMouseDown={(e) => {
            if (!disabled) {
              e.preventDefault();
              setIsDraggingEnd(true);
            }
          }}
        >
          <div className="absolute top-1/2 -translate-y-1/2 -left-2 w-4 h-4 bg-primary rounded-full border-2 border-background shadow-lg" />
        </div>
      </div>

      {/* Help Text */}
      <p className="text-xs text-muted-foreground text-center">
        Drag handles to adjust clip trim points
      </p>
    </div>
  );
}
