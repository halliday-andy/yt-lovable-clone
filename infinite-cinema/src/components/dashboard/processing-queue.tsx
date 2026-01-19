import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { CheckCircle2, Loader2 } from 'lucide-react';

interface ProcessingVideo {
  id: string;
  title: string;
  status: string;
  progress: number;
}

export function ProcessingQueue() {
  // TODO: Fetch from Supabase
  const processingVideos: ProcessingVideo[] = [];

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
            {processingVideos.map((video) => (
              <div key={video.id} className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
                    <span className="text-sm font-medium">{video.title}</span>
                  </div>
                  <span className="text-sm text-muted-foreground">
                    {video.progress}%
                  </span>
                </div>
                <Progress value={video.progress} className="h-2" />
                <p className="text-xs text-muted-foreground">{video.status}</p>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
