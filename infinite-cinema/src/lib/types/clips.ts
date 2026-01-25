/**
 * Types for saved clips and folders
 */

export type AspectRatio = '16:9' | '9:16' | '1:1';

export interface ClipFolder {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  color: string | null;
  created_at: string;
  updated_at: string;
}

export interface SavedClip {
  id: string;
  user_id: string;
  atom_id: string;
  folder_id: string | null;
  custom_start_seconds: number | null;
  custom_end_seconds: number | null;
  notes: string | null;
  tags: string[];
  aspect_ratio: AspectRatio;
  include_captions: boolean;
  created_at: string;
  updated_at: string;
}

export interface SavedClipWithDetails extends SavedClip {
  atom?: {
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
  folder?: {
    name: string;
    color: string | null;
  };
}

export interface CreateClipRequest {
  atom_id: string;
  folder_id?: string;
  custom_start_seconds?: number;
  custom_end_seconds?: number;
  notes?: string;
  tags?: string[];
  aspect_ratio?: AspectRatio;
  include_captions?: boolean;
}

export interface UpdateClipRequest {
  folder_id?: string | null;
  custom_start_seconds?: number | null;
  custom_end_seconds?: number | null;
  notes?: string | null;
  tags?: string[];
  aspect_ratio?: AspectRatio;
  include_captions?: boolean;
}

export interface CreateFolderRequest {
  name: string;
  description?: string;
  color?: string;
}

export interface UpdateFolderRequest {
  name?: string;
  description?: string | null;
  color?: string | null;
}
