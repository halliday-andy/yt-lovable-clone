/**
 * Custom hook for managing search state and API calls
 */

import { useState, useCallback } from 'react';

export interface SearchFilters {
  entityIds?: string[];
  emotions?: string[];
  emotionalValence?: string[];
  shotTypes?: string[];
  cameraMovements?: string[];
  videoIds?: string[];
  safetySafeOnly?: boolean;
}

export interface AtomResult {
  id: string;
  video_id: string;
  action: string;
  thought_signature: string | null;
  emotion: string | null;
  emotional_valence: string | null;
  start_time_seconds: number;
  end_time_seconds: number;
  transcript_excerpt: string | null;
  shot_type: string | null;
  camera_movement: string | null;
  similarity: number;
  video?: {
    title: string;
    youtube_url: string | null;
    proxy_url: string | null;
  };
}

export interface SearchResults {
  results: AtomResult[];
  total: number;
  query: string;
}

export function useSearch() {
  const [results, setResults] = useState<SearchResults | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const search = useCallback(async (
    query: string,
    filters: SearchFilters = {},
    mode: 'vector' | 'hybrid' = 'hybrid'
  ) => {
    if (!query.trim()) {
      setResults(null);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      // Using simple keyword search until vector search function is installed
      const response = await fetch('/api/search-simple', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          query,
          filters,
          mode,
          options: {
            limit: 20,
            threshold: 0.5,
          },
        }),
      });

      if (!response.ok) {
        throw new Error('Search failed');
      }

      const data = await response.json();
      setResults(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Search failed');
      setResults(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const clearResults = useCallback(() => {
    setResults(null);
    setError(null);
  }, []);

  return {
    results,
    isLoading,
    error,
    search,
    clearResults,
  };
}
