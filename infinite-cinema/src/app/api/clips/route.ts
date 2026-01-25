/**
 * Saved Clips API
 *
 * GET /api/clips - List all saved clips
 * POST /api/clips - Save a new clip
 */

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import type { CreateClipRequest } from '@/lib/types/clips';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/clips?folder_id=<uuid>
 * List saved clips with optional folder filter
 */
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const folderId = searchParams.get('folder_id');

    let query = supabase
      .from('saved_clips')
      .select(`
        *,
        atom:atoms(
          action,
          start_time_seconds,
          end_time_seconds,
          emotion,
          transcript_excerpt,
          video_id,
          video:videos(
            title,
            youtube_url,
            supabase_proxy_path,
            s3_master_key
          )
        ),
        folder:clip_folders(
          name,
          color
        )
      `)
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (folderId) {
      query = query.eq('folder_id', folderId);
    }

    const { data, error } = await query;

    if (error) {
      throw error;
    }

    return NextResponse.json({
      success: true,
      clips: data || [],
    });
  } catch (error) {
    console.error('Get clips error:', error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Failed to fetch clips',
      },
      { status: 500 }
    );
  }
}

/**
 * POST /api/clips
 * Save a new clip
 */
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body: CreateClipRequest = await request.json();

    // Validate atom exists and belongs to user
    const { data: atom, error: atomError } = await supabase
      .from('atoms')
      .select('id, videos!inner(user_id)')
      .eq('id', body.atom_id)
      .eq('videos.user_id', user.id)
      .single();

    if (atomError || !atom) {
      return NextResponse.json(
        { error: 'Atom not found' },
        { status: 404 }
      );
    }

    // Validate folder if provided
    if (body.folder_id) {
      const { data: folder, error: folderError } = await supabase
        .from('clip_folders')
        .select('id')
        .eq('id', body.folder_id)
        .eq('user_id', user.id)
        .single();

      if (folderError || !folder) {
        return NextResponse.json(
          { error: 'Folder not found' },
          { status: 404 }
        );
      }
    }

    // Create saved clip
    const { data: clip, error: clipError } = await supabase
      .from('saved_clips')
      .insert({
        user_id: user.id,
        atom_id: body.atom_id,
        folder_id: body.folder_id || null,
        custom_start_seconds: body.custom_start_seconds || null,
        custom_end_seconds: body.custom_end_seconds || null,
        notes: body.notes || null,
        tags: body.tags || [],
        aspect_ratio: body.aspect_ratio || '16:9',
        include_captions: body.include_captions !== false,
      })
      .select()
      .single();

    if (clipError) {
      // Check for duplicate
      if (clipError.code === '23505') {
        return NextResponse.json(
          { error: 'Clip already saved' },
          { status: 409 }
        );
      }
      throw clipError;
    }

    return NextResponse.json({
      success: true,
      clip,
    });
  } catch (error) {
    console.error('Save clip error:', error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Failed to save clip',
      },
      { status: 500 }
    );
  }
}
