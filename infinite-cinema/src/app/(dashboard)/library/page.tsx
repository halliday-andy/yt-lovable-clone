'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Upload, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { VideoFilters, type ViewMode } from '@/components/videos/video-filters';
import { VideoGrid } from '@/components/videos/video-grid';
import { useVideos, type SortField, type SortOrder } from '@/lib/hooks/use-videos';
import type { VideoStatus } from '@/lib/types/database';

export default function LibraryPage() {
  const [statusFilter, setStatusFilter] = useState<VideoStatus | 'all'>('all');
  const [sortField, setSortField] = useState<SortField>('created_at');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');

  const { videos, loading, error, refetch } = useVideos({
    statusFilter,
    sortField,
    sortOrder,
    limit: 50,
  });

  const handleVideoDeleted = () => {
    refetch();
  };

  return (
    <div className="container py-8">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Video Library</h1>
          <p className="text-muted-foreground mt-2">
            Browse and manage your video collection
          </p>
        </div>
        <Link href="/upload">
          <Button>
            <Upload className="h-4 w-4 mr-2" />
            Upload Video
          </Button>
        </Link>
      </div>

      <div className="space-y-6">
        {/* Filters */}
        <VideoFilters
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          sortField={sortField}
          onSortFieldChange={setSortField}
          sortOrder={sortOrder}
          onSortOrderChange={setSortOrder}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
        />

        {/* Loading State */}
        {loading && (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        )}

        {/* Error State */}
        {error && (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="rounded-full bg-destructive/10 p-6 mb-4">
              <svg
                className="h-12 w-12 text-destructive"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            </div>
            <h3 className="text-lg font-semibold mb-1">Error Loading Videos</h3>
            <p className="text-sm text-muted-foreground max-w-md">{error}</p>
          </div>
        )}

        {/* Video Grid */}
        {!loading && !error && (
          <VideoGrid videos={videos} viewMode={viewMode} onVideoDeleted={handleVideoDeleted} />
        )}

        {/* Video Count */}
        {!loading && !error && videos.length > 0 && (
          <div className="text-sm text-muted-foreground text-center py-4">
            Showing {videos.length} video{videos.length !== 1 ? 's' : ''}
          </div>
        )}
      </div>
    </div>
  );
}
