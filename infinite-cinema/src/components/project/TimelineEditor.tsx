'use client';

import { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { DndContext, DragEndEvent, DragStartEvent, DragOverlay, closestCenter } from '@dnd-kit/core';
import { SortableContext, arrayMove, horizontalListSortingStrategy } from '@dnd-kit/sortable';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ArrowLeft, Play, Settings, Download, Plus, Film, Music, Type } from 'lucide-react';
import { VisualTimeline } from './VisualTimeline';
import { StagingArea } from './StagingArea';
import { VideoPlayer } from './VideoPlayer';
import { AspectRatioSelector } from './AspectRatioSelector';
import { CaptionControls, type CaptionMode, type CaptionStyle } from './CaptionControls';
import { ExportModal } from './ExportModal';
import type { ProjectWithClips, AspectRatio } from '@/lib/types/projects';
import { useProject } from '@/hooks/use-project';

interface TimelineEditorProps {
  project: ProjectWithClips;
}

/**
 * Professional-style Video Editor Layout
 *
 * Layout structure (like Clipchamp/DaVinci):
 * ┌─────────────────────────────────────────────────┐
 * │  Header: Title, aspect ratio, export           │
 * ├──────────────────┬──────────────────────────────┤
 * │                  │                              │
 * │  Media Library   │     Video Preview            │
 * │  (staging area)  │                              │
 * │                  │                              │
 * ├──────────────────┴──────────────────────────────┤
 * │  Timeline (horizontal, visual)                  │
 * │  - Video track with clip blocks                 │
 * │  - Playhead                                     │
 * │  - Time ruler                                   │
 * └─────────────────────────────────────────────────┘
 */
