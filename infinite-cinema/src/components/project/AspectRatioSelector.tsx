'use client';

import { Button } from '@/components/ui/button';
import { Maximize2, Smartphone, Square } from 'lucide-react';
import type { AspectRatio } from '@/lib/types/projects';

interface AspectRatioSelectorProps {
  value: AspectRatio;
  onChange: (ratio: AspectRatio) => void;
}

export function AspectRatioSelector({ value, onChange }: AspectRatioSelectorProps) {
  const ratios: { value: AspectRatio; label: string; icon: React.ReactNode }[] = [
    { value: '16:9', label: '16:9', icon: <Maximize2 className="h-4 w-4" /> },
    { value: '9:16', label: '9:16', icon: <Smartphone className="h-4 w-4" /> },
    { value: '1:1', label: '1:1', icon: <Square className="h-4 w-4" /> },
  ];

  return (
    <div className="flex items-center gap-1 bg-muted p-1 rounded-lg">
      {ratios.map((ratio) => (
        <Button
          key={ratio.value}
          variant={value === ratio.value ? 'default' : 'ghost'}
          size="sm"
          onClick={() => onChange(ratio.value)}
          className="gap-2"
        >
          {ratio.icon}
          {ratio.label}
        </Button>
      ))}
    </div>
  );
}
