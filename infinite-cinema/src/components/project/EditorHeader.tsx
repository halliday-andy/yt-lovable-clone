'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  ArrowLeft,
  Settings,
  Download,
  Monitor,
  Smartphone,
  Square,
  Undo2,
  Redo2,
} from 'lucide-react';
import { useEditorStore, useCanUndo, useCanRedo } from '@/stores/editor-store';
import type { AspectRatio } from '@/lib/types/projects';

interface EditorHeaderProps {
  projectName: string;
  onNameChange: (name: string) => void;
  onExport: () => void;
  clipCount: number;
  totalDuration: number;
}

export function EditorHeader({
  projectName,
  onNameChange,
  onExport,
  clipCount,
  totalDuration,
}: EditorHeaderProps) {
  const router = useRouter();
  const [isEditingName, setIsEditingName] = useState(false);
  const [editedName, setEditedName] = useState(projectName);

  const aspectRatio = useEditorStore((state) => state.aspectRatio);
  const setAspectRatio = useEditorStore((state) => state.setAspectRatio);
  const showSettings = useEditorStore((state) => state.showSettings);
  const toggleSettings = useEditorStore((state) => state.toggleSettings);
  const undo = useEditorStore((state) => state.undo);
  const redo = useEditorStore((state) => state.redo);
  const canUndo = useCanUndo();
  const canRedo = useCanRedo();

  const handleSaveName = () => {
    if (editedName.trim()) {
      onNameChange(editedName.trim());
    } else {
      setEditedName(projectName);
    }
    setIsEditingName(false);
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const aspectRatioOptions: { value: AspectRatio; icon: typeof Monitor; label: string }[] = [
    { value: '16:9', icon: Monitor, label: 'Landscape' },
    { value: '9:16', icon: Smartphone, label: 'Portrait' },
    { value: '1:1', icon: Square, label: 'Square' },
  ];

  return (
    <div className="flex-shrink-0 h-12 border-b border-zinc-800 bg-zinc-900 px-4">
      <div className="flex items-center justify-between h-full">
        {/* Left section: Back + Project name */}
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.push('/search')}
            className="text-zinc-400 hover:text-white h-8 px-2"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>

          {isEditingName ? (
            <Input
              value={editedName}
              onChange={(e) => setEditedName(e.target.value)}
              className="w-64 h-8 bg-zinc-800 border-zinc-700 text-white"
              onBlur={handleSaveName}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSaveName();
                if (e.key === 'Escape') {
                  setEditedName(projectName);
                  setIsEditingName(false);
                }
              }}
              autoFocus
            />
          ) : (
            <button
              onClick={() => setIsEditingName(true)}
              className="text-lg font-semibold text-white hover:text-blue-400 transition-colors"
            >
              {projectName}
            </button>
          )}

          <span className="text-sm text-zinc-500">
            {clipCount} {clipCount === 1 ? 'clip' : 'clips'} &middot; {formatDuration(totalDuration)}
          </span>
        </div>

        {/* Right section: Undo/Redo + Aspect ratio + Settings + Export */}
        <div className="flex items-center gap-2">
          {/* Undo/Redo */}
          <div className="flex items-center gap-1 mr-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={undo}
              disabled={!canUndo}
              className="h-8 w-8 p-0 text-zinc-400 hover:text-white disabled:opacity-30"
              title="Undo (Cmd+Z)"
            >
              <Undo2 className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={redo}
              disabled={!canRedo}
              className="h-8 w-8 p-0 text-zinc-400 hover:text-white disabled:opacity-30"
              title="Redo (Cmd+Shift+Z)"
            >
              <Redo2 className="h-4 w-4" />
            </Button>
          </div>

          {/* Aspect Ratio Selector */}
          <div className="flex items-center bg-zinc-800 rounded-md p-0.5">
            {aspectRatioOptions.map(({ value, icon: Icon, label }) => (
              <button
                key={value}
                onClick={() => setAspectRatio(value)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                  aspectRatio === value
                    ? 'bg-blue-600 text-white'
                    : 'text-zinc-400 hover:text-white'
                }`}
                title={label}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{value}</span>
              </button>
            ))}
          </div>

          {/* Settings Toggle */}
          <Button
            variant={showSettings ? 'default' : 'ghost'}
            size="sm"
            onClick={toggleSettings}
            className={`h-8 ${showSettings ? 'bg-blue-600 text-white' : 'text-zinc-400 hover:text-white'}`}
          >
            <Settings className="h-4 w-4" />
          </Button>

          {/* Export Button */}
          <Button
            size="sm"
            onClick={onExport}
            disabled={clipCount === 0}
            className="h-8 bg-blue-600 hover:bg-blue-700 text-white"
          >
            <Download className="h-4 w-4 mr-1.5" />
            Export
          </Button>
        </div>
      </div>
    </div>
  );
}
