/**
 * Video Deletion API Route
 *
 * DELETE /api/videos/[id]/delete
 * Completely removes a video and all associated data from the system:
 * - S3 master video file
 * - Atoms (cascades to embeddings via DB constraints)
 * - Transcript
 * - Narrative blocks
 * - Video-entity relationships
 * - Saved clips referencing this video's atoms
 * - Video record itself
 */

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { DeleteObjectCommand, S3Client } from '@aws-sdk/client-s3';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Initialize S3 client
const s3Client = new S3Client({
  region: process.env.AWS_REGION || 'us-east-1',
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
  },
});

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const supabase = await createClient();

    // Check authentication
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const videoId = params.id;

    console.log(`[Delete Video] Starting deletion for video: ${videoId}`);

    // Verify ownership before deletion
    const { data: video, error: fetchError } = await supabase
      .from('videos')
      .select('id, title, user_id, s3_master_key')
      .eq('id', videoId)
      .single();

    if (fetchError || !video) {
      return NextResponse.json(
        { error: 'Video not found' },
        { status: 404 }
      );
    }

    if (video.user_id !== user.id) {
      return NextResponse.json(
        { error: 'Unauthorized - you do not own this video' },
        { status: 403 }
      );
    }

    console.log(`[Delete Video] Verified ownership for: ${video.title}`);

    // Delete all associated data in the correct order to respect foreign key constraints

    // 1. Get all atom IDs for this video first
    const { data: videoAtoms } = await supabase
      .from('atoms')
      .select('id')
      .eq('video_id', videoId);

    const atomIds = videoAtoms?.map(a => a.id) || [];

    // 2. Delete saved clips that reference these atoms
    if (atomIds.length > 0) {
      const { error: clipsError } = await supabase
        .from('saved_clips')
        .delete()
        .in('atom_id', atomIds);

      if (clipsError) {
        console.error('[Delete Video] Error deleting saved clips:', clipsError);
      } else {
        console.log('[Delete Video] Deleted saved clips');
      }
    }

    // 3. Delete atoms (this will cascade to atom_embeddings via ON DELETE CASCADE)
    const { error: atomsError, count: atomsCount } = await supabase
      .from('atoms')
      .delete()
      .eq('video_id', videoId);

    if (atomsError) {
      console.error('[Delete Video] Error deleting atoms:', atomsError);
      throw new Error(`Failed to delete atoms: ${atomsError.message}`);
    }
    console.log(`[Delete Video] Deleted ${atomsCount || 0} atoms (embeddings cascade-deleted)`);

    // 4. Delete narrative blocks
    const { error: blocksError, count: blocksCount } = await supabase
      .from('narrative_blocks')
      .delete()
      .eq('video_id', videoId);

    if (blocksError) {
      console.error('[Delete Video] Error deleting narrative blocks:', blocksError);
    } else {
      console.log(`[Delete Video] Deleted ${blocksCount || 0} narrative blocks`);
    }

    // 4. Delete transcript
    const { error: transcriptError } = await supabase
      .from('transcripts')
      .delete()
      .eq('video_id', videoId);

    if (transcriptError) {
      console.error('[Delete Video] Error deleting transcript:', transcriptError);
    } else {
      console.log('[Delete Video] Deleted transcript');
    }

    // 5. Delete video-entity relationships
    const { error: entitiesError, count: entitiesCount } = await supabase
      .from('video_entities')
      .delete()
      .eq('video_id', videoId);

    if (entitiesError) {
      console.error('[Delete Video] Error deleting video entities:', entitiesError);
    } else {
      console.log(`[Delete Video] Deleted ${entitiesCount || 0} video-entity relationships`);
    }

    // 6. Delete S3 master file
    let s3Deleted = false;
    if (video.s3_master_key) {
      try {
        const deleteCommand = new DeleteObjectCommand({
          Bucket: process.env.AWS_S3_BUCKET || '',
          Key: video.s3_master_key,
        });

        await s3Client.send(deleteCommand);
        console.log(`[Delete Video] Deleted S3 file: ${video.s3_master_key}`);
        s3Deleted = true;
      } catch (s3Error) {
        console.error('[Delete Video] Error deleting S3 file:', s3Error);
        // Don't throw - continue with database deletion even if S3 fails
      }
    }

    // 7. Finally, delete the video record itself
    const { error: videoError } = await supabase
      .from('videos')
      .delete()
      .eq('id', videoId);

    if (videoError) {
      console.error('[Delete Video] Error deleting video:', videoError);
      throw new Error(`Failed to delete video: ${videoError.message}`);
    }

    console.log(`[Delete Video] Successfully deleted video: ${video.title}`);

    return NextResponse.json({
      success: true,
      message: `Video "${video.title}" and all associated data deleted successfully`,
      deleted: {
        video: video.title,
        s3_file: s3Deleted,
        atoms: atomsCount || 0,
        narrative_blocks: blocksCount || 0,
        video_entities: entitiesCount || 0,
        transcript: true,
      },
    });
  } catch (error) {
    console.error('[Delete Video] API error:', error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Failed to delete video',
      },
      { status: 500 }
    );
  }
}
