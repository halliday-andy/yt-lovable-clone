/**
 * Custom hook for managing a single project
 */

import { useState, useEffect, useCallback } from 'react';
import type { ProjectWithClips, ProjectClipWithDetails, UpdateProjectClipRequest } from '@/lib/types/projects';

export function useProject(projectId: string | null) {
  const [project, setProject] = useState<ProjectWithClips | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchProject = useCallback(async () => {
    if (!projectId) {
      setProject(null);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/projects/${projectId}`);
      if (!response.ok) throw new Error('Failed to fetch project');

      const data = await response.json();
      setProject(data.project);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch project');
    } finally {
      setIsLoading(false);
    }
  }, [projectId]);

  const updateProject = useCallback(async (name: string, description?: string) => {
    if (!projectId) return;

    try {
      const response = await fetch(`/api/projects/${projectId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name, description }),
      });

      if (!response.ok) throw new Error('Failed to update project');

      const data = await response.json();
      setProject(prev => prev ? { ...prev, ...data.project } : null);
    } catch (err) {
      throw new Error(err instanceof Error ? err.message : 'Failed to update project');
    }
  }, [projectId]);

  const addClip = useCallback(async (atomId: string, sortOrder?: number) => {
    if (!projectId) return;

    try {
      const response = await fetch(`/api/projects/${projectId}/clips`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ atom_id: atomId, sort_order: sortOrder }),
      });

      if (!response.ok) throw new Error('Failed to add clip');

      await fetchProject(); // Refresh to get full clip details
    } catch (err) {
      throw new Error(err instanceof Error ? err.message : 'Failed to add clip');
    }
  }, [projectId, fetchProject]);

  const updateClip = useCallback(async (clipId: string, updates: UpdateProjectClipRequest) => {
    if (!projectId) return;

    try {
      const response = await fetch(`/api/projects/${projectId}/clips/${clipId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updates),
      });

      if (!response.ok) throw new Error('Failed to update clip');

      const data = await response.json();

      // Update local state
      setProject(prev => {
        if (!prev) return null;
        return {
          ...prev,
          clips: prev.clips.map(c => c.id === clipId ? { ...c, ...data.clip } : c),
        };
      });
    } catch (err) {
      throw new Error(err instanceof Error ? err.message : 'Failed to update clip');
    }
  }, [projectId]);

  const removeClip = useCallback(async (clipId: string) => {
    if (!projectId) return;

    try {
      const response = await fetch(`/api/projects/${projectId}/clips/${clipId}`, {
        method: 'DELETE',
      });

      if (!response.ok) throw new Error('Failed to remove clip');

      // Update local state
      setProject(prev => {
        if (!prev) return null;
        return {
          ...prev,
          clips: prev.clips.filter(c => c.id !== clipId),
        };
      });
    } catch (err) {
      throw new Error(err instanceof Error ? err.message : 'Failed to remove clip');
    }
  }, [projectId]);

  const reorderClips = useCallback(async (clipIds: string[]) => {
    if (!projectId || !project) return;

    try {
      // Update all clips with new sort orders
      await Promise.all(
        clipIds.map((clipId, index) =>
          fetch(`/api/projects/${projectId}/clips/${clipId}`, {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ sort_order: index }),
          })
        )
      );

      // Update local state
      setProject(prev => {
        if (!prev) return null;
        const reordered = clipIds.map((id, index) => {
          const clip = prev.clips.find(c => c.id === id);
          return clip ? { ...clip, sort_order: index } : null;
        }).filter((c): c is ProjectClipWithDetails => c !== null);

        return {
          ...prev,
          clips: reordered,
        };
      });
    } catch (err) {
      throw new Error(err instanceof Error ? err.message : 'Failed to reorder clips');
    }
  }, [projectId, project]);

  useEffect(() => {
    fetchProject();
  }, [fetchProject]);

  return {
    project,
    isLoading,
    error,
    fetchProject,
    updateProject,
    addClip,
    updateClip,
    removeClip,
    reorderClips,
  };
}
