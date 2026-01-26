/**
 * Atom Transcript API
 *
 * GET /api/atoms/[id]/transcript - Get word-level transcript for an atom's time range
 */

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getWordsInTimeRange, groupWordsIntoChunks } from '@/lib/utils/transcript-words';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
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

    const atomId = params.id;

    // Fetch atom with video's transcript_json
    const { data: atom, error: atomError } = await supabase
      .from('atoms')
      .select(`
        id,
        start_time_seconds,
        end_time_seconds,
        transcript_excerpt,
        video_id,
        videos!inner(
          transcript_json
        )
      `)
      .eq('id', atomId)
      .single();

    if (atomError || !atom) {
      return NextResponse.json({ error: 'Atom not found' }, { status: 404 });
    }

    const video = (atom as any).videos;
    const transcriptJson = video?.transcript_json;

    // Get words within the atom's time range
    const words = getWordsInTimeRange(
      transcriptJson,
      atom.start_time_seconds,
      atom.end_time_seconds
    );

    // Group into caption chunks (4 words per chunk for natural display)
    const chunks = groupWordsIntoChunks(words, 4);

    // Adjust chunk times to be relative to clip start (0-based for the preview)
    // The preview video starts at 0, not at the atom's absolute time
    const BUFFER_BEFORE = 5; // Preview includes 5s before atom start
    const relativeChunks = chunks.map((chunk) => ({
      ...chunk,
      // Convert from absolute video time to preview-relative time
      // Preview time = absolute time - atom start + buffer
      start: chunk.start - atom.start_time_seconds + BUFFER_BEFORE,
      end: chunk.end - atom.start_time_seconds + BUFFER_BEFORE,
    }));

    return NextResponse.json({
      success: true,
      atomId,
      startTime: atom.start_time_seconds,
      endTime: atom.end_time_seconds,
      transcriptExcerpt: atom.transcript_excerpt,
      words: words.map((w) => ({
        ...w,
        // Also provide relative times for words
        relativeStart: w.start - atom.start_time_seconds + BUFFER_BEFORE,
        relativeEnd: w.end - atom.start_time_seconds + BUFFER_BEFORE,
      })),
      chunks: relativeChunks,
    });
  } catch (error: any) {
    console.error('[Atom Transcript API] Error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch transcript', details: error.message },
      { status: 500 }
    );
  }
}
