'use client';

import { AtomCard } from './AtomCard';
import { AtomCardSkeleton } from '@/components/ui/skeleton';
import type { SearchResults as SearchResultsType } from '@/hooks/use-search';

interface SearchResultsProps {
  results: SearchResultsType;
  isLoading?: boolean;
  selectedAtomIds?: Set<string>;
  onAtomSelect?: (atomId: string, selected: boolean) => void;
  onAtomClick?: (atomId: string) => void;
}

export function SearchResults({ results, isLoading, selectedAtomIds, onAtomSelect, onAtomClick }: SearchResultsProps) {
  // Loading state with skeletons
  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-5 w-48 bg-muted animate-pulse rounded" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <AtomCardSkeleton key={i} />
          ))}
        </div>
      </div>
    );
  }

  if (results.results.length === 0) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">
          No results found for &ldquo;{results.query}&rdquo;. Try adjusting your search or filters.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          Found {results.total} {results.total === 1 ? 'result' : 'results'} for &ldquo;{results.query}&rdquo;
        </p>
      </div>

      {/* Masonry Grid Layout */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {results.results.map((atom) => (
          <AtomCard
            key={atom.id}
            atom={atom}
            onClick={() => onAtomClick?.(atom.id)}
            isSelected={selectedAtomIds?.has(atom.id)}
            onSelect={onAtomSelect}
          />
        ))}
      </div>
    </div>
  );
}
