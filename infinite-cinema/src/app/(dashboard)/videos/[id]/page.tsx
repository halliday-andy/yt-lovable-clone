'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { VideoPlayer } from '@/components/videos/video-player';
import { VideoDetail } from '@/components/videos/video-detail';
import { ProcessingStatus } from '@/components/videos/processing-status';
import { createClient } from '@/lib/supabase/client';
import type { Video } from '@/lib/hooks/use-videos';

interface VideoPageProps {
  params: Promise<{ id: string }>;
}

export default function VideoPage({ params }: VideoPageProps) {
  const resolvedParams = use(params);
  const [video, setVideo] = useState<Video | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchVideo = async () => {
      try {
        setLoading(true);
        setError(null);

        const supabase = createClient();
        const { data, error: fetchError } = await supabase
          .from('videos')
          .select('*')
          .eq('id', resolvedParams.id)
          .single();

        if (fetchError) {
          throw fetchError;
        }

        if (!data) {
          throw new Error('Video not found');
        }

        setVideo(data as Video);
      } catch (err) {
        console.error('Error fetching video:', err);
        setError(err instanceof Error ? err.message : 'Failed to load video');
      } finally {
        setLoading(false);
      }
    };

    fetchVideo();
  }, [resolvedParams.id]);

  if (loading) {
    return (
      <div className="container py-8">
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </div>
    );
  }

  if (error || !video) {
    return (
      <div className="container py-8">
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
          <h3 className="text-lg font-semibold mb-1">Error Loading Video</h3>
          <p className="text-sm text-muted-foreground max-w-md mb-4">
            {error || 'Video not found'}
          </p>
          <Link href="/videos">
            <Button variant="outline">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Library
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container py-8">
      {/* Header */}
      <div className="mb-6">
        <Link href="/videos">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Library
          </Button>
        </Link>
      </div>

      {/* Main Content */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left Column - Video Player & Details */}
        <div className="lg:col-span-2 space-y-6">
          <VideoPlayer
            videoUrl={video.supabase_proxy_path}
            title={video.title}
          />
          <VideoDetail video={video} />
        </div>

        {/* Right Column - Processing Status */}
        <div className="lg:col-span-1">
          <ProcessingStatus
            status={video.status}
            statusMessage={video.status_message}
            processingStartedAt={video.processing_started_at}
            processingCompletedAt={video.processing_completed_at}
          />
        </div>
      </div>
    </div>
  );
}
