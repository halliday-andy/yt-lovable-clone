export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type EntityType = 'PERSON' | 'LOCATION' | 'OBJECT' | 'CONCEPT';

export type VideoStatus =
  | 'UPLOADED'
  | 'PROXY_GENERATING'
  | 'PROXY_READY'
  | 'TRANSCRIBING'
  | 'ANALYZING'
  | 'INDEXING'
  | 'READY'
  | 'ERROR';

export type UploadBatchStatus =
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'COMPLETED_WITH_ERRORS'
  | 'FAILED';

export type UploadBatchItemStatus =
  | 'PENDING'
  | 'UPLOADING'
  | 'UPLOADED'
  | 'FAILED';

export type EmotionalValence = 'positive' | 'negative' | 'neutral' | 'mixed';

export interface Database {
  public: {
    Tables: {
      entities: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          type: EntityType;
          description: string | null;
          aliases: string[];
          attributes: Json;
          first_seen_video_id: string | null;
          embedding: number[] | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          type: EntityType;
          description?: string | null;
          aliases?: string[];
          attributes?: Json;
          first_seen_video_id?: string | null;
          embedding?: number[] | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          type?: EntityType;
          description?: string | null;
          aliases?: string[];
          attributes?: Json;
          first_seen_video_id?: string | null;
          embedding?: number[] | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      videos: {
        Row: {
          id: string;
          user_id: string;
          title: string;
          description: string | null;
          youtube_url: string | null;
          channel_id: string | null;
          publish_date: string | null;
          s3_master_key: string;
          supabase_proxy_path: string | null;
          thumbnail_path: string | null;
          duration_seconds: number | null;
          resolution_width: number | null;
          resolution_height: number | null;
          file_size_bytes: number | null;
          codec: string | null;
          transcript_json: Json | null;
          status: VideoStatus;
          status_message: string | null;
          processing_started_at: string | null;
          processing_completed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          title: string;
          description?: string | null;
          youtube_url?: string | null;
          channel_id?: string | null;
          publish_date?: string | null;
          s3_master_key: string;
          supabase_proxy_path?: string | null;
          thumbnail_path?: string | null;
          duration_seconds?: number | null;
          resolution_width?: number | null;
          resolution_height?: number | null;
          file_size_bytes?: number | null;
          codec?: string | null;
          transcript_json?: Json | null;
          status?: VideoStatus;
          status_message?: string | null;
          processing_started_at?: string | null;
          processing_completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          title?: string;
          description?: string | null;
          youtube_url?: string | null;
          channel_id?: string | null;
          publish_date?: string | null;
          s3_master_key?: string;
          supabase_proxy_path?: string | null;
          thumbnail_path?: string | null;
          duration_seconds?: number | null;
          resolution_width?: number | null;
          resolution_height?: number | null;
          file_size_bytes?: number | null;
          codec?: string | null;
          transcript_json?: Json | null;
          status?: VideoStatus;
          status_message?: string | null;
          processing_started_at?: string | null;
          processing_completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      video_entities: {
        Row: {
          id: string;
          video_id: string;
          entity_id: string;
          role: string | null;
          first_appearance_seconds: number | null;
          mention_count: number;
          confidence: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          video_id: string;
          entity_id: string;
          role?: string | null;
          first_appearance_seconds?: number | null;
          mention_count?: number;
          confidence?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          video_id?: string;
          entity_id?: string;
          role?: string | null;
          first_appearance_seconds?: number | null;
          mention_count?: number;
          confidence?: number;
          created_at?: string;
        };
      };
      narrative_blocks: {
        Row: {
          id: string;
          video_id: string;
          title: string;
          description: string | null;
          semantic_label: string | null;
          start_time_seconds: number;
          end_time_seconds: number;
          themes: string[];
          mood: string | null;
          sequence_order: number;
          embedding: number[] | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          video_id: string;
          title: string;
          description?: string | null;
          semantic_label?: string | null;
          start_time_seconds: number;
          end_time_seconds: number;
          themes?: string[];
          mood?: string | null;
          sequence_order: number;
          embedding?: number[] | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          video_id?: string;
          title?: string;
          description?: string | null;
          semantic_label?: string | null;
          start_time_seconds?: number;
          end_time_seconds?: number;
          themes?: string[];
          mood?: string | null;
          sequence_order?: number;
          embedding?: number[] | null;
          created_at?: string;
        };
      };
      atoms: {
        Row: {
          id: string;
          video_id: string;
          block_id: string | null;
          subject_entity_id: string | null;
          subject_text: string | null;
          action: string;
          object_text: string | null;
          object_entity_id: string | null;
          thought_signature: string | null;
          visual_cue_prediction: string | null;
          emotion: string | null;
          emotional_valence: EmotionalValence | null;
          emotion_intensity: number | null;
          shot_type: string | null;
          camera_movement: string | null;
          camera_angle: string | null;
          lighting: string | null;
          audio_texture: string | null;
          start_time_seconds: number;
          end_time_seconds: number;
          transcript_excerpt: string | null;
          search_keywords: string[];
          embedding: number[] | null;
          confidence: number;
          safety_score: number | null;
          copyright_flag: boolean;
          copyright_reason: string | null;
          brand_flag: boolean;
          brand_reason: string | null;
          is_user_verified: boolean;
          corrected_at: string | null;
          corrected_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          video_id: string;
          block_id?: string | null;
          subject_entity_id?: string | null;
          subject_text?: string | null;
          action: string;
          object_text?: string | null;
          object_entity_id?: string | null;
          thought_signature?: string | null;
          visual_cue_prediction?: string | null;
          emotion?: string | null;
          emotional_valence?: EmotionalValence | null;
          emotion_intensity?: number | null;
          shot_type?: string | null;
          camera_movement?: string | null;
          camera_angle?: string | null;
          lighting?: string | null;
          audio_texture?: string | null;
          start_time_seconds: number;
          end_time_seconds: number;
          transcript_excerpt?: string | null;
          search_keywords?: string[];
          embedding?: number[] | null;
          confidence?: number;
          safety_score?: number | null;
          copyright_flag?: boolean;
          copyright_reason?: string | null;
          brand_flag?: boolean;
          brand_reason?: string | null;
          is_user_verified?: boolean;
          corrected_at?: string | null;
          corrected_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          video_id?: string;
          block_id?: string | null;
          subject_entity_id?: string | null;
          subject_text?: string | null;
          action?: string;
          object_text?: string | null;
          object_entity_id?: string | null;
          thought_signature?: string | null;
          visual_cue_prediction?: string | null;
          emotion?: string | null;
          emotional_valence?: EmotionalValence | null;
          emotion_intensity?: number | null;
          shot_type?: string | null;
          camera_movement?: string | null;
          camera_angle?: string | null;
          lighting?: string | null;
          audio_texture?: string | null;
          start_time_seconds?: number;
          end_time_seconds?: number;
          transcript_excerpt?: string | null;
          search_keywords?: string[];
          embedding?: number[] | null;
          confidence?: number;
          safety_score?: number | null;
          copyright_flag?: boolean;
          copyright_reason?: string | null;
          brand_flag?: boolean;
          brand_reason?: string | null;
          is_user_verified?: boolean;
          corrected_at?: string | null;
          corrected_by?: string | null;
          created_at?: string;
        };
      };
      transcripts: {
        Row: {
          id: string;
          video_id: string;
          full_text: string;
          segments: Json;
          language: string;
          service_used: string;
          processing_duration_seconds: number | null;
          word_count: number | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          video_id: string;
          full_text: string;
          segments?: Json;
          language?: string;
          service_used?: string;
          processing_duration_seconds?: number | null;
          word_count?: number | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          video_id?: string;
          full_text?: string;
          segments?: Json;
          language?: string;
          service_used?: string;
          processing_duration_seconds?: number | null;
          word_count?: number | null;
          created_at?: string;
        };
      };
      upload_batches: {
        Row: {
          id: string;
          user_id: string;
          total_files: number;
          completed_files: number;
          failed_files: number;
          status: UploadBatchStatus;
          created_at: string;
          completed_at: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          total_files: number;
          completed_files?: number;
          failed_files?: number;
          status?: UploadBatchStatus;
          created_at?: string;
          completed_at?: string | null;
        };
        Update: {
          id?: string;
          user_id?: string;
          total_files?: number;
          completed_files?: number;
          failed_files?: number;
          status?: UploadBatchStatus;
          created_at?: string;
          completed_at?: string | null;
        };
      };
      upload_batch_items: {
        Row: {
          id: string;
          batch_id: string;
          video_id: string | null;
          original_filename: string;
          youtube_url: string | null;
          channel_id: string | null;
          publish_date: string | null;
          status: UploadBatchItemStatus;
          error_message: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          batch_id: string;
          video_id?: string | null;
          original_filename: string;
          youtube_url?: string | null;
          channel_id?: string | null;
          publish_date?: string | null;
          status?: UploadBatchItemStatus;
          error_message?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          batch_id?: string;
          video_id?: string | null;
          original_filename?: string;
          youtube_url?: string | null;
          channel_id?: string | null;
          publish_date?: string | null;
          status?: UploadBatchItemStatus;
          error_message?: string | null;
          created_at?: string;
        };
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      search_atoms: {
        Args: {
          query_embedding: number[];
          match_threshold?: number;
          match_count?: number;
          filter_user_id?: string | null;
        };
        Returns: {
          id: string;
          video_id: string;
          subject_text: string;
          action: string;
          object_text: string | null;
          thought_signature: string | null;
          emotion: string | null;
          start_time_seconds: number;
          end_time_seconds: number;
          similarity: number;
        }[];
      };
      get_video_stats: {
        Args: {
          p_user_id: string;
        };
        Returns: {
          total_videos: number;
          total_atoms: number;
          total_duration_hours: number;
          processing_count: number;
          ready_count: number;
        }[];
      };
      search_entities_by_name: {
        Args: {
          p_user_id: string;
          p_search_term: string;
          p_limit?: number;
        };
        Returns: {
          id: string;
          name: string;
          type: string;
          description: string | null;
          similarity: number;
        }[];
      };
    };
    Enums: {
      [_ in never]: never;
    };
  };
}

// Helper types for easier use
export type Tables<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Row'];
export type InsertTables<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Insert'];
export type UpdateTables<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Update'];

// Commonly used types
export type Entity = Tables<'entities'>;
export type Video = Tables<'videos'>;
export type VideoEntity = Tables<'video_entities'>;
export type NarrativeBlock = Tables<'narrative_blocks'>;
export type Atom = Tables<'atoms'>;
export type Transcript = Tables<'transcripts'>;
export type UploadBatch = Tables<'upload_batches'>;
export type UploadBatchItem = Tables<'upload_batch_items'>;
