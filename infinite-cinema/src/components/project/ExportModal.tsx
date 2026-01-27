'use client';

import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Download, Loader2, CheckCircle2, Settings, Film, AlertCircle } from 'lucide-react';
import type { AspectRatio } from '@/lib/types/projects';
import type { CaptionMode, CaptionStyle } from './CaptionControls';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectId: string;
  projectName: string;
  clipCount: number;
  aspectRatio: AspectRatio;
  captionMode: CaptionMode;
  captionStyle: CaptionStyle;
}

type ExportStatus = 'idle' | 'exporting' | 'success' | 'error';
type QualityPreset = 'high' | 'medium' | 'low';

interface ExportedFile {
  path: string;
  downloadUrl: string;
  filename: string;
}

interface ExportProgress {
  stage: 'preparing' | 'processing' | 'encoding' | 'finalizing';
  progress: number; // 0-100
  currentClip?: number;
  totalClips?: number;
  message?: string;
}

const QUALITY_PRESETS: Record<QualityPreset, { label: string; description: string; crf: number; bitrate: string }> = {
  high: { label: 'High Quality', description: '1080p, largest file', crf: 18, bitrate: '8M' },
  medium: { label: 'Balanced', description: '1080p, smaller file', crf: 23, bitrate: '4M' },
  low: { label: 'Compact', description: '720p, smallest file', crf: 28, bitrate: '2M' },
};

