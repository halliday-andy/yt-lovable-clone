'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { VideoStatus } from '@/lib/types/database';

export interface Video {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  youtube_url: string | null;
  channel_id: string | null;
  publish_date: string | null;
  supabase_proxy_path: string | null;
  thumbnail_path: string | null;
  duration_seconds: number | null;
  file_size_bytes: number | null;
  status: VideoStatus;
  status_message: string | null;
  processing_started_at: string | null;
  processing_completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export type SortField = 'created_at' | 'title' | 'status' | 'publish_date';
export type SortOrder = 'asc' | 'desc';

export interface UseVideosOptions {
  statusFilter?: VideoStatus | 'all';
  sortField?: SortField;
  sortOrder?: SortOrder;
  limit?: number;
}

export interface UseVideosReturn {
  videos: Video[];
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

export function useVideos({
  statusFilter = 'all',
  sortField = 'created_at',
  sortOrder = 'desc',
  limit = 50,
}: UseVideosOptions = {}): UseVideosReturn {
  const [videos, setVideos] = useState<Video[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchVideos = async () => {
    try {
      setLoading(true);
      setError(null);

      const supabase = createClient();

      // Build query
      let query = supabase
        .from('videos')
        .select('*')
        .order(sortField, { ascending: sortOrder === 'asc' })
        .limit(limit);

      // Apply status filter
      if (statusFilter !== 'all') {
        query = query.eq('status', statusFilter);
      }

      const { data, error: fetchError } = await query;

      if (fetchError) {
        throw fetchError;
      }

      setVideos(data || []);
    } catch (err) {
      console.error('Error fetching videos:', err);
      setError(err instanceof Error ? err.message : 'Failed to fetch videos');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchVideos();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, sortField, sortOrder, limit]);

  // Poll for updates when there are processing videos
  useEffect(() => {
    const hasProcessingVideos = videos.some(
      (v) => v.status !== 'READY' && v.status !== 'ERROR'
    );

    if (!hasProcessingVideos) return;

    console.log('[useVideos] Polling enabled - processing videos detected');

    const pollInterval = setInterval(() => {
      console.log('[useVideos] Polling for updates...');
      fetchVideos();
    }, 5000); // Poll every 5 seconds (less aggressive than single video page)

    return () => {
      console.log('[useVideos] Polling cleanup');
      clearInterval(pollInterval);
    };
  }, [videos]);

  return {
    videos,
    loading,
    error,
    refetch: fetchVideos,
  };
}
