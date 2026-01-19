'use client';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { X } from 'lucide-react';
import type { SearchFilters } from '@/hooks/use-search';

interface FilterPanelProps {
  filters: SearchFilters;
  onFilterChange: (filters: SearchFilters) => void;
}

const EMOTION_OPTIONS = [
  'joy',
  'sadness',
  'anger',
  'fear',
  'surprise',
  'disgust',
  'amusement',
  'contentment',
];

const VALENCE_OPTIONS = [
  { value: 'positive', label: 'Positive' },
  { value: 'negative', label: 'Negative' },
  { value: 'neutral', label: 'Neutral' },
  { value: 'mixed', label: 'Mixed' },
];

const SHOT_TYPE_OPTIONS = [
  'Close Up',
  'Medium Shot',
  'Wide Shot',
  'Extreme Wide',
  'Extreme Close Up',
];

export function FilterPanel({ filters, onFilterChange }: FilterPanelProps) {
  const toggleEmotion = (emotion: string) => {
    const current = filters.emotions || [];
    const updated = current.includes(emotion)
      ? current.filter((e) => e !== emotion)
      : [...current, emotion];
    onFilterChange({ ...filters, emotions: updated });
  };

  const toggleValence = (valence: string) => {
    const current = filters.emotionalValence || [];
    const updated = current.includes(valence)
      ? current.filter((v) => v !== valence)
      : [...current, valence];
    onFilterChange({ ...filters, emotionalValence: updated });
  };

  const toggleShotType = (shotType: string) => {
    const current = filters.shotTypes || [];
    const updated = current.includes(shotType)
      ? current.filter((s) => s !== shotType)
      : [...current, shotType];
    onFilterChange({ ...filters, shotTypes: updated });
  };

  const toggleSafety = () => {
    onFilterChange({ ...filters, safetySafeOnly: !filters.safetySafeOnly });
  };

  const clearFilters = () => {
    onFilterChange({});
  };

  const hasFilters =
    (filters.emotions && filters.emotions.length > 0) ||
    (filters.emotionalValence && filters.emotionalValence.length > 0) ||
    (filters.shotTypes && filters.shotTypes.length > 0) ||
    filters.safetySafeOnly;

  return (
    <div className="space-y-4 p-4 border rounded-lg bg-muted/10">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">Filters</h3>
        {hasFilters && (
          <Button variant="ghost" size="sm" onClick={clearFilters}>
            Clear All
          </Button>
        )}
      </div>

      {/* Emotions */}
      <div>
        <h4 className="text-sm font-medium mb-2">Emotions</h4>
        <div className="flex flex-wrap gap-2">
          {EMOTION_OPTIONS.map((emotion) => (
            <Badge
              key={emotion}
              variant={filters.emotions?.includes(emotion) ? 'default' : 'outline'}
              className="cursor-pointer capitalize"
              onClick={() => toggleEmotion(emotion)}
            >
              {emotion}
              {filters.emotions?.includes(emotion) && (
                <X className="ml-1 h-3 w-3" />
              )}
            </Badge>
          ))}
        </div>
      </div>

      {/* Emotional Valence */}
      <div>
        <h4 className="text-sm font-medium mb-2">Mood</h4>
        <div className="flex flex-wrap gap-2">
          {VALENCE_OPTIONS.map((option) => (
            <Badge
              key={option.value}
              variant={filters.emotionalValence?.includes(option.value) ? 'default' : 'outline'}
              className="cursor-pointer"
              onClick={() => toggleValence(option.value)}
            >
              {option.label}
              {filters.emotionalValence?.includes(option.value) && (
                <X className="ml-1 h-3 w-3" />
              )}
            </Badge>
          ))}
        </div>
      </div>

      {/* Shot Types */}
      <div>
        <h4 className="text-sm font-medium mb-2">Camera Shot</h4>
        <div className="flex flex-wrap gap-2">
          {SHOT_TYPE_OPTIONS.map((shotType) => (
            <Badge
              key={shotType}
              variant={filters.shotTypes?.includes(shotType) ? 'default' : 'outline'}
              className="cursor-pointer"
              onClick={() => toggleShotType(shotType)}
            >
              {shotType}
              {filters.shotTypes?.includes(shotType) && (
                <X className="ml-1 h-3 w-3" />
              )}
            </Badge>
          ))}
        </div>
      </div>

      {/* Safety */}
      <div>
        <label className="flex items-center space-x-2 cursor-pointer">
          <input
            type="checkbox"
            checked={filters.safetySafeOnly || false}
            onChange={toggleSafety}
            className="rounded"
          />
          <span className="text-sm">Safe for monetization only</span>
        </label>
      </div>
    </div>
  );
}