export function ExportModal({
  isOpen,
  onClose,
  projectId,
  projectName,
  clipCount,
  aspectRatio,
  captionMode,
  captionStyle,
}: ExportModalProps) {
  const [exportAllFormats, setExportAllFormats] = useState(false);
  const [quality, setQuality] = useState<QualityPreset>('medium');
  const [status, setStatus] = useState<ExportStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [exportedFiles, setExportedFiles] = useState<Record<string, ExportedFile>>({});
  const [progress, setProgress] = useState<ExportProgress>({
    stage: 'preparing',
    progress: 0,
  });
  const [showAdvanced, setShowAdvanced] = useState(false);
  const progressIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Cleanup progress polling on unmount
  useEffect(() => {
    return () => {
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
      }
    };
  }, []);

  // Simulate progress updates (in production, this would poll the server)
  const startProgressSimulation = () => {
    setProgress({ stage: 'preparing', progress: 0, message: 'Preparing clips...' });

    let currentProgress = 0;
    progressIntervalRef.current = setInterval(() => {
      currentProgress += Math.random() * 5 + 2;

      if (currentProgress < 20) {
        setProgress({
          stage: 'preparing',
          progress: Math.min(20, currentProgress),
          message: 'Fetching video segments from storage...',
        });
      } else if (currentProgress < 70) {
        const clipNum = Math.floor((currentProgress - 20) / (50 / clipCount)) + 1;
        setProgress({
          stage: 'processing',
          progress: Math.min(70, currentProgress),
          currentClip: Math.min(clipNum, clipCount),
          totalClips: clipCount,
          message: `Processing clip ${Math.min(clipNum, clipCount)} of ${clipCount}...`,
        });
      } else if (currentProgress < 90) {
        setProgress({
          stage: 'encoding',
          progress: Math.min(90, currentProgress),
          message: 'Encoding final video...',
        });
      } else {
        setProgress({
          stage: 'finalizing',
          progress: Math.min(95, currentProgress),
          message: 'Finalizing export...',
        });
      }

      if (currentProgress >= 95) {
        if (progressIntervalRef.current) {
          clearInterval(progressIntervalRef.current);
        }
      }
    }, 500);
  };

  const handleExport = async () => {
    setStatus('exporting');
    setErrorMessage(null);
    startProgressSimulation();

    try {
      const response = await fetch(`/api/projects/${projectId}/export`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          aspect_ratio: aspectRatio,
          caption_mode: captionMode,
          caption_style: captionStyle,
          export_all_formats: exportAllFormats,
          quality,
        }),
      });

      const data = await response.json();

      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
      }

      if (!response.ok) {
        // Include details if available
        const errorDetails = data.details ? `: ${data.details}` : '';
        throw new Error((data.error || 'Export failed') + errorDetails);
      }

      setProgress({ stage: 'finalizing', progress: 100, message: 'Complete!' });

      if (exportAllFormats) {
        setExportedFiles(data.exports);
      } else {
        setExportedFiles({ [aspectRatio]: data.output });
      }

      setStatus('success');
    } catch (error: unknown) {
      console.error('[Export Modal] Error:', error);
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
      }
      setErrorMessage(error instanceof Error ? error.message : 'Export failed');
      setStatus('error');
    }
  };

  const handleClose = () => {
    setStatus('idle');
    setErrorMessage(null);
    setExportedFiles({});
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Export Project</DialogTitle>
          <DialogDescription>
            Export &quot;{projectName}&quot; with {clipCount} {clipCount === 1 ? 'clip' : 'clips'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Export Settings Summary */}
          <div className="space-y-2 text-sm bg-zinc-100 dark:bg-zinc-800/50 rounded-lg p-3">
            <div className="flex justify-between items-center">
              <span className="text-muted-foreground flex items-center gap-2">
                <Film className="h-3.5 w-3.5" />
                Aspect Ratio
              </span>
              <span className="font-medium">{aspectRatio}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-muted-foreground">Captions</span>
              <span className="font-medium">
                {captionMode === 'none' ? 'None' : captionMode === 'preview' ? 'Preview Only' : `${captionStyle}`}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-muted-foreground">Clips</span>
              <span className="font-medium">{clipCount}</span>
            </div>
          </div>

          {/* Quality Presets */}
          <div className="space-y-2">
            <Label className="text-sm font-medium">Quality</Label>
            <div className="grid grid-cols-3 gap-2">
              {(Object.entries(QUALITY_PRESETS) as [QualityPreset, typeof QUALITY_PRESETS[QualityPreset]][]).map(
                ([key, preset]) => (
                  <button
                    key={key}
                    onClick={() => setQuality(key)}
                    disabled={status === 'exporting'}
                    className={`p-2 rounded-lg border text-left transition-colors ${
                      quality === key
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-zinc-200 dark:border-zinc-700 hover:border-zinc-300 dark:hover:border-zinc-600'
                    } ${status === 'exporting' ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                  >
                    <div className="text-sm font-medium">{preset.label}</div>
                    <div className="text-xs text-muted-foreground">{preset.description}</div>
                  </button>
                )
              )}
            </div>
          </div>

          {/* Options */}
          <div className="space-y-3">
            <div className="flex items-center space-x-2">
              <input
                type="checkbox"
                id="export-all"
                checked={exportAllFormats}
                onChange={(e) => setExportAllFormats(e.target.checked)}
                className="h-4 w-4 rounded border-gray-300"
                disabled={status === 'exporting'}
              />
              <Label htmlFor="export-all" className="cursor-pointer text-sm">
                Export all formats (16:9, 9:16, 1:1)
              </Label>
            </div>

            {/* Technical Details Toggle */}
            <button
              onClick={() => setShowAdvanced(!showAdvanced)}
              className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
              disabled={status === 'exporting'}
            >
              <Settings className="h-3 w-3" />
              {showAdvanced ? 'Hide' : 'Show'} technical details
            </button>

            {showAdvanced && (
              <div className="pl-4 border-l-2 border-zinc-200 dark:border-zinc-700 space-y-1 text-xs text-muted-foreground">
                <div className="font-medium text-zinc-400 mb-1">Encoding Settings:</div>
                <div>CRF: {QUALITY_PRESETS[quality].crf} (lower = better quality)</div>
                <div>Bitrate: {QUALITY_PRESETS[quality].bitrate}</div>
                <div>Codec: H.264 (libx264)</div>
                <div>Audio: AAC 128kbps</div>
              </div>
            )}
          </div>

          {/* Progress Bar */}
          {status === 'exporting' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">{progress.message}</span>
                <span className="font-medium">{Math.round(progress.progress)}%</span>
              </div>
              <div className="h-2 bg-zinc-200 dark:bg-zinc-700 rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary transition-all duration-300 ease-out"
                  style={{ width: `${progress.progress}%` }}
                />
              </div>
              {progress.currentClip && progress.totalClips && (
                <div className="text-xs text-muted-foreground text-center">
                  Clip {progress.currentClip} of {progress.totalClips}
                </div>
              )}
            </div>
          )}

          {status === 'success' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-sm text-green-600">
                <CheckCircle2 className="h-4 w-4" />
                Export complete! Click to download:
              </div>
              <div className="space-y-2">
                {Object.entries(exportedFiles).map(([ratio, file]) => (
                  <a
                    key={ratio}
                    href={file.downloadUrl}
                    download={file.filename}
                    className="flex items-center justify-between p-3 rounded-lg border hover:bg-accent transition-colors"
                  >
                    <div>
                      <span className="font-medium">{ratio}</span>
                      <span className="text-sm text-muted-foreground ml-2">{file.filename}</span>
                    </div>
                    <Download className="h-4 w-4 text-primary" />
                  </a>
                ))}
              </div>
            </div>
          )}

          {status === 'error' && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">
              <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
              <div>
                <div className="font-medium">Export failed</div>
                <div className="text-xs opacity-80">{errorMessage}</div>
              </div>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-2">
          {status === 'success' ? (
            <>
              <Button variant="outline" onClick={handleClose}>
                Keep Editing
              </Button>
              <Button variant="default" onClick={handleClose}>
                Done
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={handleClose} disabled={status === 'exporting'}>
                Cancel
              </Button>
              <Button onClick={handleExport} disabled={status === 'exporting'}>
                {status === 'exporting' ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Exporting...
                  </>
                ) : (
                  <>
                    <Download className="h-4 w-4 mr-2" />
                    Export
                  </>
                )}
              </Button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
