'use client';

import { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Plus, Loader2 } from 'lucide-react';

interface StagingAreaProps {
  projectId: string;
  onAddToTimeline: (atomId: string) => Promise<void>;
}

export function StagingArea({ projectId, onAddToTimeline }: StagingAreaProps) {
  const [addingClipId, setAddingClipId] = useState<string | null>(null);

  // For now, staging area is empty since all selected clips go directly to timeline
  // In future, this will show clips that haven't been added to timeline yet
  const stagingClips: any[] = [];

  const handleAddToTimeline = async (atomId: string) => {
    setAddingClipId(atomId);
    try {
      await onAddToTimeline(atomId);
    } finally {
      setAddingClipId(null);
    }
  };

  if (stagingClips.length === 0) {
    return (
      <Card className="p-6 text-center text-muted-foreground">
        <p className="text-sm">
          All selected clips have been added to the timeline.
        </p>
        <p className="text-sm mt-2">
          Click &quot;Add More Clips&quot; to return to search and find more clips to add to this project.
        </p>
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
      {stagingClips.map((clip) => (
        <Card key={clip.id} className="p-3 space-y-2">
          <div className="font-medium text-sm truncate">{clip.action}</div>
          {clip.transcript_excerpt && (
            <div className="text-xs text-muted-foreground line-clamp-2">
              {clip.transcript_excerpt}
            </div>
          )}
          <Button
            size="sm"
            className="w-full"
            onClick={() => handleAddToTimeline(clip.atom_id)}
            disabled={addingClipId === clip.atom_id}
          >
            {addingClipId === clip.atom_id ? (
              <>
                <Loader2 className="h-3 w-3 mr-2 animate-spin" />
                Adding...
              </>
            ) : (
              <>
                <Plus className="h-3 w-3 mr-2" />
                Add to Timeline
              </>
            )}
          </Button>
        </Card>
      ))}
    </div>
  );
}
