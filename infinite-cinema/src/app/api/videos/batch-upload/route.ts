import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';

interface BatchUploadRequest {
  totalFiles: number;
}

/**
 * POST /api/videos/batch-upload
 * Create a batch upload record to track bulk upload progress
 */
export async function POST(request: NextRequest) {
  try {
    // Get authenticated user
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Parse request body
    const body = (await request.json()) as BatchUploadRequest;

    if (!body.totalFiles || body.totalFiles < 1) {
      return NextResponse.json(
        { error: 'Invalid total files count' },
        { status: 400 }
      );
    }

    if (body.totalFiles > 50) {
      return NextResponse.json(
        { error: 'Maximum 50 files per batch' },
        { status: 400 }
      );
    }

    // Create batch record
    const { data: batch, error: batchError } = await supabase
      .from('upload_batches')
      .insert({
        user_id: user.id,
        total_files: body.totalFiles,
        status: 'IN_PROGRESS',
      })
      .select()
      .single();

    if (batchError || !batch) {
      console.error('Failed to create batch:', batchError);
      return NextResponse.json(
        { error: 'Failed to create batch record' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      batchId: batch.id,
      data: batch,
    });
  } catch (error) {
    console.error('Unexpected error:', error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : 'An unexpected error occurred',
      },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/videos/batch-upload?id={batchId}
 * Update batch upload status
 */
export async function PATCH(request: NextRequest) {
  try {
    // Get authenticated user
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get batch ID from query params
    const { searchParams } = new URL(request.url);
    const batchId = searchParams.get('id');

    if (!batchId) {
      return NextResponse.json({ error: 'Batch ID required' }, { status: 400 });
    }

    // Parse request body
    const body = (await request.json()) as {
      completed_files?: number;
      failed_files?: number;
      status?: 'IN_PROGRESS' | 'COMPLETED' | 'COMPLETED_WITH_ERRORS' | 'FAILED';
    };

    // Update batch record
    const { data: batch, error: updateError } = await supabase
      .from('upload_batches')
      .update({
        ...body,
        ...(body.status === 'COMPLETED' ||
        body.status === 'COMPLETED_WITH_ERRORS' ||
        body.status === 'FAILED'
          ? { completed_at: new Date().toISOString() }
          : {}),
      })
      .eq('id', batchId)
      .eq('user_id', user.id)
      .select()
      .single();

    if (updateError || !batch) {
      console.error('Failed to update batch:', updateError);
      return NextResponse.json(
        { error: 'Failed to update batch record' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      data: batch,
    });
  } catch (error) {
    console.error('Unexpected error:', error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : 'An unexpected error occurred',
      },
      { status: 500 }
    );
  }
}
