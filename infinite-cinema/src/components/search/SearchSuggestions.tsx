'use client';

import { useEffect, useState, useCallback } from 'react';
import { User, Smile, Zap } from 'lucide-react';
import { Card } from '@/components/ui/card';

interface Suggestion {
  type: 'entity' | 'emotion' | 'action';
  text: string;
  subtext?: string;
  id?: string;
}

interface SearchSuggestionsProps {
  query: string;
  onSelect: (text: string) => void;
  isVisible: boolean;
}

export function SearchSuggestions({ query, onSelect, isVisible }: SearchSuggestionsProps) {
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const fetchSuggestions = useCallback(async (searchQuery: string) => {
    if (!searchQuery.trim()) {
      setSuggestions([]);
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch(`/api/search/suggestions?q=${encodeURIComponent(searchQuery)}`);
      if (response.ok) {
        const data = await response.json();
        setSuggestions(data.suggestions || []);
      }
    } catch (error) {
      console.error('Failed to fetch suggestions:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchSuggestions(query);
    }, 300); // Debounce 300ms

    return () => clearTimeout(timer);
  }, [query, fetchSuggestions]);

  if (!isVisible || (!isLoading && suggestions.length === 0)) {
    return null;
  }

  const getIcon = (type: string) => {
    switch (type) {
      case 'entity':
        return <User className="h-4 w-4" />;
      case 'emotion':
        return <Smile className="h-4 w-4" />;
      case 'action':
        return <Zap className="h-4 w-4" />;
      default:
        return null;
    }
  };

  return (
    <Card className="absolute top-full left-0 right-0 mt-2 z-50 max-h-80 overflow-y-auto">
      {isLoading && (
        <div className="p-4 text-sm text-muted-foreground">
          Loading suggestions...
        </div>
      )}
      {!isLoading && suggestions.length === 0 && (
        <div className="p-4 text-sm text-muted-foreground">
          No suggestions found
        </div>
      )}
      {!isLoading && suggestions.length > 0 && (
        <div className="py-2">
          {suggestions.map((suggestion, index) => (
            <button
              key={`${suggestion.type}-${suggestion.text}-${index}`}
              onClick={() => onSelect(suggestion.text)}
              className="w-full flex items-center gap-2 px-4 py-2 hover:bg-muted/50 transition-colors text-left"
            >
              {getIcon(suggestion.type)}
              <div className="flex-1">
                <div className="font-medium">{suggestion.text}</div>
                {suggestion.subtext && (
                  <div className="text-xs text-muted-foreground capitalize">
                    {suggestion.subtext}
                  </div>
                )}
              </div>
            </button>
          ))}
        </div>
      )}
    </Card>
  );
}
