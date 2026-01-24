'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Clock, Calendar, FileVideo, Trash2, Loader2 } from 'lucide-react';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import type { Video } from '@/lib/hooks/use-videos';
import type { VideoStatus } from '@/lib/types/database';

interface VideoCardProps {
  video: Video;
  viewMode?: 'grid' | 'list';
  onDelete?: () => void;
}

export function VideoCard({ video, viewMode = 'grid', onDelete }: VideoCardProps) {
  const isListView = viewMode === 'list';
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const { showToast } = useToast();

  const handleDeleteClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setShowDeleteDialog(true);
  };

  const confirmDelete = async () => {
    setIsDeleting(true);
    try {
      const response = await fetch(`/api/videos/${video.id}/delete`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to delete video');
      }

      const data = await response.json();
      showToast(`Video "${video.title}" deleted successfully`, 'success');

      // Notify parent to refresh the list
      if (onDelete) {
        onDelete();
      }
    } catch (error) {
      console.error('Delete error:', error);
      showToast(
        error instanceof Error ? error.message : 'Failed to delete video',
        'error'
      );
    } finally {
      setIsDeleting(false);
      setShowDeleteDialog(false);
    }
  };

  return (
    <>
      <div className="relative group">
        <Link href={`/videos/${video.id}`}>
          <Card
            className={`hover:border-primary transition-colors cursor-pointer ${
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

        {/* Delete Button - appears on hover */}
        <div className="absolute top-2 left-2 opacity-0 group-hover:opacity-100 transition-opacity">
          <Button
            variant="destructive"
            size="sm"
            className="h-8 w-8 p-0"
            onClick={handleDeleteClick}
            disabled={isDeleting}
          >
            {isDeleting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Trash2 className="h-4 w-4" />
            )}
          </Button>
        </div>
      </div>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Video?</AlertDialogTitle>
            <AlertDialogDescription className="space-y-2">
              <p>
                This will permanently delete <strong>{video.title}</strong> and all associated data:
              </p>
              <ul className="list-disc list-inside text-sm space-y-1">
                <li>All searchable atoms and embeddings</li>
                <li>Transcript and narrative blocks</li>
                <li>Saved clips referencing this video</li>
                <li>Entity relationships</li>
              </ul>
              <p className="text-destructive font-medium mt-4">
                This action cannot be undone.
              </p>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Deleting...
                </>
              ) : (
                'Delete Permanently'
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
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
