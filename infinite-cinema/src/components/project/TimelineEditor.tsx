'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { DndContext, DragEndEvent, DragStartEvent, DragOverlay, closestCenter } from '@dnd-kit/core';
import { SortableContext, arrayMove, horizontalListSortingStrategy } from '@dnd-kit/sortable';
import { Film } from 'lucide-react';

import { useEditorStore } from '@/stores/editor-store';
import { useProject } from '@/hooks/use-project';
import { useEditorShortcuts } from '@/hooks/use-editor-shortcuts';
import { EditorHeader } from './EditorHeader';
import { MediaLibrary } from './MediaLibrary';
import { VideoCanvas } from './VideoCanvas';
import { PlaybackBar } from './PlaybackBar';
import { TimeRuler } from './TimeRuler';
import { VideoTrack, TRACK_HEIGHT, TRACK_LABEL_WIDTH } from './VideoTrack';
import { AudioTrack, AUDIO_TRACK_HEIGHT } from './AudioTrack';
import { Playhead } from './Playhead';
import { ZoomControls } from './ZoomControls';
import { ExportModal } from './ExportModal';

import type { ProjectWithClips } from '@/lib/types/projects';

interface TimelineEditorProps {
  project: ProjectWithClips;
}

/**
 * Professional Video Editor
 *
 * Layout:
 * ┌─────────────────────────────────────────────────────────────────────────────┐
 * │  HEADER: [← Back] Project Name (editable)    [16:9 ▼] [Settings] [Export]  │
 * ├────────────────────┬────────────────────────────────────────────────────────┤
 * │   MEDIA LIBRARY    │              VIDEO PREVIEW CANVAS                      │
 * │   (saved clips)    │              (aspect-ratio preview)                    │
 * │                    │                                                        │
 * │   SETTINGS PANEL   │                                                        │
 * │   (captions)       │                                                        │
 * ├────────────────────┴────────────────────────────────────────────────────────┤
 * │  TIMELINE                                                          [Zoom +−]│
 * │  ├─0:00──────0:30──────1:00──────1:30──────2:00─────────────────────────────│
 * │  │ Video  [▓▓▓▓▓ Clip 1 ▓▓▓▓▓][▓▓▓ Clip 2 ▓▓▓][▓▓▓▓▓▓▓ Clip 3 ▓▓▓▓▓▓▓]     │
 * │  │ Audio  [♪♪♪♪♪♪♪♪♪♪♪♪♪ Background Music ♪♪♪♪♪♪♪♪♪♪♪♪♪♪♪♪♪♪♪♪♪♪♪♪♪♪♪]     │
 * └─────────────────────────────────────────────────────────────────────────────┘
 */
