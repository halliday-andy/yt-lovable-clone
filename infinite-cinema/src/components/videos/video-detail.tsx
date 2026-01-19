'use client';

import { Calendar, Clock, HardDrive, Youtube, Tag } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { Video } from '@/lib/hooks/use-videos';

interface VideoDetailProps {
  video: Video;
}

export function VideoDetail({ video }: VideoDetailProps) {
  return (
    <div className="space-y-6">
      {/* Metadata */}
      <Card>
        <CardHeader>
          <CardTitle>Video Information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <h3 className="text-lg font-semibold mb-1">{video.title}</h3>
            {video.description && (
              <p className="text-sm text-muted-foreground">{video.description}</p>
            )}
          </div>

          <div className="grid gap-3 text-sm">
            {/* YouTube URL */}
            {video.youtube_url && (
              <div className="flex items-center gap-2">
                <Youtube className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                <span className="text-muted-foreground min-w-24">YouTube:</span>
                <a
                  href={video.youtube_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:underline truncate"
                >
                  {video.youtube_url}
                </a>
              </div>
            )}

            {/* Channel ID */}
            {video.channel_id && (
              <div className="flex items-center gap-2">
                <Tag className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                <span className="text-muted-foreground min-w-24">Channel ID:</span>
                <span className="font-mono text-xs">{video.channel_id}</span>
              </div>
            )}

            {/* Publish Date */}
            {video.publish_date && (
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                <span className="text-muted-foreground min-w-24">Published:</span>
                <span>{formatDate(video.publish_date)}</span>
              </div>
            )}

            {/* Duration */}
            {video.duration_seconds && (
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                <span className="text-muted-foreground min-w-24">Duration:</span>
                <span>{formatDuration(video.duration_seconds)}</span>
              </div>
            )}

            {/* File Size */}
            {video.file_size_bytes && (
              <div className="flex items-center gap-2">
                <HardDrive className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                <span className="text-muted-foreground min-w-24">File Size:</span>
                <span>{formatFileSize(video.file_size_bytes)}</span>
              </div>
            )}
          </div>

          {/* Upload Date */}
          <div className="pt-3 border-t text-xs text-muted-foreground">
            Uploaded: {formatDateTime(video.created_at)}
          </div>
        </CardContent>
      </Card>

      {/* Associated Entities - Placeholder */}
      <Card>
        <CardHeader>
          <CardTitle>Associated Entities</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Entities will appear here after video processing is complete
          </p>
        </CardContent>
      </Card>

      {/* Narrative Blocks - Placeholder */}
      <Card>
        <CardHeader>
          <CardTitle>Narrative Blocks</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Scene segmentation will appear here after video analysis
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

function formatDate(dateString: string): string {
  const date = new Date(dateString);
  return date.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatDateTime(dateString: string): string {
  const date = new Date(dateString);
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);

  if (hours > 0) {
    return `${hours}h ${minutes}m ${secs}s`;
  }
  return `${minutes}m ${secs}s`;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  if (bytes < 1024 * 1024 * 1024)
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  return (bytes / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
}
