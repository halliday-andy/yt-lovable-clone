/**
 * Custom hook for managing saved clips
 */

import { useState, useEffect, useCallback } from 'react';
import type { SavedClipWithDetails, ClipFolder } from '@/lib/types/clips';

export function useClips() {
  const [clips, setClips] = useState<SavedClipWithDetails[]>([]);
  const [folders, setFolders] = useState<ClipFolder[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchClips = useCallback(async (folderId?: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const url = folderId
        ? `/api/clips?folder_id=${folderId}`
        : '/api/clips';

      const response = await fetch(url);
      if (!response.ok) throw new Error('Failed to fetch clips');

      const data = await response.json();
      setClips(data.clips || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch clips');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const fetchFolders = useCallback(async () => {
    try {
      const response = await fetch('/api/clips/folders');
      if (!response.ok) throw new Error('Failed to fetch folders');

      const data = await response.json();
      setFolders(data.folders || []);
    } catch (err) {
      console.error('Failed to fetch folders:', err);
    }
  }, []);

  const deleteClip = useCallback(async (clipId: string) => {
    try {
      const response = await fetch(`/api/clips/${clipId}`, {
        method: 'DELETE',
      });

      if (!response.ok) throw new Error('Failed to delete clip');

      setClips(prev => prev.filter(c => c.id !== clipId));
    } catch (err) {
      throw new Error(err instanceof Error ? err.message : 'Failed to delete clip');
    }
  }, []);

  const moveToFolder = useCallback(async (clipId: string, folderId: string | null) => {
    try {
      const response = await fetch(`/api/clips/${clipId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ folder_id: folderId }),
      });

      if (!response.ok) throw new Error('Failed to move clip');

      const data = await response.json();
      setClips(prev => prev.map(c => c.id === clipId ? { ...c, folder_id: folderId } : c));
    } catch (err) {
      throw new Error(err instanceof Error ? err.message : 'Failed to move clip');
    }
  }, []);

  useEffect(() => {
    fetchClips();
    fetchFolders();
  }, [fetchClips, fetchFolders]);

  return {
    clips,
    folders,
    isLoading,
    error,
    fetchClips,
    fetchFolders,
    deleteClip,
    moveToFolder,
  };
}
