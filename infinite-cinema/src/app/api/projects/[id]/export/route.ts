import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { exportProject, exportProjectBatch } from '@/lib/processing/video-export';
import { join, basename } from 'path';
import { promises as fs } from 'fs';
import type { AspectRatio } from '@/lib/types/projects';
import type { CaptionMode, CaptionStyle } from '@/components/project/CaptionControls';

// Helper to convert local file path to download URL
function getDownloadUrl(filePath: string): string {
  const filename = basename(filePath);
  return `/api/exports/${filename}`;
}

interface ExportRequest {
  aspect_ratio?: AspectRatio;
  caption_mode?: CaptionMode;
  caption_style?: CaptionStyle;
  export_all_formats?: boolean;
}

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const supabase = await createClient();

    // Verify authentication
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const projectId = params.id;
    const body: ExportRequest = await request.json();

    const aspectRatio = body.aspect_ratio || '16:9';
    const captionMode = body.caption_mode || 'none';
    const captionStyle = body.caption_style || 'clean';
    const exportAllFormats = body.export_all_formats || false;

    // Fetch project with clips (including crop offsets for face-aware cropping)
    const { data: project, error: projectError } = await supabase
      .from('projects')
      .select(`
        id,
        name,
        clips:project_clips(
          id,
          sort_order,
          trim_start_seconds,
          trim_end_seconds,
          crop_offset_x,
          crop_offset_y,
          atom:atoms(
            id,
            start_time_seconds,
            end_time_seconds,
            transcript_excerpt,
            video:videos(
              s3_master_key
            )
          )
        )
      `)
      .eq('id', projectId)
      .eq('user_id', user.id)
      .single();

    if (projectError || !project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    // Sort clips by order
    const sortedClips = (project.clips || [])
      .sort((a: any, b: any) => a.sort_order - b.sort_order)
      .filter((clip: any) => clip.atom && clip.atom.video);

    if (sortedClips.length === 0) {
      return NextResponse.json({ error: 'No clips in project' }, { status: 400 });
    }

    // Convert to ClipSegment format (including face-aware crop offsets)
    const clipSegments = sortedClips.map((clip: any) => ({
      s3_key: clip.atom.video.s3_master_key,
      start_time: clip.atom.start_time_seconds,
      end_time: clip.atom.end_time_seconds,
      trim_start: clip.trim_start_seconds,
      trim_end: clip.trim_end_seconds,
      transcript_excerpt: clip.atom.transcript_excerpt,
      crop_offset_x: clip.crop_offset_x ?? 0,
      crop_offset_y: clip.crop_offset_y ?? 0,
    }));

    // Create output directory
    const outputDir = join(process.cwd(), 'tmp', 'exports', user.id);
    await fs.mkdir(outputDir, { recursive: true });

    const sanitizedName = project.name.replace(/[^a-z0-9]/gi, '_').toLowerCase();
    const timestamp = Date.now();

    if (exportAllFormats) {
      // Batch export all 3 formats
      const baseOutputPath = join(outputDir, `${sanitizedName}_${timestamp}.mp4`);

      console.log('[Export API] Starting batch export for all formats...');
      const outputs = await exportProjectBatch(
        clipSegments,
        captionMode,
        captionStyle,
        baseOutputPath
      );

      // Return download URLs for each format
      return NextResponse.json({
        success: true,
        exports: {
          '16:9': {
            path: outputs['16:9'],
            downloadUrl: getDownloadUrl(outputs['16:9']),
            filename: basename(outputs['16:9']),
          },
          '9:16': {
            path: outputs['9:16'],
            downloadUrl: getDownloadUrl(outputs['9:16']),
            filename: basename(outputs['9:16']),
          },
          '1:1': {
            path: outputs['1:1'],
            downloadUrl: getDownloadUrl(outputs['1:1']),
            filename: basename(outputs['1:1']),
          },
        },
        message: 'All formats exported successfully',
      });
    } else {
      // Single format export
      const outputPath = join(outputDir, `${sanitizedName}_${aspectRatio.replace(':', 'x')}_${timestamp}.mp4`);

      console.log('[Export API] Starting export:', aspectRatio);
      await exportProject({
        clips: clipSegments,
        aspectRatio,
        captionMode,
        captionStyle,
        outputPath,
      });

      // Return download URL
      const filename = basename(outputPath);
      return NextResponse.json({
        success: true,
        output: {
          path: outputPath,
          downloadUrl: getDownloadUrl(outputPath),
          filename,
        },
        message: 'Export completed successfully',
      });
    }
  } catch (error: any) {
    console.error('[Export API] Error:', error);
    return NextResponse.json(
      { error: 'Export failed', details: error.message },
      { status: 500 }
    );
  }
}
