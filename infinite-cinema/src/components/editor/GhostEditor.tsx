'use client';

import { useState, useRef, useEffect } from 'react';
import { TrimSlider } from './TrimSlider';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Download, X } from 'lucide-react';
import type { SavedClipWithDetails, AspectRatio } from '@/lib/types/clips';

interface GhostEditorProps {
  clip: SavedClipWithDetails;
  onClose: () => void;
  onSave: (clipId: string, startTime: number, endTime: number) => void;
}

const CLIP_BUFFER = {
  BEFORE_SECONDS: 10,
  AFTER_SECONDS: 10,
};

export function GhostEditor({ clip, onClose, onSave }: GhostEditorProps) {
  const videoRef = useRef<HTMLVideoElement>(null);

  const atomStart = clip.atom?.start_time_seconds ?? 0;
  const atomEnd = clip.atom?.end_time_seconds ?? 0;

  const minTime = Math.max(0, atomStart - CLIP_BUFFER.BEFORE_SECONDS);
  const maxTime = atomEnd + CLIP_BUFFER.AFTER_SECONDS;

  const [trimStart, setTrimStart] = useState(clip.custom_start_seconds ?? atomStart);
  const [trimEnd, setTrimEnd] = useState(clip.custom_end_seconds ?? atomEnd);
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>(clip.aspect_ratio);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (videoRef.current && clip.video?.proxy_url) {
      videoRef.current.currentTime = trimStart;
    }
  }, [clip, trimStart]);

  const handleTrimChange = (start: number, end: number) => {
    setTrimStart(start);
    setTrimEnd(end);
    if (videoRef.current) {
      videoRef.current.currentTime = start;
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const response = await fetch(`/api/clips/${clip.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          custom_start_seconds: trimStart,
          custom_end_seconds: trimEnd,
          aspect_ratio: aspectRatio,
        }),
      });

      if (!response.ok) throw new Error('Failed to save changes');

      onSave(clip.id, trimStart, trimEnd);
      onClose();
    } catch (error) {
      console.error('Save error:', error);
      alert(error instanceof Error ? error.message : 'Failed to save changes');
    } finally {
      setIsSaving(false);
    }
  };

  const getAspectRatioClass = () => {
    switch (aspectRatio) {
      case '9:16':
        return 'aspect-[9/16]';
      case '1:1':
        return 'aspect-square';
      default:
        return 'aspect-video';
    }
  };

  return (
    <div className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4">
      <div className="bg-background rounded-lg w-full max-w-6xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b">
          <div>
            <h2 className="text-2xl font-bold">Ghost Editor</h2>
            {clip.video && (
              <p className="text-sm text-muted-foreground">{clip.video.title}</p>
            )}
          </div>
          <Button variant="ghost" size="sm" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="p-6 space-y-6">
          {/* Video Preview */}
          <div className="flex justify-center bg-black rounded-lg overflow-hidden">
            {clip.video?.proxy_url ? (
              <div className={`relative ${getAspectRatioClass()} w-full max-w-3xl`}>
                <video
                  ref={videoRef}
                  src={`${clip.video.proxy_url}#t=${minTime}`}
                  controls
                  className="w-full h-full"
                  preload="metadata"
                >
                  Your browser does not support video playback.
                </video>
              </div>
            ) : (
              <div className="aspect-video w-full max-w-3xl flex items-center justify-center bg-muted">
                <p className="text-muted-foreground">Video preview not available</p>
              </div>
            )}
          </div>

          {/* Trim Slider */}
          <div className="space-y-4">
            <h3 className="font-semibold">Trim Clip</h3>
            <TrimSlider
              minTime={minTime}
              maxTime={maxTime}
              startTime={trimStart}
              endTime={trimEnd}
              onTrimChange={handleTrimChange}
            />
          </div>

          {/* Aspect Ratio */}
          <div className="space-y-4">
            <h3 className="font-semibold">Aspect Ratio</h3>
            <div className="flex gap-2">
              {(['16:9', '9:16', '1:1'] as AspectRatio[]).map((ratio) => (
                <Badge
                  key={ratio}
                  variant={aspectRatio === ratio ? 'default' : 'outline'}
                  className="cursor-pointer"
                  onClick={() => setAspectRatio(ratio)}
                >
                  {ratio}
                </Badge>
              ))}
            </div>
          </div>

          {/* Clip Info */}
          {clip.atom && (
            <div className="space-y-2">
              <h3 className="font-semibold">Clip Details</h3>
              <div className="text-sm space-y-1">
                <p><strong>Action:</strong> {clip.atom.action}</p>
                {clip.atom.transcript_excerpt && (
                  <p className="text-muted-foreground italic">
                    &ldquo;{clip.atom.transcript_excerpt}&rdquo;
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-2 justify-end pt-4 border-t">
            <Button variant="outline" onClick={onClose} disabled={isSaving}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={isSaving}>
              <Download className="mr-2 h-4 w-4" />
              {isSaving ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
