'use client';

import { useState, useEffect } from 'react';
import { DropZone } from '@/components/upload/drop-zone';
import { MetadataForm } from '@/components/upload/metadata-form';
import { UploadProgress } from '@/components/upload/upload-progress';
import { BulkUpload } from '@/components/upload/bulk-upload';
import { TimeEstimate } from '@/components/processing/TimeEstimate';
import { useUpload } from '@/hooks/use-upload';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export type VideoMetadata = {
  youtube_url: string;
  youtube_channel_id: string;
  publish_date: string;
  title: string;
  description?: string;
};

export default function UploadPage() {
  const [file, setFile] = useState<File | null>(null);
  const [videoDuration, setVideoDuration] = useState<number | null>(null);
  const [metadata, setMetadata] = useState<VideoMetadata>({
    youtube_url: '',
    youtube_channel_id: '',
    publish_date: '',
    title: '',
    description: '',
  });

  const { upload, progress, isUploading, error } = useUpload();

  const handleFileSelect = (selectedFile: File | null) => {
    setFile(selectedFile);
    if (selectedFile) {
      // Extract video duration
      const videoElement = document.createElement('video');
      videoElement.preload = 'metadata';
      videoElement.onloadedmetadata = () => {
        setVideoDuration(videoElement.duration);
        URL.revokeObjectURL(videoElement.src);
      };
      videoElement.src = URL.createObjectURL(selectedFile);
    } else {
      setVideoDuration(null);
    }
  };

  const handleMetadataChange = (field: keyof VideoMetadata, value: string) => {
    setMetadata((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async () => {
    if (!file) return;

    await upload(file, metadata);
  };

  const canSubmit = file && metadata.youtube_url && metadata.youtube_channel_id &&
                    metadata.publish_date && metadata.title && !isUploading;

  return (
    <div className="container max-w-5xl py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">Upload Videos</h1>
        <p className="text-muted-foreground mt-2">
          Upload single or multiple videos with metadata to begin processing
        </p>
      </div>

      <Tabs defaultValue="single" className="space-y-6">
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="single">Single Upload</TabsTrigger>
          <TabsTrigger value="bulk">Bulk Upload</TabsTrigger>
        </TabsList>

        <TabsContent value="single" className="space-y-6">
          {/* File Upload Section */}
          <Card>
            <CardHeader>
              <CardTitle>Video File</CardTitle>
              <CardDescription>
                Select or drag and drop an MP4 file (max 10GB)
              </CardDescription>
            </CardHeader>
            <CardContent>
              <DropZone
                onFileSelect={handleFileSelect}
                selectedFile={file}
                disabled={isUploading}
              />
            </CardContent>
          </Card>

          {/* Processing Time Estimate */}
          {file && videoDuration && (
            <TimeEstimate videoDurationSeconds={videoDuration} />
          )}

          {/* Metadata Form */}
          {file && (
            <Card>
              <CardHeader>
                <CardTitle>Video Metadata</CardTitle>
                <CardDescription>
                  Provide information about this video
                </CardDescription>
              </CardHeader>
              <CardContent>
                <MetadataForm
                  metadata={metadata}
                  onChange={handleMetadataChange}
                  onSubmit={handleSubmit}
                  canSubmit={!!canSubmit}
                  disabled={isUploading}
                />
              </CardContent>
            </Card>
          )}

          {/* Upload Progress */}
          {isUploading && (
            <Card>
              <CardHeader>
                <CardTitle>Upload Progress</CardTitle>
              </CardHeader>
              <CardContent>
                <UploadProgress progress={progress} fileName={file?.name} />
              </CardContent>
            </Card>
          )}

          {/* Error Display */}
          {error && (
            <Card className="border-destructive">
              <CardHeader>
                <CardTitle className="text-destructive">Upload Error</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-destructive">{error}</p>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="bulk">
          <BulkUpload />
        </TabsContent>
      </Tabs>
    </div>
  );
}
