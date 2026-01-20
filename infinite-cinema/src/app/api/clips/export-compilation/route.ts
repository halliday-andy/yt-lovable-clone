import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { conformMultipleClips } from '@/lib/conform/engine';

interface ClipSettings {
  clipId: string;
  startTime: number;
  endTime: number;
  aspectRatio: '16:9' | '9:16' | '1:1';
  includeCaptions: boolean;
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { clips } = body as { clips: ClipSettings[] };

    if (!clips || clips.length === 0) {
      return NextResponse.json({ error: 'No clips provided' }, { status: 400 });
    }

    // Fetch full clip data
    const clipIds = clips.map(c => c.clipId);
    const { data: clipData, error: fetchError } = await supabase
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
      .in('id', clipIds)
      .eq('user_id', user.id);

    if (fetchError || !clipData) {
      return NextResponse.json(
        { error: 'Failed to fetch clips' },
        { status: 500 }
      );
    }

    // Build conform requests in the order specified by clips array
    const conformRequests = clips.map(settings => {
      const clip = clipData.find(c => c.id === settings.clipId);

      if (!clip?.video?.videos?.s3_master_key) {
        throw new Error(`Missing S3 key for clip ${settings.clipId}`);
      }

      return {
        s3MasterKey: clip.video.videos.s3_master_key,
        userId: user.id,
        masterUrl: clip.video.videos.master_url || clip.video.videos.proxy_url || '',
        startTime: settings.startTime,
        endTime: settings.endTime,
        aspectRatio: settings.aspectRatio,
        includeCaptions: settings.includeCaptions,
        captionText: settings.includeCaptions ? clip.atom?.transcript_excerpt : undefined,
      };
    });

    // Conform all clips into compilation
    const result = await conformMultipleClips(conformRequests);

    return NextResponse.json({
      success: true,
      downloadUrl: result.outputUrl,
      duration: result.duration,
      fileSize: result.fileSize,
    });
  } catch (error) {
    console.error('Compilation export error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Export failed' },
      { status: 500 }
    );
  }
}