export function TimelineEditor({ project: initialProject }: TimelineEditorProps) {
  const router = useRouter();
  const { project, updateProject, updateClip, removeClip, reorderClips, addClip } = useProject(initialProject.id);

  const [projectName, setProjectName] = useState(initialProject.name);
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('16:9');
  const [activeClipId, setActiveClipId] = useState<string | null>(null);
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [captionMode, setCaptionMode] = useState<CaptionMode>('none');
  const [captionStyle, setCaptionStyle] = useState<CaptionStyle>('clean');
  const [currentTime, setCurrentTime] = useState(0);
  const [currentClipIndex, setCurrentClipIndex] = useState(0);

  const currentProject = project || initialProject;
  const timelineClips = currentProject.clips || [];

  // Calculate total duration
  const totalDuration = timelineClips.reduce((sum, clip) => {
    if (!clip.atom) return sum;
    const trimStart = clip.trim_start_seconds ?? 0;
    const trimEnd = clip.trim_end_seconds ?? (clip.atom.end_time_seconds - clip.atom.start_time_seconds);
    return sum + (trimEnd - trimStart);
  }, 0);

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleDragStart = (event: DragStartEvent) => {
    setActiveClipId(event.active.id as string);
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;

    if (!over || active.id === over.id) {
      setActiveClipId(null);
      return;
    }

    const oldIndex = timelineClips.findIndex(c => c.id === active.id);
    const newIndex = timelineClips.findIndex(c => c.id === over.id);

    if (oldIndex !== -1 && newIndex !== -1) {
      const reordered = arrayMove(timelineClips, oldIndex, newIndex);
      await reorderClips(reordered.map(c => c.id));
    }

    setActiveClipId(null);
  };

  const handleRemoveClip = async (clipId: string) => {
    await removeClip(clipId);
    if (selectedClipId === clipId) {
      setSelectedClipId(null);
    }
  };

  const handleSaveName = async () => {
    await updateProject(projectName);
    setIsEditing(false);
  };

  const handleBackToSearch = () => {
    router.push('/search');
  };

  const handleExport = () => {
    if (timelineClips.length === 0) {
      alert('Add clips to timeline before exporting');
      return;
    }
    setShowExportModal(true);
  };

  const handleSeek = (time: number) => {
    // Find which clip this time falls into
    let cumulative = 0;
    for (let i = 0; i < timelineClips.length; i++) {
      const clip = timelineClips[i];
      if (!clip.atom) continue;
      const trimStart = clip.trim_start_seconds ?? 0;
      const trimEnd = clip.trim_end_seconds ?? (clip.atom.end_time_seconds - clip.atom.start_time_seconds);
      const duration = trimEnd - trimStart;

      if (time <= cumulative + duration) {
        setCurrentClipIndex(i);
        setCurrentTime(time - cumulative);
        break;
      }
      cumulative += duration;
    }
  };

  return (
    <div className="flex flex-col h-screen bg-zinc-950">
      {/* Header */}
      <div className="flex-shrink-0 border-b border-zinc-800 bg-zinc-900 px-4 py-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="sm" onClick={handleBackToSearch} className="text-zinc-400 hover:text-white">
              <ArrowLeft className="h-4 w-4" />
            </Button>
            {isEditing ? (
              <Input
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                className="w-64 bg-zinc-800 border-zinc-700"
                onBlur={handleSaveName}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSaveName();
                  if (e.key === 'Escape') {
                    setProjectName(currentProject.name);
                    setIsEditing(false);
                  }
                }}
                autoFocus
              />
            ) : (
              <h1
                className="text-lg font-semibold text-white cursor-pointer hover:text-primary"
                onClick={() => setIsEditing(true)}
              >
                {currentProject.name}
              </h1>
            )}
            <span className="text-sm text-zinc-500">
              {timelineClips.length} {timelineClips.length === 1 ? 'clip' : 'clips'} • {formatDuration(totalDuration)}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <AspectRatioSelector
              value={aspectRatio}
              onChange={setAspectRatio}
            />
            <Button
              variant={showSettings ? 'default' : 'outline'}
              size="sm"
              onClick={() => setShowSettings(!showSettings)}
              className="border-zinc-700"
            >
              <Settings className="h-4 w-4 mr-2" />
              Settings
            </Button>
            <Button size="sm" onClick={handleExport} className="bg-primary hover:bg-primary/90">
              <Download className="h-4 w-4 mr-2" />
              Export
            </Button>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Panel: Media Library / Staging Area */}
        <div className="w-72 flex-shrink-0 border-r border-zinc-800 bg-zinc-900 flex flex-col">
          <div className="p-3 border-b border-zinc-800 flex items-center justify-between">
            <h2 className="text-sm font-medium text-zinc-300">Media Library</h2>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleBackToSearch}
              className="text-xs text-zinc-400 hover:text-white h-7"
            >
              <Plus className="h-3 w-3 mr-1" />
              Add
            </Button>
          </div>
          <div className="flex-1 overflow-y-auto p-2">
            <StagingArea
              projectId={currentProject.id}
              onAddToTimeline={addClip}
              compact
            />
          </div>

          {/* Settings Panel (collapsible) */}
          {showSettings && (
            <div className="border-t border-zinc-800 p-3 space-y-4">
              <h3 className="text-sm font-medium text-zinc-300">Captions</h3>
              <CaptionControls
                mode={captionMode}
                style={captionStyle}
                onModeChange={setCaptionMode}
                onStyleChange={setCaptionStyle}
                compact
              />
            </div>
          )}
        </div>

        {/* Center: Video Preview */}
        <div className="flex-1 flex flex-col">
          {/* Preview Area */}
          <div className="flex-1 bg-black flex items-center justify-center p-4">
            <VideoPlayer
              clips={timelineClips}
              aspectRatio={aspectRatio}
              captionMode={captionMode}
              captionStyle={captionStyle}
              currentClipIndex={currentClipIndex}
              onClipChange={setCurrentClipIndex}
              currentTime={currentTime}
              onTimeUpdate={setCurrentTime}
            />
          </div>
        </div>
      </div>

      {/* Bottom: Timeline */}
      <div className="flex-shrink-0 border-t border-zinc-800 bg-zinc-900" style={{ height: '200px' }}>
        <DndContext
          collisionDetection={closestCenter}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={timelineClips.map(c => c.id)}
            strategy={horizontalListSortingStrategy}
          >
            <VisualTimeline
              clips={timelineClips}
              onRemoveClip={handleRemoveClip}
              onUpdateClip={updateClip}
              onReorderClips={async (ids) => await reorderClips(ids)}
              currentTime={currentTime}
              onSeek={handleSeek}
              selectedClipId={selectedClipId ?? undefined}
              onSelectClip={(id) => setSelectedClipId(id ?? null)}
            />
          </SortableContext>

          <DragOverlay>
            {activeClipId ? (
              <div className="bg-blue-600/80 rounded px-3 py-2 text-white text-sm">
                Moving clip...
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>

        {/* Empty timeline state */}
        {timelineClips.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="text-center text-zinc-500">
              <Film className="h-10 w-10 mx-auto mb-2 opacity-50" />
              <p className="text-sm">Drag clips from the media library to start editing</p>
            </div>
          </div>
        )}
      </div>

      {/* Export Modal */}
      <ExportModal
        isOpen={showExportModal}
        onClose={() => setShowExportModal(false)}
        projectId={currentProject.id}
        projectName={currentProject.name}
        clipCount={timelineClips.length}
        aspectRatio={aspectRatio}
        captionMode={captionMode}
        captionStyle={captionStyle}
      />
    </div>
  );
}
