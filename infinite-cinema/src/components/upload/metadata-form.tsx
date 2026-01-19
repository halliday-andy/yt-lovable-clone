'use client';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { VideoMetadata } from '@/app/(dashboard)/upload/page';

interface MetadataFormProps {
  metadata: VideoMetadata;
  onChange: (field: keyof VideoMetadata, value: string) => void;
  onSubmit: () => void;
  canSubmit: boolean;
  disabled?: boolean;
}

export function MetadataForm({
  metadata,
  onChange,
  onSubmit,
  canSubmit,
  disabled = false,
}: MetadataFormProps) {
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (canSubmit) {
      onSubmit();
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="grid gap-6 md:grid-cols-2">
        {/* Title */}
        <div className="space-y-2 md:col-span-2">
          <Label htmlFor="title">
            Title <span className="text-destructive">*</span>
          </Label>
          <Input
            id="title"
            type="text"
            placeholder="Enter video title"
            value={metadata.title}
            onChange={(e) => onChange('title', e.target.value)}
            disabled={disabled}
            required
          />
        </div>

        {/* YouTube URL */}
        <div className="space-y-2">
          <Label htmlFor="youtube_url">
            YouTube URL <span className="text-destructive">*</span>
          </Label>
          <Input
            id="youtube_url"
            type="url"
            placeholder="https://youtube.com/watch?v=..."
            value={metadata.youtube_url}
            onChange={(e) => onChange('youtube_url', e.target.value)}
            disabled={disabled}
            required
          />
          <p className="text-xs text-muted-foreground">
            Full URL of the original YouTube video
          </p>
        </div>

        {/* Channel ID */}
        <div className="space-y-2">
          <Label htmlFor="youtube_channel_id">
            Channel ID <span className="text-destructive">*</span>
          </Label>
          <Input
            id="youtube_channel_id"
            type="text"
            placeholder="UC..."
            value={metadata.youtube_channel_id}
            onChange={(e) => onChange('youtube_channel_id', e.target.value)}
            disabled={disabled}
            required
          />
          <p className="text-xs text-muted-foreground">
            YouTube channel ID (starts with UC)
          </p>
        </div>

        {/* Publish Date */}
        <div className="space-y-2">
          <Label htmlFor="publish_date">
            Publish Date <span className="text-destructive">*</span>
          </Label>
          <Input
            id="publish_date"
            type="date"
            value={metadata.publish_date}
            onChange={(e) => onChange('publish_date', e.target.value)}
            disabled={disabled}
            required
          />
          <p className="text-xs text-muted-foreground">
            Original YouTube publish date
          </p>
        </div>

        {/* Description */}
        <div className="space-y-2 md:col-span-2">
          <Label htmlFor="description">Description (Optional)</Label>
          <textarea
            id="description"
            className="flex min-h-[120px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            placeholder="Enter video description"
            value={metadata.description}
            onChange={(e) => onChange('description', e.target.value)}
            disabled={disabled}
          />
        </div>
      </div>

      <div className="flex justify-end gap-4">
        <Button
          type="submit"
          disabled={!canSubmit || disabled}
          size="lg"
        >
          {disabled ? 'Uploading...' : 'Upload Video'}
        </Button>
      </div>
    </form>
  );
}
