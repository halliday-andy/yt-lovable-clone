import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { runProcessingPipeline, isVideoReadyForProcessing, getProcessingProgress } from '@/lib/processing/pipeline';

export const runtime = 'nodejs';
export const maxDuration = 3600; // 1 hour max for processing

interface RouteParams {
  params: Promise<{ videoId: string }>;
}

/**
 * POST /api/process/[videoId]
 * Trigger video processing pipeline
 */
export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const { videoId } = await params;

    // Get authenticated user
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Verify video belongs to user
    const { data: video, error: videoError } = await supabase
      .from('videos')
      .select('user_id')
      .eq('id', videoId)
      .single();

    if (videoError || !video) {
      return NextResponse.json({ error: 'Video not found' }, { status: 404 });
    }

    if (video.user_id !== user.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    // Check if video is ready for processing
    const isReady = await isVideoReadyForProcessing(videoId);

    if (!isReady) {
      return NextResponse.json(
        { error: 'Video is not ready for processing. Ensure it has been uploaded successfully.' },
        { status: 400 }
      );
    }

    // Run processing pipeline
    console.log(`[API] Starting processing pipeline for video ${videoId}`);

    const result = await runProcessingPipeline(videoId, user.id);

    if (result.success) {
      return NextResponse.json({
        success: true,
        message: 'Video processing completed successfully',
        data: {
          videoId: result.videoId,
          atomsCreated: result.atomsCreated,
          processingTimeSeconds: result.processingTimeSeconds,
          steps: result.steps,
        },
      });
    } else {
      return NextResponse.json(
        {
          success: false,
          error: result.error,
          steps: result.steps,
        },
        { status: 500 }
      );
    }
  } catch (error) {
    console.error('[API] Processing error:', error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Processing failed',
      },
      { status: 500 }
    );
  }
}

/**
 * GET /api/process/[videoId]
 * Get current processing status
 */
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const { videoId } = await params;

    // Get authenticated user
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Verify video belongs to user
    const { data: video, error: videoError } = await supabase
      .from('videos')
      .select('user_id')
      .eq('id', videoId)
      .single();

    if (videoError || !video) {
      return NextResponse.json({ error: 'Video not found' }, { status: 404 });
    }

    if (video.user_id !== user.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    // Get processing progress
    const progress = await getProcessingProgress(videoId);

    return NextResponse.json({
      success: true,
      data: progress,
    });
  } catch (error) {
    console.error('[API] Status check error:', error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Status check failed',
      },
      { status: 500 }
    );
  }
}
