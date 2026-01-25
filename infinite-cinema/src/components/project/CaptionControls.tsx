'use client';

import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';

export type CaptionMode = 'none' | 'preview' | 'burned';
export type CaptionStyle = 'clean' | 'bold' | 'minimal';

interface CaptionControlsProps {
  mode: CaptionMode;
  style: CaptionStyle;
  onModeChange: (mode: CaptionMode) => void;
  onStyleChange: (style: CaptionStyle) => void;
}

export function CaptionControls({ mode, style, onModeChange, onStyleChange }: CaptionControlsProps) {
  return (
    <div className="space-y-6">
      {/* Caption Mode */}
      <div className="space-y-3">
        <Label className="text-base font-semibold">Caption Mode</Label>
        <RadioGroup value={mode} onValueChange={(value: string) => onModeChange(value as CaptionMode)}>
          <div className="flex items-center space-x-2">
            <RadioGroupItem value="none" id="caption-none" />
            <Label htmlFor="caption-none" className="font-normal cursor-pointer">
              None - No captions
            </Label>
          </div>
          <div className="flex items-center space-x-2">
            <RadioGroupItem value="preview" id="caption-preview" />
            <Label htmlFor="caption-preview" className="font-normal cursor-pointer">
              Preview Only - Shows in editor, not in export
            </Label>
          </div>
          <div className="flex items-center space-x-2">
            <RadioGroupItem value="burned" id="caption-burned" />
            <Label htmlFor="caption-burned" className="font-normal cursor-pointer">
              Burned In - Permanently embedded in exported video
            </Label>
          </div>
        </RadioGroup>
      </div>

      {/* Caption Style (only show if captions enabled) */}
      {mode !== 'none' && (
        <div className="space-y-3">
          <Label className="text-base font-semibold">Caption Style</Label>
          <RadioGroup value={style} onValueChange={(value: string) => onStyleChange(value as CaptionStyle)}>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="clean" id="style-clean" />
              <Label htmlFor="style-clean" className="font-normal cursor-pointer">
                <div>
                  <div className="font-medium">Clean</div>
                  <div className="text-sm text-muted-foreground">White text, black background bar (YouTube style)</div>
                </div>
              </Label>
            </div>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="bold" id="style-bold" />
              <Label htmlFor="style-bold" className="font-normal cursor-pointer">
                <div>
                  <div className="font-medium">Bold</div>
                  <div className="text-sm text-muted-foreground">Large yellow text, black outline (TikTok style)</div>
                </div>
              </Label>
            </div>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="minimal" id="style-minimal" />
              <Label htmlFor="style-minimal" className="font-normal cursor-pointer">
                <div>
                  <div className="font-medium">Minimal</div>
                  <div className="text-sm text-muted-foreground">Small white text, no background (subtle)</div>
                </div>
              </Label>
            </div>
          </RadioGroup>
        </div>
      )}
    </div>
  );
}
