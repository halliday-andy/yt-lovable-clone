import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { generatePreview, getPreviewPath, previewExists } from '@/lib/processing/preview-extractor';
import { createReadStream, statSync } from 'fs';

export async function GET(
  request: NextRequest,
  { params }: { params: { atomId: string } }
) {
  try {
    const supabase = await createClient();

    // Verify authentication
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const atomId = params.atomId;

    // Fetch atom with video details
    const { data: atom, error: atomError } = await supabase
      .from('atoms')
      .select(`
        id,
        start_time_seconds,
        end_time_seconds,
        video_id,
        videos!inner(
          s3_master_key
        )
      `)
      .eq('id', atomId)
      .single();

    if (atomError || !atom) {
      return NextResponse.json({ error: 'Atom not found' }, { status: 404 });
    }

    const video = (atom as any).videos;
    if (!video?.s3_master_key) {
      return NextResponse.json({ error: 'Video not found' }, { status: 404 });
    }

    // Generate or retrieve cached preview
    let previewPath: string;

    if (await previewExists(atomId)) {
      console.log('[Preview API] Using cached preview for atom:', atomId);
      previewPath = getPreviewPath(atomId);
    } else {
      console.log('[Preview API] Generating new preview for atom:', atomId);
      previewPath = await generatePreview({
        atomId,
        s3MasterKey: video.s3_master_key,
        startTime: atom.start_time_seconds,
        endTime: atom.end_time_seconds,
      });
    }

    // Stream the preview file
    const stat = statSync(previewPath);
    const fileSize = stat.size;
    const range = request.headers.get('range');

    if (range) {
      // Handle range request for seeking
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
      const chunkSize = end - start + 1;

      const stream = createReadStream(previewPath, { start, end });

      return new NextResponse(stream as any, {
        status: 206,
        headers: {
          'Content-Range': `bytes ${start}-${end}/${fileSize}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': chunkSize.toString(),
          'Content-Type': 'video/mp4',
        },
      });
    } else {
      // Full file request
      const stream = createReadStream(previewPath);

      return new NextResponse(stream as any, {
        status: 200,
        headers: {
          'Content-Length': fileSize.toString(),
          'Content-Type': 'video/mp4',
          'Accept-Ranges': 'bytes',
        },
      });
    }
  } catch (error: any) {
    console.error('[Preview API] Error:', error);
    return NextResponse.json(
      { error: 'Preview generation failed', details: error.message },
      { status: 500 }
    );
  }
}
