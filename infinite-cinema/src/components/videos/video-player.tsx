'use client';

import { Card } from '@/components/ui/card';
import { FileVideo } from 'lucide-react';

interface VideoPlayerProps {
  videoUrl?: string | null;
  title: string;
}

export function VideoPlayer({ videoUrl, title }: VideoPlayerProps) {
  console.log('[VideoPlayer] videoUrl:', videoUrl);

  if (!videoUrl) {
    return (
      <Card className="aspect-video flex items-center justify-center bg-muted">
        <div className="text-center">
          <FileVideo className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
          <p className="text-sm text-muted-foreground">
            Video preview not available
          </p>
        </div>
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden">
      <video
        key={videoUrl}
        className="w-full aspect-video bg-black"
        controls
        preload="metadata"
      >
        <source src={videoUrl} type="video/mp4" />
        Your browser does not support the video tag.
      </video>
    </Card>
  );
}
