'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Download, Loader2, CheckCircle2 } from 'lucide-react';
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

interface ExportedFile {
  path: string;
  downloadUrl: string;
  filename: string;
}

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
  const [status, setStatus] = useState<ExportStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [exportedFiles, setExportedFiles] = useState<Record<string, ExportedFile>>({});

  const handleExport = async () => {
    setStatus('exporting');
    setErrorMessage(null);

    try {
      const response = await fetch(`/api/projects/${projectId}/export`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          aspect_ratio: aspectRatio,
          caption_mode: captionMode,
          caption_style: captionStyle,
          export_all_formats: exportAllFormats,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Export failed');
      }

      if (exportAllFormats) {
        setExportedFiles(data.exports);
      } else {
        setExportedFiles({ [aspectRatio]: data.output });
      }

      setStatus('success');
    } catch (error: any) {
      console.error('[Export Modal] Error:', error);
      setErrorMessage(error.message || 'Export failed');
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
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Aspect Ratio:</span>
              <span className="font-medium">{aspectRatio}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Captions:</span>
              <span className="font-medium">
                {captionMode === 'none' ? 'None' : captionMode === 'preview' ? 'Preview Only (not in export)' : `Burned In (${captionStyle})`}
              </span>
            </div>
          </div>

          {/* Export All Formats Option */}
          <div className="flex items-center space-x-2">
            <input
              type="checkbox"
              id="export-all"
              checked={exportAllFormats}
              onChange={(e) => setExportAllFormats(e.target.checked)}
              className="h-4 w-4 rounded border-gray-300"
              disabled={status === 'exporting'}
            />
            <Label htmlFor="export-all" className="cursor-pointer">
              Export all formats (16:9, 9:16, 1:1)
            </Label>
          </div>

          {/* Status Messages */}
          {status === 'exporting' && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              {exportAllFormats ? 'Exporting 3 formats...' : 'Exporting video...'}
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
            <div className="text-sm text-destructive">
              Error: {errorMessage}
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
