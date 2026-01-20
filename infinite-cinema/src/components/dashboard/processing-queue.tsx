'use client';

import { useEffect, useState, useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { CheckCircle2, Loader2, Clock } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import {
  estimateProcessingTime,
  formatEstimatedTime,
  calculateProgress,
} from '@/lib/processing/time-estimator';

interface ProcessingVideo {
  id: string;
  title: string;
  status: string;
  progress: number;
  duration_seconds?: number;
  started_at?: string;
  current_step?: string;
}

export function ProcessingQueue() {
  const [processingVideos, setProcessingVideos] = useState<ProcessingVideo[]>([]);
  const supabase = useMemo(() => createClient(), []);

  useEffect(() => {
    async function fetchProcessing() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Fetch videos that are currently processing
      const { data: videos } = await supabase
        .from('videos')
        .select('id, title, status, status_message, duration_seconds, created_at')
        .eq('user_id', user.id)
        .in('status', ['UPLOADING', 'PROCESSING', 'TRANSCRIBING', 'ANALYZING', 'INDEXING'])
        .order('created_at', { ascending: false });

      // Fetch processing checkpoints for progress
      const videoIds = videos?.map(v => v.id) || [];
      const { data: checkpoints } = await supabase
        .from('processing_checkpoints')
        .select('video_id, current_step, progress_percentage')
        .in('video_id', videoIds);

      // Merge data
      const merged = videos?.map(video => {
        const checkpoint = checkpoints?.find(cp => cp.video_id === video.id);
        return {
          id: video.id,
          title: video.title,
          status: video.status_message || video.status,
          progress: checkpoint?.progress_percentage || 0,
          duration_seconds: video.duration_seconds,
          started_at: video.created_at,
          current_step: checkpoint?.current_step,
        };
      }) || [];

      setProcessingVideos(merged);
    }

    fetchProcessing();
    const interval = setInterval(fetchProcessing, 5000); // Poll every 5s
    return () => clearInterval(interval);
  }, [supabase]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Processing Queue</CardTitle>
        <CardDescription>Videos currently being analyzed</CardDescription>
      </CardHeader>
      <CardContent>
        {processingVideos.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <CheckCircle2 className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="font-semibold">All caught up!</h3>
            <p className="text-sm text-muted-foreground">
              No videos are currently processing
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {processingVideos.map((video) => {
              const estimate = video.duration_seconds
                ? estimateProcessingTime(video.duration_seconds)
                : null;

              const elapsedSeconds = video.started_at
                ? Math.floor(
                    (Date.now() - new Date(video.started_at).getTime()) / 1000
                  )
                : 0;

              const progress = estimate
                ? calculateProgress(estimate, elapsedSeconds)
                : video.progress;

              const remainingSeconds = estimate
                ? Math.max(0, estimate.totalSeconds - elapsedSeconds)
                : 0;

              return (
                <div key={video.id} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin text-primary" />
                      <span className="text-sm font-medium">{video.title}</span>
                    </div>
                    <span className="text-sm text-muted-foreground">
                      {progress}%
                    </span>
                  </div>
                  <Progress value={progress} className="h-2" />
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-muted-foreground">{video.status}</p>
                    {estimate && remainingSeconds > 0 && (
                      <div className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Clock className="h-3 w-3" />
                        <span>{formatEstimatedTime(remainingSeconds)} left</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
