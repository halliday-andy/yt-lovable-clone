'use client';

import { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Plus, Loader2, Film, Clock } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

interface StagingClip {
  id: string;
  atom_id: string;
  action: string;
  transcript_excerpt: string | null;
  start_time_seconds: number;
  end_time_seconds: number;
  video_title: string;
  thumbnail_url?: string;
}

interface StagingAreaProps {
  projectId: string;
  onAddToTimeline: (atomId: string) => Promise<void>;
  compact?: boolean;
}

/**
 * Media Library / Staging Area
 *
 * Shows clips that can be added to the timeline.
 * In compact mode, displays as a grid of thumbnails.
 */
export function StagingArea({ projectId, onAddToTimeline, compact = false }: StagingAreaProps) {
  const [addingClipId, setAddingClipId] = useState<string | null>(null);
  const [stagingClips, setStagingClips] = useState<StagingClip[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Fetch clips that are already in the project (for now, just show these)
  // In the future, this could also show a separate pool of available clips
  useEffect(() => {
    const fetchClips = async () => {
      setIsLoading(true);
      const supabase = createClient();

      // Get clips already in the project
      const { data: projectClips } = await supabase
        .from('project_clips')
        .select(`
          id,
          atom_id,
          atom:atoms(
            id,
            action,
            transcript_excerpt,
            start_time_seconds,
            end_time_seconds,
            video:videos(
              title,
              thumbnail_url
            )
          )
        `)
        .eq('project_id', projectId);

      if (projectClips) {
        const clips: StagingClip[] = projectClips
          .filter((pc: any) => pc.atom)
          .map((pc: any) => ({
            id: pc.id,
            atom_id: pc.atom_id,
            action: pc.atom.action,
            transcript_excerpt: pc.atom.transcript_excerpt,
            start_time_seconds: pc.atom.start_time_seconds,
            end_time_seconds: pc.atom.end_time_seconds,
            video_title: pc.atom.video?.title || 'Unknown',
            thumbnail_url: pc.atom.video?.thumbnail_url,
          }));
        setStagingClips(clips);
      }

      setIsLoading(false);
    };

    fetchClips();
  }, [projectId]);

  const handleAddToTimeline = async (atomId: string) => {
    setAddingClipId(atomId);
    try {
      await onAddToTimeline(atomId);
    } finally {
      setAddingClipId(null);
    }
  };

  const formatDuration = (start: number, end: number) => {
    const duration = end - start;
    const secs = Math.floor(duration);
    return `${secs}s`;
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="h-6 w-6 animate-spin text-zinc-500" />
      </div>
    );
  }

  if (stagingClips.length === 0) {
    return (
      <div className={`text-center ${compact ? 'p-4' : 'p-8'}`}>
        <Film className="h-8 w-8 mx-auto mb-2 text-zinc-600" />
        <p className="text-sm text-zinc-500">
          No clips in project yet.
        </p>
        <p className="text-xs text-zinc-600 mt-1">
          Search for clips to add.
        </p>
      </div>
    );
  }

  // Compact mode: grid of small thumbnails
  if (compact) {
    return (
      <div className="grid grid-cols-2 gap-2">
        {stagingClips.map((clip) => (
          <div
            key={clip.id}
            className="relative group rounded overflow-hidden bg-zinc-800 cursor-pointer hover:ring-2 hover:ring-primary"
            onClick={() => handleAddToTimeline(clip.atom_id)}
          >
            {/* Thumbnail */}
            {clip.thumbnail_url ? (
              <img
                src={clip.thumbnail_url}
                alt={clip.action}
                className="w-full aspect-video object-cover"
              />
            ) : (
              <div className="w-full aspect-video bg-zinc-700 flex items-center justify-center">
                <Film className="h-6 w-6 text-zinc-500" />
              </div>
            )}

            {/* Overlay */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />

            {/* Info */}
            <div className="absolute bottom-0 left-0 right-0 p-1.5">
              <p className="text-[10px] text-white truncate font-medium">
                {clip.action}
              </p>
              <p className="text-[9px] text-zinc-400 flex items-center gap-1">
                <Clock className="h-2.5 w-2.5" />
                {formatDuration(clip.start_time_seconds, clip.end_time_seconds)}
              </p>
            </div>

            {/* Loading overlay */}
            {addingClipId === clip.atom_id && (
              <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                <Loader2 className="h-4 w-4 animate-spin text-white" />
              </div>
            )}
          </div>
        ))}
      </div>
    );
  }

  // Full mode: larger cards with more info
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
      {stagingClips.map((clip) => (
        <Card key={clip.id} className="overflow-hidden bg-zinc-800 border-zinc-700">
          {/* Thumbnail */}
          {clip.thumbnail_url ? (
            <img
              src={clip.thumbnail_url}
              alt={clip.action}
              className="w-full aspect-video object-cover"
            />
          ) : (
            <div className="w-full aspect-video bg-zinc-700 flex items-center justify-center">
              <Film className="h-8 w-8 text-zinc-500" />
            </div>
          )}

          <div className="p-3 space-y-2">
            <div className="font-medium text-sm text-white truncate">{clip.action}</div>
            {clip.transcript_excerpt && (
              <div className="text-xs text-zinc-400 line-clamp-2">
                {clip.transcript_excerpt}
              </div>
            )}
            <div className="flex items-center justify-between text-xs text-zinc-500">
              <span>{clip.video_title}</span>
              <span className="flex items-center gap-1">
                <Clock className="h-3 w-3" />
                {formatDuration(clip.start_time_seconds, clip.end_time_seconds)}
              </span>
            </div>
            <Button
              size="sm"
              className="w-full"
              onClick={() => handleAddToTimeline(clip.atom_id)}
              disabled={addingClipId === clip.atom_id}
            >
              {addingClipId === clip.atom_id ? (
                <>
                  <Loader2 className="h-3 w-3 mr-2 animate-spin" />
                  Adding...
                </>
              ) : (
                <>
                  <Plus className="h-3 w-3 mr-2" />
                  Add to Timeline
                </>
              )}
            </Button>
          </div>
        </Card>
      ))}
    </div>
  );
}
