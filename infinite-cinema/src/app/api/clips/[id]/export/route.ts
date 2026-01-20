/**
 * Clip Export API
 *
 * POST /api/clips/[id]/export
 * Triggers conform + export of a clip
 */

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { conformClip } from '@/lib/conform/engine';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface RouteParams {
  params: {
    id: string;
  };
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Fetch clip with full details
    const { data: clip, error: clipError } = await supabase
      .from('saved_clips')
      .select(`
        *,
        atom:atoms(
          start_time_seconds,
          end_time_seconds,
          transcript_excerpt,
          video_id
        ),
        video:atoms(
          videos(
            s3_master_key,
            master_url,
            proxy_url
          )
        )
      `)
      .eq('id', params.id)
      .eq('user_id', user.id)
      .single();

    if (clipError || !clip) {
      return NextResponse.json(
        { error: 'Clip not found' },
        { status: 404 }
      );
    }

    // Get S3 master key and URLs
    const s3MasterKey = clip.video?.videos?.s3_master_key;
    const masterUrl = clip.video?.videos?.master_url || clip.video?.videos?.proxy_url;

    if (!s3MasterKey || !masterUrl) {
      return NextResponse.json(
        { error: 'Video file not available' },
        { status: 404 }
      );
    }

    // Use custom trim times or atom defaults
    const startTime = clip.custom_start_seconds ?? clip.atom?.start_time_seconds ?? 0;
    const endTime = clip.custom_end_seconds ?? clip.atom?.end_time_seconds ?? 0;

    // Trigger conform process
    const result = await conformClip({
      s3MasterKey,
      userId: user.id,
      masterUrl,
      startTime,
      endTime,
      aspectRatio: clip.aspect_ratio,
      includeCaptions: clip.include_captions,
      captionText: clip.atom?.transcript_excerpt || undefined,
    });

    return NextResponse.json({
      success: true,
      downloadUrl: result.outputUrl,
      duration: result.duration,
      fileSize: result.fileSize,
    });
  } catch (error) {
    console.error('Export error:', error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Export failed',
      },
      { status: 500 }
    );
  }
}
