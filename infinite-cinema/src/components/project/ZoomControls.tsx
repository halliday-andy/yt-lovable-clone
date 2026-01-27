'use client';

import { ZoomIn, ZoomOut, Maximize2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface ZoomControlsProps {
  zoomLevel: number;
  onZoomChange: (level: number) => void;
  onFitToWindow?: () => void;
}

const MIN_ZOOM = 20;
const MAX_ZOOM = 200;
const ZOOM_STEP = 20;

export function ZoomControls({ zoomLevel, onZoomChange, onFitToWindow }: ZoomControlsProps) {
  const handleZoomIn = () => {
    onZoomChange(Math.min(zoomLevel + ZOOM_STEP, MAX_ZOOM));
  };

  const handleZoomOut = () => {
    onZoomChange(Math.max(zoomLevel - ZOOM_STEP, MIN_ZOOM));
  };

  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onZoomChange(parseInt(e.target.value, 10));
  };

  // Calculate percentage for display
  const zoomPercent = Math.round((zoomLevel / 100) * 100);

  return (
    <div className="flex items-center gap-2 px-3 py-1.5 bg-zinc-800 rounded-md">
      <Button
        variant="ghost"
        size="sm"
        onClick={handleZoomOut}
        disabled={zoomLevel <= MIN_ZOOM}
        className="h-6 w-6 p-0 text-zinc-400 hover:text-white disabled:opacity-30"
        title="Zoom Out"
      >
        <ZoomOut className="h-3.5 w-3.5" />
      </Button>

      <input
        type="range"
        min={MIN_ZOOM}
        max={MAX_ZOOM}
        step={10}
        value={zoomLevel}
        onChange={handleSliderChange}
        className="w-20 h-1 bg-zinc-600 rounded-full appearance-none cursor-pointer
          [&::-webkit-slider-thumb]:appearance-none
          [&::-webkit-slider-thumb]:w-3
          [&::-webkit-slider-thumb]:h-3
          [&::-webkit-slider-thumb]:bg-white
          [&::-webkit-slider-thumb]:rounded-full
          [&::-webkit-slider-thumb]:cursor-pointer
          [&::-webkit-slider-thumb]:hover:bg-blue-400"
        title={`Zoom: ${zoomPercent}%`}
      />

      <Button
        variant="ghost"
        size="sm"
        onClick={handleZoomIn}
        disabled={zoomLevel >= MAX_ZOOM}
        className="h-6 w-6 p-0 text-zinc-400 hover:text-white disabled:opacity-30"
        title="Zoom In"
      >
        <ZoomIn className="h-3.5 w-3.5" />
      </Button>

      <span className="text-xs text-zinc-400 w-10 text-center">{zoomPercent}%</span>

      {onFitToWindow && (
        <Button
          variant="ghost"
          size="sm"
          onClick={onFitToWindow}
          className="h-6 w-6 p-0 text-zinc-400 hover:text-white ml-1"
          title="Fit to Window"
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </Button>
      )}
    </div>
  );
}
