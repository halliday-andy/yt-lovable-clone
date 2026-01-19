'use client';

import Link from 'next/link';
import Image from 'next/image';
import { Clock, Calendar, FileVideo } from 'lucide-react';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { Video } from '@/lib/hooks/use-videos';
import type { VideoStatus } from '@/lib/types/database';

interface VideoCardProps {
  video: Video;
  viewMode?: 'grid' | 'list';
}

export function VideoCard({ video, viewMode = 'grid' }: VideoCardProps) {
  const isListView = viewMode === 'list';

  return (
    <Link href={`/videos/${video.id}`}>
      <Card
        className={`group hover:border-primary transition-colors cursor-pointer ${
          isListView ? 'flex flex-row' : ''
        }`}
      >
        {/* Thumbnail */}
        <div
          className={`${
            isListView ? 'w-48 flex-shrink-0' : 'w-full aspect-video'
          } bg-muted flex items-center justify-center relative overflow-hidden`}
        >
          {video.thumbnail_path ? (
            <Image
              src={video.thumbnail_path}
              alt={video.title}
              fill
              className="object-cover"
            />
          ) : (
            <FileVideo className="h-12 w-12 text-muted-foreground" />
          )}
          <div className="absolute top-2 right-2">
            <StatusBadge status={video.status} />
          </div>
        </div>

        {/* Content */}
        <div className={`flex-1 ${isListView ? 'flex flex-col' : ''}`}>
          <CardHeader className={isListView ? 'pb-2' : ''}>
            <h3
              className={`font-semibold line-clamp-2 group-hover:text-primary transition-colors ${
                isListView ? 'text-base' : 'text-lg'
              }`}
            >
              {video.title}
            </h3>
          </CardHeader>

          {video.description && !isListView && (
            <CardContent className="pb-3">
              <p className="text-sm text-muted-foreground line-clamp-2">
                {video.description}
              </p>
            </CardContent>
          )}

          <CardFooter
            className={`flex gap-4 text-xs text-muted-foreground ${
              isListView ? 'mt-auto' : ''
            }`}
          >
            {video.duration_seconds && (
              <div className="flex items-center gap-1">
                <Clock className="h-3 w-3" />
                <span>{formatDuration(video.duration_seconds)}</span>
              </div>
            )}
            {video.publish_date && (
              <div className="flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                <span>{formatDate(video.publish_date)}</span>
              </div>
            )}
            {video.file_size_bytes && !isListView && (
              <div className="ml-auto text-xs">
                {formatFileSize(video.file_size_bytes)}
              </div>
            )}
          </CardFooter>
        </div>
      </Card>
    </Link>
  );
}

function StatusBadge({ status }: { status: VideoStatus }) {
  const statusConfig: Record<
    VideoStatus,
    { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }
  > = {
    UPLOADED: { label: 'Uploaded', variant: 'secondary' },
    PROXY_GENERATING: { label: 'Processing', variant: 'default' },
    PROXY_READY: { label: 'Proxy Ready', variant: 'default' },
    TRANSCRIBING: { label: 'Transcribing', variant: 'default' },
    ANALYZING: { label: 'Analyzing', variant: 'default' },
    INDEXING: { label: 'Indexing', variant: 'default' },
    READY: { label: 'Ready', variant: 'outline' },
    ERROR: { label: 'Error', variant: 'destructive' },
  };

  const config = statusConfig[status];

  return (
    <Badge variant={config.variant} className="text-xs">
      {config.label}
    </Badge>
  );
}

function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);

  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${minutes}:${secs.toString().padStart(2, '0')}`;
}

function formatDate(dateString: string): string {
  const date = new Date(dateString);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  if (bytes < 1024 * 1024 * 1024)
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  return (bytes / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
}
