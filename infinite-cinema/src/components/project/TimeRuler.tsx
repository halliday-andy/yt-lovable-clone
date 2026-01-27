'use client';

import { useMemo } from 'react';

interface TimeRulerProps {
  totalDuration: number;
  zoomLevel: number; // pixels per second
  onSeek: (time: number) => void;
}

export function TimeRuler({ totalDuration, zoomLevel, onSeek }: TimeRulerProps) {
  // Calculate marker interval based on zoom level
  const markerInterval = useMemo(() => {
    // At low zoom (zoomed out), show markers every 10s
    // At high zoom (zoomed in), show markers every 1s
    if (zoomLevel < 30) return 10;
    if (zoomLevel < 60) return 5;
    if (zoomLevel < 100) return 2;
    return 1;
  }, [zoomLevel]);

  // Generate time markers
  const markers = useMemo(() => {
    const result: { time: number; label: string; isMajor: boolean }[] = [];
    const minorInterval = markerInterval / 2;

    // Generate markers from 0 to totalDuration + buffer
    for (let t = 0; t <= totalDuration + markerInterval; t += minorInterval) {
      const isMajor = t % markerInterval === 0;
      const mins = Math.floor(t / 60);
      const secs = Math.floor(t % 60);
      result.push({
        time: t,
        label: isMajor ? `${mins}:${secs.toString().padStart(2, '0')}` : '',
        isMajor,
      });
    }

    return result;
  }, [totalDuration, markerInterval]);

  const width = Math.max((totalDuration + 10) * zoomLevel, 800);

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const time = x / zoomLevel;
    onSeek(Math.max(0, Math.min(time, totalDuration)));
  };

  return (
    <div
      className="h-6 bg-zinc-800 border-b border-zinc-700 cursor-pointer select-none"
      onClick={handleClick}
      style={{ width }}
    >
      <div className="relative h-full">
        {markers.map(({ time, label, isMajor }) => (
          <div
            key={time}
            className="absolute top-0 h-full flex flex-col items-center"
            style={{ left: time * zoomLevel }}
          >
            {/* Label */}
            {label && (
              <span className="text-[10px] text-zinc-400 px-0.5 leading-none mt-0.5">
                {label}
              </span>
            )}
            {/* Tick mark */}
            <div
              className={`flex-1 w-px ${
                isMajor ? 'bg-zinc-500' : 'bg-zinc-600'
              }`}
              style={{ marginTop: label ? 0 : '12px' }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
