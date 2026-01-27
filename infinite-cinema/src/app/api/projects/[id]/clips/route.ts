/**
 * Project Clips API
 *
 * POST /api/projects/[id]/clips - Add clip to project
 * PATCH /api/projects/[id]/clips/[clipId] - Update clip (trim, order, etc)
 * DELETE /api/projects/[id]/clips/[clipId] - Remove clip from project
 */

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import type { AddClipToProjectRequest } from '@/lib/types/projects';
import { runFaceTrackingForClip } from '@/lib/processing/clip-face-tracking';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * POST /api/projects/[id]/clips
 * Add a clip to the project
 */
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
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

    const body: AddClipToProjectRequest = await request.json();

    // Verify atom exists
    const { data: atom, error: atomError } = await supabase
      .from('atoms')
      .select('id')
      .eq('id', body.atom_id)
      .single();

    if (atomError || !atom) {
      return NextResponse.json({ error: 'Atom not found' }, { status: 404 });
    }

    // Get current max sort_order if not provided
    let sortOrder = body.sort_order;
    if (sortOrder === undefined) {
      const { data: maxClip } = await supabase
        .from('project_clips')
        .select('sort_order')
        .eq('project_id', params.id)
        .order('sort_order', { ascending: false })
        .limit(1)
        .single();

      sortOrder = maxClip ? maxClip.sort_order + 1 : 0;
    }

    // Add clip to project
    const { data: clip, error: clipError } = await supabase
      .from('project_clips')
      .insert({
        project_id: params.id,
        atom_id: body.atom_id,
        sort_order: sortOrder,
      })
      .select()
      .single();

    if (clipError) {
      throw clipError;
    }

    // Trigger face tracking asynchronously (don't await - fire and forget)
    // This updates the clip with crop offsets in the background
    runFaceTrackingForClip(clip.id, body.atom_id).catch((err) => {
      console.error('[Face Tracking] Background analysis failed:', err);
    });

    return NextResponse.json({
      success: true,
      clip,
    });
  } catch (error) {
    console.error('Add clip to project error:', error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Failed to add clip',
      },
      { status: 500 }
    );
  }
}
