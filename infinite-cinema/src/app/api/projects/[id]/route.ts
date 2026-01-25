/**
 * Individual Project API
 *
 * GET /api/projects/[id] - Get project with clips
 * PATCH /api/projects/[id] - Update project metadata
 * DELETE /api/projects/[id] - Delete project and all clips
 */

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import type { UpdateProjectRequest } from '@/lib/types/projects';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/projects/[id]
 * Get project with all clips and details
 */
export async function GET(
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

    // Get project
    const { data: project, error: projectError } = await supabase
      .from('projects')
      .select('*')
      .eq('id', params.id)
      .eq('user_id', user.id)
      .single();

    if (projectError || !project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    // Get project clips with atom details
    const { data: clips, error: clipsError } = await supabase
      .from('project_clips')
      .select(`
        *,
        atom:atoms(
          id,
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
        )
      `)
      .eq('project_id', params.id)
      .order('sort_order', { ascending: true });

    if (clipsError) {
      throw clipsError;
    }

    return NextResponse.json({
      success: true,
      project: {
        ...project,
        clips: clips || [],
      },
    });
  } catch (error) {
    console.error('Get project error:', error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Failed to fetch project',
      },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/projects/[id]
 * Update project metadata
 */
export async function PATCH(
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

    const body: UpdateProjectRequest = await request.json();

    const { data: project, error } = await supabase
      .from('projects')
      .update({
        name: body.name,
        description: body.description,
      })
      .eq('id', params.id)
      .eq('user_id', user.id)
      .select()
      .single();

    if (error || !project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      project,
    });
  } catch (error) {
    console.error('Update project error:', error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Failed to update project',
      },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/projects/[id]
 * Delete project and all associated clips
 */
export async function DELETE(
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

    // Delete project (cascade will handle project_clips)
    const { error } = await supabase
      .from('projects')
      .delete()
      .eq('id', params.id)
      .eq('user_id', user.id);

    if (error) {
      throw error;
    }

    return NextResponse.json({
      success: true,
      message: 'Project deleted successfully',
    });
  } catch (error) {
    console.error('Delete project error:', error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Failed to delete project',
      },
      { status: 500 }
    );
  }
}
