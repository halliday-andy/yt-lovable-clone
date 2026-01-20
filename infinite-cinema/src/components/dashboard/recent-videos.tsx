'use client';

import { useEffect, useState, useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, Video } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

interface VideoItem {
  id: string;
  title: string;
  status: string;
  created_at: string;
  thumbnail_url?: string;
  duration_seconds?: number;
}

export function RecentVideos() {
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const supabase = useMemo(() => createClient(), []);

  useEffect(() => {
    async function fetchRecent() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data } = await supabase
        .from('videos')
        .select('id, title, status, created_at, thumbnail_url, duration_seconds')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(5);

      setVideos(data || []);
    }

    fetchRecent();
  }, [supabase]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Recent Videos</CardTitle>
        <CardDescription>Your recently uploaded videos</CardDescription>
      </CardHeader>
      <CardContent>
        {videos.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <Video className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="font-semibold">No videos yet</h3>
            <p className="text-sm text-muted-foreground mb-4">
              Upload your first video to get started
            </p>
            <Button asChild>
              <Link href="/upload">Upload Video</Link>
            </Button>
          </div>
        ) : (
          <>
            <div className="space-y-4">
              {videos.map((video) => {
                const uploadedDate = new Date(video.created_at).toLocaleDateString();
                const durationMin = video.duration_seconds
                  ? Math.floor(video.duration_seconds / 60)
                  : null;

                return (
                  <div
                    key={video.id}
                    className="flex items-center justify-between rounded-lg border p-4 hover:bg-muted/50 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-4">
                      {video.thumbnail_url ? (
                        <div className="relative h-16 w-24 rounded overflow-hidden">
                          <Image
                            src={video.thumbnail_url}
                            alt={video.title}
                            fill
                            className="object-cover"
                            sizes="96px"
                          />
                        </div>
                      ) : (
                        <div className="h-16 w-24 rounded bg-muted flex items-center justify-center">
                          <Video className="h-6 w-6 text-muted-foreground" />
                        </div>
                      )}
                      <div>
                        <p className="font-medium">{video.title}</p>
                        <p className="text-sm text-muted-foreground">
                          {video.status}
                          {durationMin && ` • ${durationMin} min`}
                          {` • ${uploadedDate}`}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mt-4 flex justify-end">
              <Button variant="ghost" asChild>
                <Link href="/library">
                  View All
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
