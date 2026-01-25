'use client';

import { Check, Loader2, AlertCircle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { VideoStatus } from '@/lib/types/database';

interface ProcessingStatusProps {
  status: VideoStatus;
  statusMessage?: string | null;
  processingStartedAt?: string | null;
  processingCompletedAt?: string | null;
}

const PROCESSING_STEPS: { status: VideoStatus; label: string }[] = [
  { status: 'UPLOADED', label: 'Uploaded' },
  { status: 'PROXY_GENERATING', label: 'Generating Proxy' },
  { status: 'PROXY_READY', label: 'Proxy Ready' },
  { status: 'TRANSCRIBING', label: 'Transcribing Audio' },
  { status: 'ANALYZING', label: 'AI Analysis' },
  { status: 'INDEXING', label: 'Indexing Content' },
  { status: 'READY', label: 'Ready to Search' },
];

export function ProcessingStatus({
  status,
  statusMessage,
  processingStartedAt,
  processingCompletedAt,
}: ProcessingStatusProps) {
  const currentStepIndex = PROCESSING_STEPS.findIndex((step) => step.status === status);
  const isError = status === 'ERROR';
  const isComplete = status === 'READY';

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Processing Status</CardTitle>
          {isComplete && (
            <Badge variant="outline" className="text-green-600">
              Complete
            </Badge>
          )}
          {isError && (
            <Badge variant="destructive">Error</Badge>
          )}
          {!isComplete && !isError && (
            <Badge>In Progress</Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Processing Steps */}
        <div className="space-y-4">
          {PROCESSING_STEPS.map((step, index) => {
            const isCurrentStep = step.status === status;
            // If status is READY (complete), all steps including READY should be marked as past
            const isPastStep = isComplete ? index <= currentStepIndex : index < currentStepIndex;
            const isActive = isCurrentStep || isPastStep;

            return (
              <div key={step.status} className="flex items-center gap-3">
                {/* Step Icon */}
                <div
                  className={`flex-shrink-0 h-8 w-8 rounded-full flex items-center justify-center ${
                    isPastStep
                      ? 'bg-primary text-primary-foreground'
                      : isCurrentStep && !isError
                      ? 'bg-primary/20 text-primary border-2 border-primary'
                      : 'bg-muted text-muted-foreground'
                  }`}
                >
                  {isPastStep ? (
                    <Check className="h-4 w-4" />
                  ) : isCurrentStep && !isError ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <span className="text-sm">{index + 1}</span>
                  )}
                </div>

                {/* Step Label */}
                <div className="flex-1">
                  <p
                    className={`text-sm font-medium ${
                      isActive ? 'text-foreground' : 'text-muted-foreground'
                    }`}
                  >
                    {step.label}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Error Message */}
        {isError && statusMessage && (
          <div className="flex items-start gap-3 p-4 bg-destructive/10 border border-destructive/20 rounded-lg">
            <AlertCircle className="h-5 w-5 text-destructive mt-0.5 flex-shrink-0" />
            <div className="flex-1">
              <p className="font-medium text-destructive text-sm">
                Processing Error
              </p>
              <p className="text-sm text-destructive/80 mt-1">{statusMessage}</p>
            </div>
          </div>
        )}

        {/* Processing Times */}
        {(processingStartedAt || processingCompletedAt) && (
          <div className="text-xs text-muted-foreground space-y-1 pt-4 border-t">
            {processingStartedAt && (
              <p>Started: {formatDate(processingStartedAt)}</p>
            )}
            {processingCompletedAt && (
              <p>Completed: {formatDate(processingCompletedAt)}</p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function formatDate(dateString: string): string {
  const date = new Date(dateString);
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}
