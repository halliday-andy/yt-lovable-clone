/**
 * Processing Progress Component
 * Shows real-time processing progress with time estimates
 */

'use client';

import { useEffect, useState } from 'react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Clock, CheckCircle, Loader2 } from 'lucide-react';
import {
  estimateProcessingTime,
  formatEstimatedTime,
  getCurrentStage,
  calculateProgress,
  type ProcessingEstimate,
} from '@/lib/processing/time-estimator';

interface ProcessingProgressProps {
  videoDurationSeconds: number;
  startedAt: Date;
  status: 'PROCESSING' | 'READY' | 'ERROR';
  currentStage?: string;
}

export function ProcessingProgress({
  videoDurationSeconds,
  startedAt,
  status,
  currentStage,
}: ProcessingProgressProps) {
  const [estimate] = useState<ProcessingEstimate>(() =>
    estimateProcessingTime(videoDurationSeconds)
  );
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    if (status !== 'PROCESSING') return;

    const interval = setInterval(() => {
      const now = new Date();
      const elapsed = Math.floor((now.getTime() - startedAt.getTime()) / 1000);
      setElapsedSeconds(elapsed);
    }, 1000);

    return () => clearInterval(interval);
  }, [startedAt, status]);

  const progress = calculateProgress(estimate, elapsedSeconds);
  const current = getCurrentStage(estimate, elapsedSeconds);
  const remainingSeconds = Math.max(0, estimate.totalSeconds - elapsedSeconds);

  if (status === 'READY') {
    return (
      <Card className="p-4 bg-green-500/10 border-green-500/20">
        <div className="flex items-center gap-3">
          <CheckCircle className="h-5 w-5 text-green-500" />
          <div className="flex-1">
            <div className="font-medium">Processing Complete</div>
            <div className="text-sm text-muted-foreground">
              Video is ready for search
            </div>
          </div>
        </div>
      </Card>
    );
  }

  if (status === 'ERROR') {
    return (
      <Card className="p-4 bg-destructive/10 border-destructive/20">
        <div className="flex items-center gap-3">
          <div className="font-medium text-destructive">Processing Failed</div>
        </div>
      </Card>
    );
  }

  return (
    <Card className="p-6">
      <div className="space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
            <span className="font-semibold">Processing Video</span>
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Clock className="h-4 w-4" />
            <span>{formatEstimatedTime(remainingSeconds)} remaining</span>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">
              {current?.stage.name || 'Processing'}
            </span>
            <span className="font-medium">{progress}%</span>
          </div>
          <div className="h-2 bg-muted rounded-full overflow-hidden">
            <div
              className="h-full bg-primary transition-all duration-500 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {/* Current Stage */}
        {current && (
          <div className="text-sm text-muted-foreground">
            {current.stage.description}
          </div>
        )}

        {/* Stages List */}
        <div className="space-y-2">
          {estimate.stages.map((stage, index) => {
            const isComplete = current ? index < current.index : false;
            const isCurrent = current?.index === index;

            return (
              <div
                key={stage.name}
                className="flex items-center justify-between text-sm"
              >
                <div className="flex items-center gap-2">
                  {isComplete ? (
                    <CheckCircle className="h-4 w-4 text-green-500" />
                  ) : isCurrent ? (
                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
                  ) : (
                    <div className="h-4 w-4 rounded-full border-2 border-muted" />
                  )}
                  <span
                    className={
                      isCurrent
                        ? 'font-medium'
                        : isComplete
                        ? 'text-muted-foreground line-through'
                        : 'text-muted-foreground'
                    }
                  >
                    {stage.name}
                  </span>
                </div>
                <Badge variant="outline" className="text-xs">
                  {formatEstimatedTime(stage.estimatedSeconds)}
                </Badge>
              </div>
            );
          })}
        </div>

        {/* Total Estimate */}
        <div className="pt-4 border-t text-sm text-muted-foreground">
          Total estimated time: {formatEstimatedTime(estimate.totalSeconds)}
        </div>
      </div>
    </Card>
  );
}
