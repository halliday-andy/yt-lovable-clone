'use client';

import { useState } from 'react';
import { Upload, X, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { CSVImport } from './csv-import';
import type { VideoMetadataRow } from '@/lib/utils/csv-parser';

const MAX_FILES = 50;

interface FileWithMetadata {
  file: File;
  metadata?: VideoMetadataRow;
  status: 'pending' | 'uploading' | 'completed' | 'error';
  progress: number;
  error?: string;
}

export function BulkUpload() {
  const [files, setFiles] = useState<FileWithMetadata[]>([]);
  const [csvMetadata, setCsvMetadata] = useState<VideoMetadataRow[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadStats, setUploadStats] = useState({
    total: 0,
    completed: 0,
    failed: 0,
  });

  const handleFilesSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files || []);

    if (selectedFiles.length > MAX_FILES) {
      alert(`Maximum ${MAX_FILES} files allowed`);
      return;
    }

    const fileItems: FileWithMetadata[] = selectedFiles.map((file) => ({
      file,
      status: 'pending',
      progress: 0,
    }));

    setFiles(fileItems);
    matchMetadataToFiles(fileItems, csvMetadata);
  };

  const handleCSVImport = (metadata: VideoMetadataRow[]) => {
    setCsvMetadata(metadata);
    matchMetadataToFiles(files, metadata);
  };

  const matchMetadataToFiles = (
    fileItems: FileWithMetadata[],
    metadata: VideoMetadataRow[]
  ) => {
    const updatedFiles = fileItems.map((fileItem) => {
      const matchingMetadata = metadata.find(
        (m) => m.filename === fileItem.file.name
      );
      return {
        ...fileItem,
        metadata: matchingMetadata,
      };
    });

    setFiles(updatedFiles);
  };

  const handleRemoveFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleUpload = async () => {
    // Validate all files have metadata
    const filesWithoutMetadata = files.filter((f) => !f.metadata);
    if (filesWithoutMetadata.length > 0) {
      alert(
        `${filesWithoutMetadata.length} file(s) missing metadata. Please import a CSV file with matching filenames.`
      );
      return;
    }

    setIsUploading(true);
    setUploadStats({ total: files.length, completed: 0, failed: 0 });

    for (let i = 0; i < files.length; i++) {
      const fileItem = files[i];

      try {
        // Update status to uploading
        setFiles((prev) =>
          prev.map((f, idx) =>
            idx === i ? { ...f, status: 'uploading' as const } : f
          )
        );

        // Create FormData
        const formData = new FormData();
        formData.append('file', fileItem.file);
        formData.append('metadata', JSON.stringify(fileItem.metadata));

        // Upload with progress tracking
        await uploadWithProgress(formData, (progress) => {
          setFiles((prev) =>
            prev.map((f, idx) => (idx === i ? { ...f, progress } : f))
          );
        });

        // Mark as completed
        setFiles((prev) =>
          prev.map((f, idx) =>
            idx === i
              ? { ...f, status: 'completed' as const, progress: 100 }
              : f
          )
        );

        setUploadStats((prev) => ({ ...prev, completed: prev.completed + 1 }));
      } catch (error) {
        // Mark as error
        setFiles((prev) =>
          prev.map((f, idx) =>
            idx === i
              ? {
                  ...f,
                  status: 'error' as const,
                  error:
                    error instanceof Error ? error.message : 'Upload failed',
                }
              : f
          )
        );

        setUploadStats((prev) => ({ ...prev, failed: prev.failed + 1 }));
      }
    }

    setIsUploading(false);
  };

  const uploadWithProgress = (
    formData: FormData,
    onProgress: (progress: number) => void
  ): Promise<void> => {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();

      xhr.upload.addEventListener('progress', (event) => {
        if (event.lengthComputable) {
          const percentComplete = (event.loaded / event.total) * 100;
          onProgress(percentComplete);
        }
      });

      xhr.addEventListener('load', () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve();
        } else {
          try {
            const response = JSON.parse(xhr.responseText);
            reject(new Error(response.error || 'Upload failed'));
          } catch {
            reject(new Error(`Upload failed with status ${xhr.status}`));
          }
        }
      });

      xhr.addEventListener('error', () => {
        reject(new Error('Network error during upload'));
      });

      xhr.open('POST', '/api/videos/upload');
      xhr.send(formData);
    });
  };

  const canUpload = files.length > 0 && files.every((f) => f.metadata) && !isUploading;

  return (
    <div className="space-y-6">
      {/* CSV Import Section */}
      <Card>
        <CardHeader>
          <CardTitle>Step 1: Import Metadata (CSV)</CardTitle>
        </CardHeader>
        <CardContent>
          <CSVImport onImport={handleCSVImport} />
        </CardContent>
      </Card>

      {/* File Selection Section */}
      <Card>
        <CardHeader>
          <CardTitle>Step 2: Select Video Files</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <input
                type="file"
                id="bulk-file-upload"
                className="sr-only"
                accept="video/mp4"
                multiple
                onChange={handleFilesSelect}
                disabled={isUploading}
              />
              <label htmlFor="bulk-file-upload">
                <Button
                  variant="outline"
                  disabled={isUploading}
                  asChild
                >
                  <span>
                    <Upload className="h-4 w-4 mr-2" />
                    Select Files (Max {MAX_FILES})
                  </span>
                </Button>
              </label>
              {files.length > 0 && (
                <p className="text-sm text-muted-foreground">
                  {files.length} file(s) selected •{' '}
                  {files.filter((f) => f.metadata).length} with metadata
                </p>
              )}
            </div>

            {files.length > 0 && (
              <div className="space-y-2">
                <div className="max-h-96 overflow-y-auto space-y-2">
                  {files.map((fileItem, index) => (
                    <div
                      key={index}
                      className="flex items-center gap-3 p-3 border rounded-lg"
                    >
                      <div className="flex-shrink-0">
                        {fileItem.status === 'pending' && fileItem.metadata && (
                          <CheckCircle2 className="h-5 w-5 text-green-500" />
                        )}
                        {fileItem.status === 'pending' && !fileItem.metadata && (
                          <AlertCircle className="h-5 w-5 text-yellow-500" />
                        )}
                        {fileItem.status === 'uploading' && (
                          <Loader2 className="h-5 w-5 text-primary animate-spin" />
                        )}
                        {fileItem.status === 'completed' && (
                          <CheckCircle2 className="h-5 w-5 text-green-500" />
                        )}
                        {fileItem.status === 'error' && (
                          <AlertCircle className="h-5 w-5 text-destructive" />
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">
                          {fileItem.file.name}
                        </p>
                        {fileItem.metadata ? (
                          <p className="text-xs text-muted-foreground truncate">
                            {fileItem.metadata.title}
                          </p>
                        ) : (
                          <p className="text-xs text-yellow-600 dark:text-yellow-500">
                            No metadata found
                          </p>
                        )}
                        {fileItem.status === 'uploading' && (
                          <Progress
                            value={fileItem.progress}
                            className="h-1 mt-2"
                          />
                        )}
                        {fileItem.error && (
                          <p className="text-xs text-destructive mt-1">
                            {fileItem.error}
                          </p>
                        )}
                      </div>

                      {fileItem.status === 'pending' && (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleRemoveFile(index)}
                          disabled={isUploading}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Upload Summary */}
      {isUploading && (
        <Card>
          <CardHeader>
            <CardTitle>Upload Progress</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>Total: {uploadStats.total}</span>
                <span className="text-green-600">
                  Completed: {uploadStats.completed}
                </span>
                <span className="text-destructive">
                  Failed: {uploadStats.failed}
                </span>
              </div>
              <Progress
                value={(uploadStats.completed / uploadStats.total) * 100}
              />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Upload Button */}
      <div className="flex justify-end">
        <Button
          size="lg"
          onClick={handleUpload}
          disabled={!canUpload}
        >
          {isUploading ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Uploading...
            </>
          ) : (
            <>
              <Upload className="h-4 w-4 mr-2" />
              Upload {files.length} Video{files.length !== 1 ? 's' : ''}
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
