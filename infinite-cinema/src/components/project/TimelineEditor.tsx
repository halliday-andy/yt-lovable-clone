'use client';

import { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { DndContext, DragEndEvent, DragStartEvent, DragOverlay, closestCenter } from '@dnd-kit/core';
import { SortableContext, arrayMove, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ArrowLeft, Play, Settings, Download, Plus } from 'lucide-react';
import { Timeline } from './Timeline';
import { StagingArea } from './StagingArea';
import { VideoPlayer } from './VideoPlayer';
import { AspectRatioSelector } from './AspectRatioSelector';
import { CaptionControls, type CaptionMode, type CaptionStyle } from './CaptionControls';
import { ExportModal } from './ExportModal';
import type { ProjectWithClips, ProjectClipWithDetails, AspectRatio } from '@/lib/types/projects';
import { useProject } from '@/hooks/use-project';

interface TimelineEditorProps {
  project: ProjectWithClips;
}

export function TimelineEditor({ project: initialProject }: TimelineEditorProps) {
  const router = useRouter();
  const { project, updateProject, updateClip, removeClip, reorderClips, addClip } = useProject(initialProject.id);

  const [projectName, setProjectName] = useState(initialProject.name);
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('16:9');
  const [activeClipId, setActiveClipId] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [captionMode, setCaptionMode] = useState<CaptionMode>('none');
  const [captionStyle, setCaptionStyle] = useState<CaptionStyle>('clean');

  const currentProject = project || initialProject;
  const timelineClips = currentProject.clips || [];

  // Calculate total duration
  const totalDuration = timelineClips.reduce((sum, clip) => {
    if (!clip.atom) return sum;
    const start = clip.trim_start_seconds ?? clip.atom.start_time_seconds;
    const end = clip.trim_end_seconds ?? clip.atom.end_time_seconds;
    return sum + (end - start);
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
  };

  const handleSaveName = async () => {
    await updateProject(projectName);
    setIsEditing(false);
  };

  const handleBackToSearch = () => {
    // TODO: Show confirmation if there are unsaved changes
    router.push('/search');
  };

  const handleExport = () => {
    if (timelineClips.length === 0) {
      alert('Add clips to timeline before exporting');
      return;
    }
    setShowExportModal(true);
  };

  return (
    <div className="flex flex-col h-screen">
      {/* Header */}
      <div className="border-b bg-background p-4">
        <div className="container mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="sm" onClick={handleBackToSearch}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            {isEditing ? (
              <div className="flex items-center gap-2">
                <Input
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  className="w-64"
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
              </div>
            ) : (
              <h1
                className="text-xl font-bold cursor-pointer hover:text-primary"
                onClick={() => setIsEditing(true)}
              >
                {currentProject.name}
              </h1>
            )}
            <div className="text-sm text-muted-foreground">
              {timelineClips.length} {timelineClips.length === 1 ? 'clip' : 'clips'} • {formatDuration(totalDuration)}
            </div>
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
            >
              <Settings className="h-4 w-4 mr-2" />
              Settings
            </Button>
            <Button size="sm" onClick={handleExport}>
              <Download className="h-4 w-4 mr-2" />
              Export
            </Button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-hidden flex">
        {/* Settings Panel */}
        {showSettings && (
          <div className="w-80 border-r bg-background overflow-y-auto p-4">
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-semibold mb-4">Project Settings</h3>
              </div>

              {/* Caption Settings */}
              <div>
                <h4 className="text-sm font-semibold mb-3">Captions</h4>
                <CaptionControls
                  mode={captionMode}
                  style={captionStyle}
                  onModeChange={setCaptionMode}
                  onStyleChange={setCaptionStyle}
                />
              </div>
            </div>
          </div>
        )}

        {/* Video and Timeline Area */}
        <div className="flex-1 overflow-hidden flex flex-col">
          {/* Video Preview */}
          <div className="flex-shrink-0 bg-black/95 flex items-center justify-center p-4" style={{ height: '40vh' }}>
            <VideoPlayer
              clips={timelineClips}
              aspectRatio={aspectRatio}
              captionMode={captionMode}
              captionStyle={captionStyle}
            />
          </div>

          {/* Timeline */}
          <div className="flex-1 overflow-y-auto">
            <div className="container mx-auto p-4 space-y-6">
            {/* Timeline Section */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold">Timeline</h2>
                {timelineClips.length === 0 && (
                  <p className="text-sm text-muted-foreground">
                    Drag clips from staging area below to build your timeline
                  </p>
                )}
              </div>

              <DndContext
                collisionDetection={closestCenter}
                onDragStart={handleDragStart}
                onDragEnd={handleDragEnd}
              >
                <SortableContext
                  items={timelineClips.map(c => c.id)}
                  strategy={verticalListSortingStrategy}
                >
                  <Timeline
                    clips={timelineClips}
                    onRemoveClip={handleRemoveClip}
                    onUpdateClip={updateClip}
                  />
                </SortableContext>

                <DragOverlay>
                  {activeClipId ? (
                    <div className="bg-primary/20 border-2 border-primary rounded-lg p-4">
                      Dragging...
                    </div>
                  ) : null}
                </DragOverlay>
              </DndContext>

              {timelineClips.length === 0 && (
                <div className="border-2 border-dashed rounded-lg p-8 text-center text-muted-foreground">
                  <Play className="h-12 w-12 mx-auto mb-2 opacity-50" />
                  <p>Your timeline is empty</p>
                  <p className="text-sm">Select clips from below to start building your video</p>
                </div>
              )}
            </div>

            {/* Staging Area Section */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold">Staging Area</h2>
                <Button variant="outline" size="sm" onClick={handleBackToSearch}>
                  <Plus className="h-4 w-4 mr-2" />
                  Add More Clips
                </Button>
              </div>

              <StagingArea
                projectId={currentProject.id}
                onAddToTimeline={addClip}
              />
            </div>
            </div>
          </div>
        </div>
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
