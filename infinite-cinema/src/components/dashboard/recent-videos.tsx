import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { ArrowRight, Video } from 'lucide-react';

export function RecentVideos() {
  // TODO: Fetch from Supabase
  const videos: { id: string; title: string; status: string; created_at: string }[] = [];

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
              {videos.map((video) => (
                <div
                  key={video.id}
                  className="flex items-center justify-between rounded-lg border p-4"
                >
                  <div className="flex items-center gap-4">
                    <div className="h-16 w-24 rounded bg-muted" />
                    <div>
                      <p className="font-medium">{video.title}</p>
                      <p className="text-sm text-muted-foreground">
                        {video.status} • {video.created_at}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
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
