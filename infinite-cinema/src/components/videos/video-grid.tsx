'use client';

import { VideoCard } from './video-card';
import type { Video } from '@/lib/hooks/use-videos';

interface VideoGridProps {
  videos: Video[];
  viewMode: 'grid' | 'list';
  onVideoDeleted?: () => void;
}

export function VideoGrid({ videos, viewMode, onVideoDeleted }: VideoGridProps) {
  if (videos.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <div className="rounded-full bg-muted p-6 mb-4">
          <svg
            className="h-12 w-12 text-muted-foreground"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"
            />
          </svg>
        </div>
        <h3 className="text-lg font-semibold mb-1">No videos found</h3>
        <p className="text-sm text-muted-foreground max-w-md">
          Upload your first video to get started with Infinite Cinema.
        </p>
      </div>
    );
  }

  return (
    <div
      className={
        viewMode === 'grid'
          ? 'grid gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
          : 'flex flex-col gap-4'
      }
    >
      {videos.map((video) => (
        <VideoCard key={video.id} video={video} viewMode={viewMode} onDelete={onVideoDeleted} />
      ))}
    </div>
  );
}
