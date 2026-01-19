'use client';

import { useState } from 'react';
import { SearchBar } from '@/components/search/SearchBar';
import { FilterPanel } from '@/components/search/FilterPanel';
import { SearchResults } from '@/components/search/SearchResults';
import { PreviewModal } from '@/components/search/PreviewModal';
import { useSearch, type SearchFilters, type AtomResult } from '@/hooks/use-search';
import { Button } from '@/components/ui/button';
import { SlidersHorizontal } from 'lucide-react';

export default function SearchPage() {
  const { results, isLoading, error, search } = useSearch();
  const [filters, setFilters] = useState<SearchFilters>({});
  const [showFilters, setShowFilters] = useState(false);
  const [lastQuery, setLastQuery] = useState('');
  const [previewAtom, setPreviewAtom] = useState<AtomResult | null>(null);

  const handleSearch = (query: string) => {
    setLastQuery(query);
    search(query, filters);
  };

  const handleFilterChange = (newFilters: SearchFilters) => {
    setFilters(newFilters);
    // Re-run search if we have a query
    if (lastQuery) {
      search(lastQuery, newFilters);
    }
  };

  return (
    <div className="container mx-auto px-4 py-8 space-y-8">
      {/* Header */}
      <div className="text-center space-y-2">
        <h1 className="text-4xl font-bold">Search Your Videos</h1>
        <p className="text-muted-foreground">
          Find moments using natural language. Try &ldquo;funny moment eating weird food&rdquo; or &ldquo;emotional goodbye&rdquo;
        </p>
      </div>

      {/* Search Bar */}
      <SearchBar onSearch={handleSearch} isLoading={isLoading} />

      {/* Filter Toggle Button */}
      <div className="flex justify-center">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setShowFilters(!showFilters)}
        >
          <SlidersHorizontal className="mr-2 h-4 w-4" />
          {showFilters ? 'Hide' : 'Show'} Filters
        </Button>
      </div>

      {/* Filters */}
      {showFilters && (
        <div className="max-w-4xl mx-auto">
          <FilterPanel filters={filters} onFilterChange={handleFilterChange} />
        </div>
      )}

      {/* Error State */}
      {error && (
        <div className="max-w-4xl mx-auto p-4 bg-destructive/10 border border-destructive rounded-lg">
          <p className="text-destructive">Error: {error}</p>
        </div>
      )}

      {/* Loading State */}
      {isLoading && (
        <div className="text-center py-12">
          <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-current border-r-transparent"></div>
          <p className="mt-4 text-muted-foreground">Searching...</p>
        </div>
      )}

      {/* Results */}
      {!isLoading && results && (
        <div className="max-w-7xl mx-auto">
          <SearchResults
            results={results}
            onAtomClick={(atomId) => {
              const atom = results.results.find(a => a.id === atomId);
              if (atom) {
                setPreviewAtom(atom);
              }
            }}
          />
        </div>
      )}

      {/* Empty State */}
      {!isLoading && !results && !error && (
        <div className="text-center py-12 text-muted-foreground">
          <p>Enter a search query to find moments in your videos</p>
        </div>
      )}

      {/* Preview Modal */}
      <PreviewModal
        atom={previewAtom}
        isOpen={previewAtom !== null}
        onClose={() => setPreviewAtom(null)}
      />
    </div>
  );
}
