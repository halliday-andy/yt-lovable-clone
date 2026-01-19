'use client';

import { useState } from 'react';
import { FileText, Download, CheckCircle, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  parseVideoMetadataCSV,
  generateCSVTemplate,
  type VideoMetadataRow,
  type CSVParseResult,
} from '@/lib/utils/csv-parser';

interface CSVImportProps {
  onImport: (metadata: VideoMetadataRow[]) => void;
}

export function CSVImport({ onImport }: CSVImportProps) {
  const [parseResult, setParseResult] = useState<CSVParseResult | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessing(true);
    setParseResult(null);

    try {
      const result = await parseVideoMetadataCSV(file);
      setParseResult(result);

      if (result.success && result.data.length > 0) {
        onImport(result.data);
      }
    } catch (error) {
      setParseResult({
        success: false,
        data: [],
        errors: [
          `Failed to parse CSV: ${error instanceof Error ? error.message : 'Unknown error'}`,
        ],
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDownloadTemplate = () => {
    const template = generateCSVTemplate();
    const blob = new Blob([template], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'video-metadata-template.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex-1">
          <p className="text-sm text-muted-foreground">
            Upload a CSV file with video metadata. Each row should correspond to one video file.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={handleDownloadTemplate}
          className="ml-4"
        >
          <Download className="h-4 w-4 mr-2" />
          Download Template
        </Button>
      </div>

      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col items-center justify-center p-6 border-2 border-dashed rounded-lg">
            <FileText className="h-12 w-12 text-muted-foreground mb-4" />
            <input
              type="file"
              id="csv-upload"
              className="sr-only"
              accept=".csv"
              onChange={handleFileSelect}
              disabled={isProcessing}
            />
            <label
              htmlFor="csv-upload"
              className="cursor-pointer text-center"
            >
              <p className="text-lg font-medium mb-1">
                {isProcessing ? 'Processing CSV...' : 'Choose CSV file'}
              </p>
              <p className="text-sm text-muted-foreground">
                Required columns: filename, title, youtube_url, youtube_channel_id, publish_date
              </p>
            </label>
          </div>

          {parseResult && (
            <div className="mt-4">
              {parseResult.success ? (
                <div className="flex items-start gap-3 p-4 bg-green-500/10 border border-green-500/20 rounded-lg">
                  <CheckCircle className="h-5 w-5 text-green-500 mt-0.5" />
                  <div className="flex-1">
                    <p className="font-medium text-green-700 dark:text-green-400">
                      CSV parsed successfully
                    </p>
                    <p className="text-sm text-green-600 dark:text-green-500 mt-1">
                      Found {parseResult.data.length} valid{' '}
                      {parseResult.data.length === 1 ? 'entry' : 'entries'}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-3 p-4 bg-destructive/10 border border-destructive/20 rounded-lg">
                  <XCircle className="h-5 w-5 text-destructive mt-0.5" />
                  <div className="flex-1">
                    <p className="font-medium text-destructive">
                      CSV parsing failed
                    </p>
                    <ul className="text-sm text-destructive/80 mt-2 space-y-1">
                      {parseResult.errors.map((error, index) => (
                        <li key={index}>• {error}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="text-xs text-muted-foreground space-y-1">
        <p className="font-medium">CSV Format Requirements:</p>
        <ul className="list-disc list-inside space-y-0.5 ml-2">
          <li>First row must contain column headers</li>
          <li>
            Required columns: filename, title, youtube_url, youtube_channel_id,
            publish_date
          </li>
          <li>Optional column: description</li>
          <li>Date format: YYYY-MM-DD</li>
          <li>YouTube URL must be a valid youtube.com or youtu.be link</li>
          <li>Filenames must match exactly with selected video files</li>
        </ul>
      </div>
    </div>
  );
}
