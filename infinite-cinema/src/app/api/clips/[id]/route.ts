/**
 * Individual Clip API
 *
 * GET /api/clips/[id] - Get clip details
 * PATCH /api/clips/[id] - Update clip
 * DELETE /api/clips/[id] - Delete clip
 */

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import type { UpdateClipRequest } from '@/lib/types/clips';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface RouteParams {
  params: {
    id: string;
  };
}

/**
 * GET /api/clips/[id]
 */
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: clip, error } = await supabase
      .from('saved_clips')
      .select(`
        *,
        atom:atoms(*),
        folder:clip_folders(name, color)
      `)
      .eq('id', params.id)
      .eq('user_id', user.id)
      .single();

    if (error || !clip) {
      return NextResponse.json(
        { error: 'Clip not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      clip,
    });
  } catch (error) {
    console.error('Get clip error:', error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Failed to fetch clip',
      },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/clips/[id]
 */
export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body: UpdateClipRequest = await request.json();

    // Validate folder if provided
    if (body.folder_id !== undefined && body.folder_id !== null) {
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

    const { data: clip, error } = await supabase
      .from('saved_clips')
      .update(body)
      .eq('id', params.id)
      .eq('user_id', user.id)
      .select()
      .single();

    if (error || !clip) {
      return NextResponse.json(
        { error: 'Clip not found or update failed' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      clip,
    });
  } catch (error) {
    console.error('Update clip error:', error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Failed to update clip',
      },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/clips/[id]
 */
export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { error } = await supabase
      .from('saved_clips')
      .delete()
      .eq('id', params.id)
      .eq('user_id', user.id);

    if (error) {
      return NextResponse.json(
        { error: 'Failed to delete clip' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Clip deleted',
    });
  } catch (error) {
    console.error('Delete clip error:', error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Failed to delete clip',
      },
      { status: 500 }
    );
  }
}
