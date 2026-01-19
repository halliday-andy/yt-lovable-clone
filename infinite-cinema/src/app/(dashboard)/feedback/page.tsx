'use client';

/**
 * Feature Request System - P4-011
 * Users can submit and vote on feature requests
 */

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ThumbsUp, Plus } from 'lucide-react';

// Mock feature requests
const mockFeatures = [
  {
    id: '1',
    title: 'Multi-language transcription support',
    description: 'Support for transcribing videos in languages other than English',
    votes: 24,
    status: 'planned',
  },
  {
    id: '2',
    title: 'Batch export to multiple aspect ratios',
    description: 'Export the same clip in 16:9, 9:16, and 1:1 simultaneously',
    votes: 18,
    status: 'under-review',
  },
  {
    id: '3',
    title: 'Team collaboration features',
    description: 'Share clips and folders with team members',
    votes: 15,
    status: 'planned',
  },
  {
    id: '4',
    title: 'Advanced search filters',
    description: 'Filter by date range, duration, and more metadata',
    votes: 12,
    status: 'under-review',
  },
];

const statusColors = {
  'planned': 'bg-blue-500/10 text-blue-500',
  'under-review': 'bg-yellow-500/10 text-yellow-500',
  'completed': 'bg-green-500/10 text-green-500',
};

export default function FeedbackPage() {
  const [features, setFeatures] = useState(mockFeatures);

  const handleVote = (id: string) => {
    setFeatures(features.map(f =>
      f.id === id ? { ...f, votes: f.votes + 1 } : f
    ));
  };

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-bold">Feature Requests</h1>
          <p className="text-muted-foreground mt-2">
            Vote on features you&apos;d like to see or suggest new ones
          </p>
        </div>
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          New Request
        </Button>
      </div>

      {/* Sort */}
      <div className="flex gap-2">
        <Badge variant="default" className="cursor-pointer">
          Most Voted
        </Badge>
        <Badge variant="outline" className="cursor-pointer">
          Recent
        </Badge>
        <Badge variant="outline" className="cursor-pointer">
          Planned
        </Badge>
      </div>

      {/* Feature List */}
      <div className="space-y-4">
        {features
          .sort((a, b) => b.votes - a.votes)
          .map((feature) => (
            <Card key={feature.id} className="p-6">
              <div className="flex gap-4">
                {/* Vote Button */}
                <div className="flex flex-col items-center gap-1">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleVote(feature.id)}
                    className="h-12 w-12"
                  >
                    <ThumbsUp className="h-4 w-4" />
                  </Button>
                  <span className="text-sm font-semibold">{feature.votes}</span>
                </div>

                {/* Content */}
                <div className="flex-1 space-y-2">
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-semibold">{feature.title}</h3>
                    <Badge
                      variant="outline"
                      className={statusColors[feature.status as keyof typeof statusColors]}
                    >
                      {feature.status}
                    </Badge>
                  </div>
                  <p className="text-muted-foreground">{feature.description}</p>
                </div>
              </div>
            </Card>
          ))}
      </div>

      {/* Info */}
      <Card className="p-6 bg-muted/50">
        <h3 className="font-semibold mb-2">How it works</h3>
        <ul className="text-sm text-muted-foreground space-y-1 list-disc list-inside">
          <li>Submit feature requests you&apos;d like to see</li>
          <li>Vote on requests from other users</li>
          <li>Top-voted features get prioritized for development</li>
          <li>Track status: under review → planned → completed</li>
        </ul>
      </Card>
    </div>
  );
}
