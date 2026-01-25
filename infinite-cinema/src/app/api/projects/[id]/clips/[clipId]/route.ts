/**
 * Individual Project Clip API
 *
 * PATCH /api/projects/[id]/clips/[clipId] - Update clip settings
 * DELETE /api/projects/[id]/clips/[clipId] - Remove clip from project
 */

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import type { UpdateProjectClipRequest } from '@/lib/types/projects';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * PATCH /api/projects/[id]/clips/[clipId]
 * Update clip settings (trim, order, aspect ratio, etc)
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string; clipId: string } }
) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Verify project belongs to user
    const { data: project, error: projectError } = await supabase
      .from('projects')
      .select('id')
      .eq('id', params.id)
      .eq('user_id', user.id)
      .single();

    if (projectError || !project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    const body: UpdateProjectClipRequest = await request.json();

    const { data: clip, error } = await supabase
      .from('project_clips')
      .update({
        sort_order: body.sort_order,
        trim_start_seconds: body.trim_start_seconds,
        trim_end_seconds: body.trim_end_seconds,
        aspect_ratio: body.aspect_ratio,
        crop_offset_x: body.crop_offset_x,
        crop_offset_y: body.crop_offset_y,
        transition_type: body.transition_type,
        transition_duration: body.transition_duration,
      })
      .eq('id', params.clipId)
      .eq('project_id', params.id)
      .select()
      .single();

    if (error || !clip) {
      return NextResponse.json({ error: 'Clip not found' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      clip,
    });
  } catch (error) {
    console.error('Update project clip error:', error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Failed to update clip',
      },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/projects/[id]/clips/[clipId]
 * Remove clip from project
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string; clipId: string } }
) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Verify project belongs to user
    const { data: project, error: projectError } = await supabase
      .from('projects')
      .select('id')
      .eq('id', params.id)
      .eq('user_id', user.id)
      .single();

    if (projectError || !project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    // Delete clip
    const { error } = await supabase
      .from('project_clips')
      .delete()
      .eq('id', params.clipId)
      .eq('project_id', params.id);

    if (error) {
      throw error;
    }

    return NextResponse.json({
      success: true,
      message: 'Clip removed from project',
    });
  } catch (error) {
    console.error('Delete project clip error:', error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Failed to remove clip',
      },
      { status: 500 }
    );
  }
}
