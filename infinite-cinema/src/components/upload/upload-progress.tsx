'use client';

import { Progress } from '@/components/ui/progress';
import { Loader2 } from 'lucide-react';

interface UploadProgressProps {
  progress: number;
  fileName?: string;
}

export function UploadProgress({ progress, fileName }: UploadProgressProps) {
  const percentage = Math.round(progress);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Loader2 className="h-5 w-5 animate-spin text-primary" />
        <div className="flex-1">
          <p className="text-sm font-medium">
            {fileName ? `Uploading ${fileName}` : 'Uploading...'}
          </p>
          <p className="text-xs text-muted-foreground">
            {percentage}% complete
          </p>
        </div>
      </div>
      <Progress value={progress} className="h-2" />
    </div>
  );
}
