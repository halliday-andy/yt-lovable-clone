/**
 * Time Estimate Component
 * Shows processing time estimate before upload
 */

'use client';

import { Card } from '@/components/ui/card';
import { Clock, Zap } from 'lucide-react';
import {
  estimateProcessingTime,
  formatEstimatedTime,
} from '@/lib/processing/time-estimator';

interface TimeEstimateProps {
  videoDurationSeconds: number;
}

export function TimeEstimate({ videoDurationSeconds }: TimeEstimateProps) {
  const estimate = estimateProcessingTime(videoDurationSeconds);

  return (
    <Card className="p-4 bg-muted/50">
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Zap className="h-4 w-4 text-primary" />
          <span className="font-medium text-sm">Processing Estimate</span>
        </div>

        <div className="flex items-center gap-3">
          <Clock className="h-5 w-5 text-muted-foreground" />
          <div>
            <div className="font-semibold text-lg">
              {formatEstimatedTime(estimate.totalSeconds)}
            </div>
            <div className="text-xs text-muted-foreground">
              Based on {Math.round(videoDurationSeconds / 60)}min video
            </div>
          </div>
        </div>

        <div className="text-xs text-muted-foreground space-y-1">
          <div>Processing includes:</div>
          <ul className="list-disc list-inside space-y-0.5 ml-2">
            <li>Transcription with speaker identification</li>
            <li>AI-powered moment extraction</li>
            <li>Safety & copyright detection</li>
            <li>Semantic search indexing</li>
          </ul>
        </div>
      </div>
    </Card>
  );
}
