'use client';

import { useState } from 'react';
import { ClipCard } from '@/components/clips/ClipCard';
import { GhostEditor } from '@/components/editor/GhostEditor';
import { useClips } from '@/hooks/use-clips';
import { useToast } from '@/components/ui/toast';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ClipCardSkeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { Plus, Folder, AlertCircle, Film, Search } from 'lucide-react';
import type { SavedClipWithDetails } from '@/lib/types/clips';
import Link from 'next/link';

export default function SavedClipsPage() {
  const { clips, folders, isLoading, error, deleteClip, fetchClips } = useClips();
  const { showToast } = useToast();
  const [selectedFolder, setSelectedFolder] = useState<string | null>(null);
  const [editingClip, setEditingClip] = useState<SavedClipWithDetails | null>(null);

  const handleDelete = async (clipId: string) => {
    if (!confirm('Are you sure you want to delete this clip?')) return;

    try {
      await deleteClip(clipId);
      showToast('Clip deleted successfully', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete clip', 'error');
    }
  };

  const filteredClips = selectedFolder
    ? clips.filter(c => c.folder_id === selectedFolder)
    : clips;

  return (
    <div className="container mx-auto px-4 py-8 space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-bold">Saved Clips</h1>
          <p className="text-muted-foreground mt-2">
            {clips.length} {clips.length === 1 ? 'clip' : 'clips'} saved
          </p>
        </div>
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          New Folder
        </Button>
      </div>

      {/* Folder Filter */}
      {folders.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <Badge
            variant={selectedFolder === null ? 'default' : 'outline'}
            className="cursor-pointer"
            onClick={() => setSelectedFolder(null)}
          >
            <Folder className="h-3 w-3 mr-1" />
            All Clips ({clips.length})
          </Badge>
          {folders.map((folder) => (
            <Badge
              key={folder.id}
              variant={selectedFolder === folder.id ? 'default' : 'outline'}
              className="cursor-pointer"
              onClick={() => setSelectedFolder(folder.id)}
              style={{
                borderColor: folder.color || undefined,
                backgroundColor: selectedFolder === folder.id ? folder.color || undefined : undefined,
              }}
            >
              <Folder className="h-3 w-3 mr-1" />
              {folder.name}
            </Badge>
          ))}
        </div>
      )}

      {/* Error State */}
      {error && (
        <div className="p-4 bg-destructive/10 border border-destructive rounded-lg flex items-center gap-2">
          <AlertCircle className="h-5 w-5 text-destructive" />
          <p className="text-destructive">{error}</p>
        </div>
      )}

      {/* Loading State */}
      {isLoading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <ClipCardSkeleton key={i} />
          ))}
        </div>
      )}

      {/* Clips Grid */}
      {!isLoading && filteredClips.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredClips.map((clip) => (
            <ClipCard
              key={clip.id}
              clip={clip}
              onDelete={() => handleDelete(clip.id)}
              onEdit={() => setEditingClip(clip)}
            />
          ))}
        </div>
      )}

      {/* Empty State */}
      {!isLoading && filteredClips.length === 0 && !error && (
        <>
          {selectedFolder ? (
            <EmptyState
              icon={Folder}
              title="No clips in this folder"
              description="Save clips to this folder to see them here, or select a different folder to view its contents."
            />
          ) : (
            <EmptyState
              icon={Film}
              title="No saved clips yet"
              description="Start searching for moments in your videos and save clips to see them here."
              action={
                <Link href="/search">
                  <Button>
                    <Search className="mr-2 h-4 w-4" />
                    Search Videos
                  </Button>
                </Link>
              }
            />
          )}
        </>
      )}

      {/* Ghost Editor */}
      {editingClip && (
        <GhostEditor
          clips={[editingClip]}
          onClose={() => setEditingClip(null)}
          onSave={() => {
            fetchClips();
            setEditingClip(null);
          }}
        />
      )}
    </div>
  );
}
