'use client';

import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ClipPreview } from './ClipPreview';
import type { AtomResult } from '@/hooks/use-search';

interface PreviewModalProps {
  atom: AtomResult | null;
  isOpen: boolean;
  onClose: () => void;
}

export function PreviewModal({ atom, isOpen, onClose }: PreviewModalProps) {
  if (!atom) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle>
            {atom.video?.title || 'Video Preview'}
          </DialogTitle>
        </DialogHeader>
        <ClipPreview atom={atom} />
      </DialogContent>
    </Dialog>
  );
}
