import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { uploadMasterBufferToS3 } from '@/lib/storage/master-storage';
import { enqueueVideoProcessing } from '@/lib/queue/video-processing-queue';

export const runtime = 'nodejs';
export const maxDuration = 300; // 5 minutes max for upload

interface VideoMetadata {
  youtube_url: string;
  youtube_channel_id: string;
  publish_date: string;
  title: string;
  description?: string;
}

/**
 * POST /api/videos/upload
 * Handles video file upload and creates database record
 */
export async function POST(request: NextRequest) {
  try {
    // Get authenticated user
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Parse form data
    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const metadataString = formData.get('metadata') as string | null;

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    if (!metadataString) {
      return NextResponse.json({ error: 'No metadata provided' }, { status: 400 });
    }

    // Parse metadata
    let metadata: VideoMetadata;
    try {
      metadata = JSON.parse(metadataString);
    } catch {
      return NextResponse.json({ error: 'Invalid metadata format' }, { status: 400 });
    }

    // Validate required fields
    if (
      !metadata.youtube_url ||
      !metadata.youtube_channel_id ||
      !metadata.publish_date ||
      !metadata.title
    ) {
      return NextResponse.json(
        { error: 'Missing required metadata fields' },
        { status: 400 }
      );
    }

    // Validate file type
    if (!file.type.includes('video/mp4')) {
      return NextResponse.json({ error: 'Only MP4 files are supported' }, { status: 400 });
    }

    // Create video record in database first (to get UUID)
    const { data: videoRecord, error: dbError } = await supabase
      .from('videos')
      .insert({
        user_id: user.id,
        title: metadata.title,
        description: metadata.description || null,
        youtube_url: metadata.youtube_url,
        channel_id: metadata.youtube_channel_id,
        publish_date: metadata.publish_date,
        s3_master_key: '', // Will be updated after upload
        file_size_bytes: file.size,
        status: 'UPLOADED',
      })
      .select()
      .single();

    if (dbError || !videoRecord) {
      console.error('Database error:', dbError);
      return NextResponse.json(
        { error: 'Failed to create video record' },
        { status: 500 }
      );
    }

    // Upload file to S3 for master storage
    try {
      // Convert file to buffer
      const arrayBuffer = await file.arrayBuffer();
      const fileBuffer = Buffer.from(arrayBuffer);

      // Upload to S3 Glacier Instant Retrieval
      const s3Result = await uploadMasterBufferToS3(videoRecord.id, user.id, fileBuffer, {
        original_filename: file.name,
        title: metadata.title,
        youtube_url: metadata.youtube_url,
      });

      // Update video record with S3 path
      // Note: Proxy will be generated later during processing pipeline
      const { error: updateError } = await supabase
        .from('videos')
        .update({
          s3_master_key: s3Result.s3Key, // S3 path for master
          // supabase_proxy_path will be set during proxy generation in processing pipeline
        })
        .eq('id', videoRecord.id);

      if (updateError) {
        console.error('Failed to update video record:', updateError);
        // Note: File is uploaded but DB update failed - should be cleaned up
        return NextResponse.json(
          { error: 'Failed to update video record after upload' },
          { status: 500 }
        );
      }

      // Enqueue video processing job
      // Processing happens in background worker (no HTTP timeout issues)
      await enqueueVideoProcessing({
        videoId: videoRecord.id,
        userId: user.id,
        s3MasterKey: s3Result.s3Key,
      });

      console.log(`✓ Video uploaded and queued for processing: ${videoRecord.id}`);

      // Return success response immediately
      // User doesn't wait for processing to complete
      return NextResponse.json({
        success: true,
        videoId: videoRecord.id,
        message: 'Video uploaded successfully and queued for processing',
        data: {
          id: videoRecord.id,
          title: videoRecord.title,
          status: videoRecord.status,
          uploadedAt: videoRecord.created_at,
        },
      });
    } catch (uploadError) {
      // Upload failed - clean up database record
      await supabase.from('videos').delete().eq('id', videoRecord.id);

      console.error('Upload error:', uploadError);
      return NextResponse.json(
        {
          error:
            uploadError instanceof Error
              ? uploadError.message
              : 'Failed to upload video file',
        },
        { status: 500 }
      );
    }
  } catch (error) {
    console.error('Unexpected error:', error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : 'An unexpected error occurred',
      },
      { status: 500 }
    );
  }
}
