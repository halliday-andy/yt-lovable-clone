'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Plus, Play, Clock, Loader2, Film } from 'lucide-react';

interface MediaClip {
  id: string;
  atomId: string;
  action: string;
  transcriptExcerpt: string | null;
  duration: number;
  thumbnailUrl: string | null;
  videoTitle: string;
}

// Helper to extract YouTube thumbnail from URL
function getYouTubeThumbnail(youtubeUrl: string | null | undefined): string | null {
  if (!youtubeUrl) return null;
  // Match youtube.com/watch?v=ID or youtu.be/ID
  const match = youtubeUrl.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([^&?]+)/);
  return match ? `https://img.youtube.com/vi/${match[1]}/mqdefault.jpg` : null;
}

interface MediaLibraryProps {
  projectId: string;
  onAddToTimeline: (atomId: string) => void;
}

export function MediaLibrary({ projectId, onAddToTimeline }: MediaLibraryProps) {
  const router = useRouter();
  const [clips, setClips] = useState<MediaClip[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [addingClipId, setAddingClipId] = useState<string | null>(null);

  // Fetch saved clips for this project's staging area
  useEffect(() => {
    async function fetchSavedClips() {
      try {
        // Fetch user's saved clips that aren't already in the timeline
        const response = await fetch('/api/clips');
        if (response.ok) {
          const data = await response.json();
          const mediaClips: MediaClip[] = (data.clips || []).map((clip: any) => ({
            id: clip.id,
            atomId: clip.atom_id,
            action: clip.atom?.action || 'Untitled',
            transcriptExcerpt: clip.atom?.transcript_excerpt,
            duration: clip.atom
              ? clip.atom.end_time_seconds - clip.atom.start_time_seconds
              : 0,
            thumbnailUrl: getYouTubeThumbnail(clip.atom?.video?.youtube_url),
            videoTitle: clip.atom?.video?.title || 'Unknown Video',
          }));
          setClips(mediaClips);
        }
      } catch (error) {
        console.error('Failed to fetch saved clips:', error);
      } finally {
        setIsLoading(false);
      }
    }

    fetchSavedClips();
  }, [projectId]);

  const handleAddClip = async (clip: MediaClip) => {
    setAddingClipId(clip.id);
    try {
      await onAddToTimeline(clip.atomId);
    } finally {
      setAddingClipId(null);
    }
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex-shrink-0 p-3 border-b border-zinc-800 flex items-center justify-between">
        <h2 className="text-sm font-medium text-zinc-300">Media Library</h2>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => router.push('/search')}
          className="text-xs text-blue-400 hover:text-blue-300 h-7"
        >
          <Plus className="h-3 w-3 mr-1" />
          Add
        </Button>
      </div>

      {/* Clips List */}
      <div className="flex-1 overflow-y-auto p-2 space-y-2">
        {isLoading ? (
          <div className="flex items-center justify-center h-32">
            <Loader2 className="h-5 w-5 animate-spin text-zinc-500" />
          </div>
        ) : clips.length === 0 ? (
          <div className="text-center py-8 px-4">
            <Film className="h-8 w-8 mx-auto mb-2 text-zinc-600" />
            <p className="text-sm text-zinc-500 mb-3">No saved clips yet</p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.push('/search')}
              className="text-xs border-zinc-700 text-zinc-300"
            >
              Search for clips
            </Button>
          </div>
        ) : (
          clips.map((clip) => (
            <div
              key={clip.id}
              className="bg-zinc-800/50 rounded-lg overflow-hidden hover:bg-zinc-800/70 transition-colors"
            >
              {/* Thumbnail */}
              <div className="relative aspect-video bg-zinc-900">
                {clip.thumbnailUrl ? (
                  <img
                    src={clip.thumbnailUrl}
                    alt={clip.action}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <Play className="h-6 w-6 text-zinc-600" />
                  </div>
                )}
                {/* Duration badge */}
                <div className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/70 text-[10px] text-white font-medium">
                  {formatDuration(clip.duration)}
                </div>
              </div>

              {/* Info */}
              <div className="p-2">
                <p className="text-sm font-medium text-white truncate" title={clip.action}>
                  {clip.action}
                </p>
                {clip.transcriptExcerpt && (
                  <p className="text-xs text-zinc-400 truncate mt-0.5" title={clip.transcriptExcerpt}>
                    &ldquo;{clip.transcriptExcerpt}&rdquo;
                  </p>
                )}
                <div className="flex items-center justify-between mt-2">
                  <span className="text-xs text-zinc-500 truncate flex-1" title={clip.videoTitle}>
                    {clip.videoTitle}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleAddClip(clip)}
                    disabled={addingClipId === clip.id}
                    className="h-6 px-2 text-xs text-blue-400 hover:text-blue-300 hover:bg-blue-500/10"
                  >
                    {addingClipId === clip.id ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <>
                        <Plus className="h-3 w-3 mr-1" />
                        Add
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
