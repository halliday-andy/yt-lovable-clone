/**
 * Clip Folders API
 *
 * GET /api/clips/folders - List all folders
 * POST /api/clips/folders - Create folder
 * PATCH /api/clips/folders/:id - Update folder
 * DELETE /api/clips/folders/:id - Delete folder
 */

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import type { CreateFolderRequest, UpdateFolderRequest } from '@/lib/types/clips';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/clips/folders
 */
export async function GET() {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data, error } = await supabase
      .from('clip_folders')
      .select('*, saved_clips(count)')
      .eq('user_id', user.id)
      .order('name');

    if (error) {
      throw error;
    }

    return NextResponse.json({
      success: true,
      folders: data || [],
    });
  } catch (error) {
    console.error('Get folders error:', error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Failed to fetch folders',
      },
      { status: 500 }
    );
  }
}

/**
 * POST /api/clips/folders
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

    const body: CreateFolderRequest = await request.json();

    if (!body.name?.trim()) {
      return NextResponse.json(
        { error: 'Folder name is required' },
        { status: 400 }
      );
    }

    const { data: folder, error } = await supabase
      .from('clip_folders')
      .insert({
        user_id: user.id,
        name: body.name.trim(),
        description: body.description || null,
        color: body.color || null,
      })
      .select()
      .single();

    if (error) {
      throw error;
    }

    return NextResponse.json({
      success: true,
      folder,
    });
  } catch (error) {
    console.error('Create folder error:', error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Failed to create folder',
      },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/clips/folders/:id
 */
export async function PATCH(request: NextRequest) {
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
    const folderId = searchParams.get('id');

    if (!folderId) {
      return NextResponse.json(
        { error: 'Folder ID is required' },
        { status: 400 }
      );
    }

    const body: UpdateFolderRequest = await request.json();

    const { data: folder, error } = await supabase
      .from('clip_folders')
      .update(body)
      .eq('id', folderId)
      .eq('user_id', user.id)
      .select()
      .single();

    if (error || !folder) {
      return NextResponse.json(
        { error: 'Folder not found or update failed' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      folder,
    });
  } catch (error) {
    console.error('Update folder error:', error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Failed to update folder',
      },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/clips/folders/:id
 */
export async function DELETE(request: NextRequest) {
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
    const folderId = searchParams.get('id');

    if (!folderId) {
      return NextResponse.json(
        { error: 'Folder ID is required' },
        { status: 400 }
      );
    }

    const { error } = await supabase
      .from('clip_folders')
      .delete()
      .eq('id', folderId)
      .eq('user_id', user.id);

    if (error) {
      return NextResponse.json(
        { error: 'Failed to delete folder' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Folder deleted',
    });
  } catch (error) {
    console.error('Delete folder error:', error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Failed to delete folder',
      },
      { status: 500 }
    );
  }
}
