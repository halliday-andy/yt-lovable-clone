'use client';

import { useState, useRef, useEffect } from 'react';
import { TrimSlider } from './TrimSlider';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Download, X, Trash2, GripVertical } from 'lucide-react';
import type { SavedClipWithDetails, AspectRatio } from '@/lib/types/clips';

interface ClipSettings {
  clipId: string;
  startTime: number;
  endTime: number;
  aspectRatio: AspectRatio;
  includeCaptions: boolean;
}

interface GhostEditorProps {
  clips: SavedClipWithDetails[]; // Now accepts multiple clips
  onClose: () => void;
  onSave?: (clipId: string, startTime: number, endTime: number) => void;
  onExport?: (clips: ClipSettings[]) => void;
}

// For backwards compatibility with single clip mode
interface SingleGhostEditorProps {
  clip: SavedClipWithDetails;
  onClose: () => void;
  onSave: (clipId: string, startTime: number, endTime: number) => void;
}

const CLIP_BUFFER = {
  BEFORE_SECONDS: 5,
  AFTER_SECONDS: 10,
};

export function GhostEditor({ clips, onClose, onSave, onExport }: GhostEditorProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [clipSettings, setClipSettings] = useState<ClipSettings[]>(
    clips.map(clip => ({
      clipId: clip.id,
      startTime: clip.custom_start_seconds ?? clip.atom?.start_time_seconds ?? 0,
      endTime: clip.custom_end_seconds ?? clip.atom?.end_time_seconds ?? 0,
      aspectRatio: clip.aspect_ratio,
      includeCaptions: clip.include_captions,
    }))
  );
  const [faceTrackingEnabled, setFaceTrackingEnabled] = useState(true);
  const [cropOffsetX, setCropOffsetX] = useState(0); // -100 to +100
  const [cropOffsetY, setCropOffsetY] = useState(0); // -100 to +100
  const [isSaving, setIsSaving] = useState(false);

  const currentClip = clips[selectedIndex];
  const currentSettings = clipSettings[selectedIndex];

  const atomStart = currentClip.atom?.start_time_seconds ?? 0;
  const atomEnd = currentClip.atom?.end_time_seconds ?? 0;
  const minTime = Math.max(0, atomStart - CLIP_BUFFER.BEFORE_SECONDS);
  const maxTime = atomEnd + CLIP_BUFFER.AFTER_SECONDS;

  // Get video URL - prefer S3 streaming via proxy API
  const videoUrl = currentClip.atom?.video_id
    ? `/api/videos/${currentClip.atom.video_id}/proxy#t=${minTime}`
    : null;

  useEffect(() => {
    if (videoRef.current && videoUrl) {
      videoRef.current.currentTime = currentSettings.startTime;
    }
  }, [currentClip, currentSettings, selectedIndex, videoUrl]);

  const handleTrimChange = (start: number, end: number) => {
    const updated = [...clipSettings];
    updated[selectedIndex].startTime = start;
    updated[selectedIndex].endTime = end;
    setClipSettings(updated);
    if (videoRef.current) {
      videoRef.current.currentTime = start;
    }
  };

  const handleAspectRatioChange = (ratio: AspectRatio) => {
    const updated = [...clipSettings];
    updated[selectedIndex].aspectRatio = ratio;
    setClipSettings(updated);
  };

  const handleRemoveClip = (index: number) => {
    if (clips.length === 1) {
      alert('Cannot remove the last clip');
      return;
    }
    const updatedSettings = clipSettings.filter((_, i) => i !== index);
    setClipSettings(updatedSettings);
    if (selectedIndex >= index && selectedIndex > 0) {
      setSelectedIndex(selectedIndex - 1);
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      // Single clip mode - save to database
      if (clips.length === 1 && onSave) {
        const response = await fetch(`/api/clips/${currentClip.id}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            custom_start_seconds: currentSettings.startTime,
            custom_end_seconds: currentSettings.endTime,
            aspect_ratio: currentSettings.aspectRatio,
          }),
        });

        if (!response.ok) throw new Error('Failed to save changes');
        onSave(currentClip.id, currentSettings.startTime, currentSettings.endTime);
      }
      onClose();
    } catch (error) {
      console.error('Save error:', error);
      alert(error instanceof Error ? error.message : 'Failed to save changes');
    } finally {
      setIsSaving(false);
    }
  };

  const handleExport = async () => {
    if (onExport) {
      onExport(clipSettings);
    } else {
      // Default: export compilation
      setIsSaving(true);
      try {
        const response = await fetch('/api/clips/export-compilation', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ clips: clipSettings }),
        });

        if (!response.ok) throw new Error('Export failed');

        const result = await response.json();
        // Trigger download
        window.open(result.downloadUrl, '_blank');
        onClose();
      } catch (error) {
        console.error('Export error:', error);
        alert(error instanceof Error ? error.message : 'Export failed');
      } finally {
        setIsSaving(false);
      }
    }
  };

  const getAspectRatioClass = () => {
    switch (currentSettings.aspectRatio) {
      case '9:16':
        return 'aspect-[9/16]';
      case '1:1':
        return 'aspect-square';
      default:
        return 'aspect-video';
    }
  };

  const totalDuration = clipSettings.reduce(
    (sum, s) => sum + (s.endTime - s.startTime),
    0
  );

  return (
    <div className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4">
      <div className="bg-background rounded-lg w-full max-w-6xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b">
          <div>
            <h2 className="text-2xl font-bold">Ghost Editor</h2>
            {clips.length > 1 ? (
              <p className="text-sm text-muted-foreground">
                {clips.length} clips • {Math.floor(totalDuration / 60)}:{String(Math.floor(totalDuration % 60)).padStart(2, '0')} total
              </p>
            ) : currentClip.atom?.video ? (
              <p className="text-sm text-muted-foreground">{currentClip.atom.video.title}</p>
            ) : null}
          </div>
          <Button variant="ghost" size="sm" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="p-6 space-y-6">
          {/* Timeline - only show for multiple clips */}
          {clips.length > 1 && (
            <div className="space-y-2">
              <h3 className="font-semibold">Timeline</h3>
              <div className="flex gap-2 overflow-x-auto pb-2">
                {clips.map((clip, index) => {
                  const settings = clipSettings[index];
                  if (!settings) return null;
                  const duration = settings.endTime - settings.startTime;
                  return (
                    <div
                      key={clip.id}
                      className={`flex-shrink-0 p-3 rounded-lg border-2 cursor-pointer transition-colors ${
                        selectedIndex === index
                          ? 'border-primary bg-primary/10'
                          : 'border-border hover:border-primary/50'
                      }`}
                      onClick={() => setSelectedIndex(index)}
                    >
                      <div className="flex items-center gap-2 mb-2">
                        <GripVertical className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm font-medium">Clip {index + 1}</span>
                        {clips.length > 1 && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-5 w-5 p-0 ml-auto"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRemoveClip(index);
                            }}
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {Math.floor(duration)}s • {settings.aspectRatio}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Video Preview */}
          <div className="flex justify-center bg-black rounded-lg overflow-hidden">
            {videoUrl ? (
              <div className={`relative ${getAspectRatioClass()} w-full max-w-3xl`}>
                <video
                  ref={videoRef}
                  src={videoUrl}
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
            <h3 className="font-semibold">Trim Clip {clips.length > 1 && `${selectedIndex + 1}`}</h3>
            <TrimSlider
              minTime={minTime}
              maxTime={maxTime}
              startTime={currentSettings.startTime}
              endTime={currentSettings.endTime}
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
                  variant={currentSettings.aspectRatio === ratio ? 'default' : 'outline'}
                  className="cursor-pointer"
                  onClick={() => handleAspectRatioChange(ratio)}
                >
                  {ratio}
                </Badge>
              ))}
            </div>
          </div>

          {/* Face Tracking for 9:16 */}
          {currentSettings.aspectRatio === '9:16' && (
            <div className="space-y-4 border-t pt-4">
              <h3 className="font-semibold">9:16 Crop Settings</h3>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="faceTracking"
                  checked={faceTrackingEnabled}
                  onChange={(e) => setFaceTrackingEnabled(e.target.checked)}
                  className="h-4 w-4"
                />
                <label htmlFor="faceTracking" className="text-sm font-medium">
                  Smart Face Tracking
                </label>
              </div>

              {faceTrackingEnabled && (
                <div className="space-y-3 pl-6">
                  <div className="space-y-2">
                    <label className="text-sm text-muted-foreground">
                      Horizontal Position
                    </label>
                    <input
                      type="range"
                      min="-100"
                      max="100"
                      value={cropOffsetX}
                      onChange={(e) => setCropOffsetX(Number(e.target.value))}
                      className="w-full"
                    />
                    <p className="text-xs text-muted-foreground text-center">
                      {cropOffsetX > 0 ? `${cropOffsetX}% Right` : cropOffsetX < 0 ? `${Math.abs(cropOffsetX)}% Left` : 'Center'}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm text-muted-foreground">
                      Vertical Position
                    </label>
                    <input
                      type="range"
                      min="-100"
                      max="100"
                      value={cropOffsetY}
                      onChange={(e) => setCropOffsetY(Number(e.target.value))}
                      className="w-full"
                    />
                    <p className="text-xs text-muted-foreground text-center">
                      {cropOffsetY > 0 ? `${cropOffsetY}% Down` : cropOffsetY < 0 ? `${Math.abs(cropOffsetY)}% Up` : 'Center'}
                    </p>
                  </div>
                </div>
              )}

              <p className="text-xs text-muted-foreground">
                {faceTrackingEnabled
                  ? 'Crop will automatically follow detected faces with smooth tracking'
                  : 'Using center crop (face tracking disabled)'}
              </p>
            </div>
          )}

          {/* Clip Info */}
          {currentClip.atom && (
            <div className="space-y-2">
              <h3 className="font-semibold">Clip Details</h3>
              <div className="text-sm space-y-1">
                <p><strong>Action:</strong> {currentClip.atom.action}</p>
                {currentClip.atom.transcript_excerpt && (
                  <p className="text-muted-foreground italic">
                    &ldquo;{currentClip.atom.transcript_excerpt}&rdquo;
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
            {clips.length === 1 && onSave ? (
              <Button onClick={handleSave} disabled={isSaving}>
                <Download className="mr-2 h-4 w-4" />
                {isSaving ? 'Saving...' : 'Save Changes'}
              </Button>
            ) : (
              <Button onClick={handleExport} disabled={isSaving}>
                <Download className="mr-2 h-4 w-4" />
                {isSaving ? 'Exporting...' : `Export Compilation (${clips.length} clips)`}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// Backwards compatibility wrapper for single clip mode
export function SingleClipGhostEditor({ clip, onClose, onSave }: SingleGhostEditorProps) {
  return (
    <GhostEditor
      clips={[clip]}
      onClose={onClose}
      onSave={onSave}
    />
  );
}
