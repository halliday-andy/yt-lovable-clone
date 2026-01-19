'use client';

import { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import type { VideoMetadata } from '@/app/(dashboard)/upload/page';

export interface UseUploadReturn {
  upload: (file: File, metadata: VideoMetadata) => Promise<void>;
  progress: number;
  isUploading: boolean;
  error: string | null;
}

export function useUpload(): UseUploadReturn {
  const router = useRouter();
  const [progress, setProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const upload = useCallback(
    async (file: File, metadata: VideoMetadata) => {
      setIsUploading(true);
      setError(null);
      setProgress(0);

      try {
        // Create FormData with file and metadata
        const formData = new FormData();
        formData.append('file', file);
        formData.append('metadata', JSON.stringify(metadata));

        // Upload with progress tracking
        const xhr = new XMLHttpRequest();

        // Track upload progress
        xhr.upload.addEventListener('progress', (event) => {
          if (event.lengthComputable) {
            const percentComplete = (event.loaded / event.total) * 100;
            setProgress(percentComplete);
          }
        });

        // Handle completion
        await new Promise<void>((resolve, reject) => {
          xhr.addEventListener('load', () => {
            if (xhr.status >= 200 && xhr.status < 300) {
              try {
                const response = JSON.parse(xhr.responseText);
                resolve();
                // Redirect to video detail page after successful upload
                if (response.videoId) {
                  router.push(`/videos/${response.videoId}`);
                } else {
                  router.push('/dashboard');
                }
              } catch (e) {
                reject(new Error('Invalid response from server'));
              }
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

          xhr.addEventListener('abort', () => {
            reject(new Error('Upload cancelled'));
          });

          xhr.open('POST', '/api/videos/upload');
          xhr.send(formData);
        });

        setProgress(100);
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Upload failed';
        setError(errorMessage);
        setProgress(0);
      } finally {
        setIsUploading(false);
      }
    },
    [router]
  );

  return {
    upload,
    progress,
    isUploading,
    error,
  };
}