export function TimelineEditor({ project: initialProject }: TimelineEditorProps) {
  const timelineRef = useRef<HTMLDivElement>(null);
  const [showExportModal, setShowExportModal] = useState(false);
  const [activeClipId, setActiveClipId] = useState<string | null>(null);

  // API hook for server mutations
  const { project: apiProject, updateProject, updateClip, removeClip, reorderClips, addClip, fetchProject } = useProject(initialProject.id);

  // Zustand store
  const initializeProject = useEditorStore((state) => state.initializeProject);
  const clips = useEditorStore((state) => state.clips);
  const clipPositions = useEditorStore((state) => state.clipPositions);
  const totalDuration = useEditorStore((state) => state.totalDuration);
  const currentTime = useEditorStore((state) => state.currentTime);
  const zoomLevel = useEditorStore((state) => state.zoomLevel);
  const aspectRatio = useEditorStore((state) => state.aspectRatio);
  const captionMode = useEditorStore((state) => state.captionMode);
  const captionStyle = useEditorStore((state) => state.captionStyle);
  const showSettings = useEditorStore((state) => state.showSettings);
  const selectedClipId = useEditorStore((state) => state.selectedClipId);

  const seekTo = useEditorStore((state) => state.seekTo);
  const setZoomLevel = useEditorStore((state) => state.setZoomLevel);
  const setCaptionMode = useEditorStore((state) => state.setCaptionMode);
  const setCaptionStyle = useEditorStore((state) => state.setCaptionStyle);
  const selectClip = useEditorStore((state) => state.selectClip);
  const storeRemoveClip = useEditorStore((state) => state.removeClip);
  const storeTrimClip = useEditorStore((state) => state.trimClip);
  const storeReorderClips = useEditorStore((state) => state.reorderClips);
  const audioTracks = useEditorStore((state) => state.audioTracks);
  const selectedAudioId = useEditorStore((state) => state.selectedAudioId);
  const selectAudio = useEditorStore((state) => state.selectAudio);
  const removeAudioTrack = useEditorStore((state) => state.removeAudioTrack);
  const updateAudioTrack = useEditorStore((state) => state.updateAudioTrack);

  // Initialize store with project data
  useEffect(() => {
    initializeProject(initialProject);
  }, [initialProject, initializeProject]);

  // Sync store when API project changes (after add/remove/reorder)
  useEffect(() => {
    if (apiProject && apiProject.clips) {
      initializeProject(apiProject);
    }
  }, [apiProject, initializeProject]);

  // Enable keyboard shortcuts
  useEditorShortcuts();

  // Project name handling
  const [projectName, setProjectName] = useState(initialProject.name);

  const handleNameChange = async (name: string) => {
    setProjectName(name);
    await updateProject(name);
  };

  // Add clip to timeline (from Media Library)
  const handleAddToTimeline = async (atomId: string) => {
    try {
      await addClip(atomId);
      // addClip calls fetchProject internally, which updates apiProject
      // The useEffect above will sync it to the store
    } catch (error) {
      console.error('Failed to add clip:', error);
    }
  };

  // Remove clip (sync to server + store)
  const handleRemoveClip = async (clipId: string) => {
    storeRemoveClip(clipId);
    await removeClip(clipId);
  };

  // Trim clip (sync to server + store)
  const handleTrimClip = async (clipId: string, trimStart: number | null, trimEnd: number | null) => {
    storeTrimClip(clipId, trimStart, trimEnd);
    await updateClip(clipId, {
      trim_start_seconds: trimStart,
      trim_end_seconds: trimEnd,
    });
  };

  // Drag and drop reordering
  const handleDragStart = (event: DragStartEvent) => {
    setActiveClipId(event.active.id as string);
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveClipId(null);

    if (!over || active.id === over.id) return;

    const oldIndex = clips.findIndex((c) => c.id === active.id);
    const newIndex = clips.findIndex((c) => c.id === over.id);

    if (oldIndex !== -1 && newIndex !== -1) {
      const reordered = arrayMove(clips, oldIndex, newIndex);
      const clipIds = reordered.map((c) => c.id);
      storeReorderClips(clipIds);
      await reorderClips(clipIds);
    }
  };

  // Export handler
  const handleExport = () => {
    if (clips.length === 0) {
      alert('Add clips to timeline before exporting');
      return;
    }
    setShowExportModal(true);
  };

  // Fit timeline to window
  const handleFitToWindow = useCallback(() => {
    if (!timelineRef.current || totalDuration === 0) return;
    const containerWidth = timelineRef.current.clientWidth - TRACK_LABEL_WIDTH - 40;
    const optimalZoom = Math.max(20, Math.min(200, containerWidth / totalDuration));
    setZoomLevel(Math.round(optimalZoom));
  }, [totalDuration, setZoomLevel]);

  // Calculate timeline dimensions
  const timelineWidth = Math.max((totalDuration + 10) * zoomLevel, 800);
  const timelineHeight = TRACK_HEIGHT + AUDIO_TRACK_HEIGHT + 60; // Video + audio tracks + ruler + padding

  return (
    <div className="flex flex-col h-screen bg-zinc-950">
      {/* Header */}
      <EditorHeader
        projectName={projectName}
        onNameChange={handleNameChange}
        onExport={handleExport}
        clipCount={clips.length}
        totalDuration={totalDuration}
      />

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Panel: Media Library + Settings */}
        <div className="w-72 flex-shrink-0 border-r border-zinc-800 bg-zinc-900 flex flex-col">
          <div className="flex-1 overflow-hidden">
            <MediaLibrary
              projectId={initialProject.id}
              onAddToTimeline={handleAddToTimeline}
            />
          </div>

          {/* Settings Panel (collapsible) - for future advanced settings */}
          {showSettings && (
            <div className="flex-shrink-0 border-t border-zinc-800 p-3 space-y-3">
              <h3 className="text-sm font-medium text-zinc-300">Advanced Settings</h3>
              <p className="text-xs text-zinc-500">Additional settings will appear here</p>
            </div>
          )}
        </div>

        {/* Center: Video Preview + Caption Controls + Playback Bar */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Video Canvas */}
          <VideoCanvas />

          {/* Playback Bar (includes caption controls) */}
          <PlaybackBar />
        </div>
      </div>

      {/* Bottom: Timeline */}
      <div className="flex-shrink-0 border-t border-zinc-800 bg-zinc-900">
        {/* Timeline Header */}
        <div className="flex items-center justify-between px-3 py-2 border-b border-zinc-800">
          <span className="text-xs text-zinc-400 font-medium">Timeline</span>
          <ZoomControls
            zoomLevel={zoomLevel}
            onZoomChange={setZoomLevel}
            onFitToWindow={handleFitToWindow}
          />
        </div>

        {/* Timeline Content */}
        <div
          ref={timelineRef}
          className="overflow-x-auto overflow-y-hidden relative"
          style={{ height: timelineHeight }}
        >
          <DndContext
            collisionDetection={closestCenter}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={clips.map((c) => c.id)}
              strategy={horizontalListSortingStrategy}
            >
              <div style={{ width: timelineWidth, minWidth: '100%' }}>
                {/* Time Ruler */}
                <TimeRuler
                  totalDuration={totalDuration}
                  zoomLevel={zoomLevel}
                  onSeek={seekTo}
                />

                {/* Video Track */}
                <VideoTrack
                  clipPositions={clipPositions}
                  zoomLevel={zoomLevel}
                  selectedClipId={selectedClipId}
                  onSelectClip={selectClip}
                  onRemoveClip={handleRemoveClip}
                  onTrimClip={handleTrimClip}
                />

                {/* Audio Track */}
                <AudioTrack
                  audioTracks={audioTracks}
                  zoomLevel={zoomLevel}
                  totalDuration={totalDuration}
                  selectedAudioId={selectedAudioId}
                  onSelectAudio={selectAudio}
                  onRemoveAudio={removeAudioTrack}
                  onUpdateAudio={updateAudioTrack}
                />

                {/* Playhead */}
                <Playhead
                  currentTime={currentTime}
                  zoomLevel={zoomLevel}
                  totalDuration={totalDuration}
                  height={timelineHeight}
                  offsetLeft={TRACK_LABEL_WIDTH}
                  onSeek={seekTo}
                />
              </div>
            </SortableContext>

            <DragOverlay>
              {activeClipId ? (
                <div className="bg-blue-600/80 rounded px-3 py-2 text-white text-sm shadow-lg">
                  Moving clip...
                </div>
              ) : null}
            </DragOverlay>
          </DndContext>

          {/* Empty state */}
          {clips.length === 0 && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="text-center text-zinc-500">
                <Film className="h-10 w-10 mx-auto mb-2 opacity-50" />
                <p className="text-sm">Add clips from the media library to start editing</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Export Modal */}
      <ExportModal
        isOpen={showExportModal}
        onClose={() => setShowExportModal(false)}
        projectId={initialProject.id}
        projectName={projectName}
        clipCount={clips.length}
        aspectRatio={aspectRatio}
        captionMode={captionMode}
        captionStyle={captionStyle}
      />
    </div>
  );
}
