'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { SearchBar } from '@/components/search/SearchBar';
import { FilterPanel } from '@/components/search/FilterPanel';
import { SearchResults } from '@/components/search/SearchResults';
import { PreviewModal } from '@/components/search/PreviewModal';
import { useSearch, type SearchFilters, type AtomResult } from '@/hooks/use-search';
import { Button } from '@/components/ui/button';
import { SlidersHorizontal, FolderOpen } from 'lucide-react';
import { useToast } from '@/components/ui/toast';

export default function SearchPage() {
  const router = useRouter();
  const { results, isLoading, error, search } = useSearch();
  const { showToast } = useToast();
  const [filters, setFilters] = useState<SearchFilters>({});
  const [showFilters, setShowFilters] = useState(false);
  const [lastQuery, setLastQuery] = useState('');
  const [previewAtom, setPreviewAtom] = useState<AtomResult | null>(null);
  const [selectedAtomIds, setSelectedAtomIds] = useState<Set<string>>(new Set());
  const [isCreatingProject, setIsCreatingProject] = useState(false);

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

  const handleAtomSelect = (atomId: string, selected: boolean) => {
    setSelectedAtomIds(prev => {
      const next = new Set(prev);
      if (selected) {
        next.add(atomId);
      } else {
        next.delete(atomId);
      }
      return next;
    });
  };

  const handleOpenEditor = async () => {
    if (selectedAtomIds.size === 0) return;

    setIsCreatingProject(true);
    try {
      // Create new project with selected clips
      const response = await fetch('/api/projects', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: `${lastQuery || 'New Project'} - ${new Date().toLocaleDateString()}`,
          description: `Created from search: "${lastQuery}"`,
          atom_ids: Array.from(selectedAtomIds),
        }),
      });

      if (!response.ok) throw new Error('Failed to create project');

      const data = await response.json();

      // Navigate to project editor
      router.push(`/projects/${data.project.id}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create project', 'error');
    } finally {
      setIsCreatingProject(false);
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

      {/* Results with integrated loading state */}
      {results && (
        <div className="max-w-7xl mx-auto">
          <SearchResults
            results={results}
            isLoading={isLoading}
            selectedAtomIds={selectedAtomIds}
            onAtomSelect={handleAtomSelect}
            onAtomClick={(atomId) => {
              const atom = results.results.find(a => a.id === atomId);
              if (atom) {
                setPreviewAtom(atom);
              }
            }}
          />
        </div>
      )}

      {/* Floating Action Button - Open Editor */}
      {selectedAtomIds.size > 0 && (
        <div className="fixed bottom-8 right-8 z-40">
          <Button
            size="lg"
            className="shadow-lg h-14 px-6"
            onClick={handleOpenEditor}
            disabled={isCreatingProject}
          >
            <FolderOpen className="mr-2 h-5 w-5" />
            {isCreatingProject
              ? 'Creating Project...'
              : `Open Editor (${selectedAtomIds.size})`}
          </Button>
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
