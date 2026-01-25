/**
 * Types for multi-clip project editor
 */

export type AspectRatio = '16:9' | '9:16' | '1:1';
export type TransitionType = 'none' | 'fade' | 'crossfade';

export interface Project {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProjectClip {
  id: string;
  project_id: string;
  atom_id: string;
  sort_order: number;
  trim_start_seconds: number | null;
  trim_end_seconds: number | null;
  aspect_ratio: AspectRatio;
  crop_offset_x: number;
  crop_offset_y: number;
  face_tracking_data: FaceTrackingData | null;
  transition_type: TransitionType;
  transition_duration: number;
  created_at: string;
}

export interface FaceTrackingData {
  frames: Array<{
    timestamp: number;
    x: number;
    y: number;
    width: number;
    height: number;
    confidence: number;
  }>;
}

export interface ProjectClipWithDetails extends ProjectClip {
  atom?: {
    id: string;
    action: string;
    start_time_seconds: number;
    end_time_seconds: number;
    emotion: string | null;
    transcript_excerpt: string | null;
    video_id: string;
    video?: {
      title: string;
      youtube_url: string | null;
      supabase_proxy_path: string | null;
      s3_master_key: string | null;
    };
  };
}

export interface ProjectWithClips extends Project {
  clips: ProjectClipWithDetails[];
}

export interface CreateProjectRequest {
  name: string;
  description?: string;
  atom_ids?: string[]; // Initial clips to add
}

export interface UpdateProjectRequest {
  name?: string;
  description?: string | null;
}

export interface AddClipToProjectRequest {
  atom_id: string;
  sort_order?: number;
}

export interface UpdateProjectClipRequest {
  sort_order?: number;
  trim_start_seconds?: number | null;
  trim_end_seconds?: number | null;
  aspect_ratio?: AspectRatio;
  crop_offset_x?: number;
  crop_offset_y?: number;
  transition_type?: TransitionType;
  transition_duration?: number;
}

export interface ClipSettings {
  startTime: number;
  endTime: number;
  aspectRatio: AspectRatio;
  cropOffsetX: number;
  cropOffsetY: number;
  transitionType: TransitionType;
  transitionDuration: number;
}
