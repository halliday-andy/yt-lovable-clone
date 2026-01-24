/**
 * Simple Search API Route - Keyword-based fallback
 *
 * POST /api/search-simple
 * Searches atoms by keywords without vector embeddings
 * Use this until the vector search function is installed
 */

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface SearchRequest {
  query: string;
  limit?: number;
}

export async function POST(request: NextRequest) {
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

    const body: SearchRequest = await request.json();
    const { query, limit = 20 } = body;

    if (!query) {
      return NextResponse.json(
        { error: 'Query is required' },
        { status: 400 }
      );
    }

    // Extract keywords from query
    const keywords = query
      .toLowerCase()
      .split(/\s+/)
      .filter(word => word.length > 2);

    console.log('[Simple Search] Query:', query);
    console.log('[Simple Search] Keywords:', keywords);

    // Search by keyword overlap
    const { data: atoms, error } = await supabase
      .from('atoms')
      .select(`
        id,
        video_id,
        block_id,
        subject_entity_id,
        subject_text,
        object_entity_id,
        object_text,
        action,
        thought_signature,
        visual_cue_prediction,
        emotion,
        emotional_valence,
        emotion_intensity,
        shot_type,
        camera_movement,
        camera_angle,
        lighting,
        audio_texture,
        start_time_seconds,
        end_time_seconds,
        transcript_excerpt,
        search_keywords,
        safety_score,
        copyright_flag,
        copyright_reason,
        brand_flag,
        brand_reason,
        confidence,
        is_user_verified,
        videos!inner (
          id,
          title,
          channel_id,
          publish_date,
          user_id
        )
      `)
      .overlaps('search_keywords', keywords)
      .eq('videos.user_id', user.id)
      .limit(limit);

    if (error) {
      console.error('[Simple Search] Error:', error);
      throw new Error(`Search failed: ${error.message}`);
    }

    console.log('[Simple Search] Found:', atoms?.length || 0, 'atoms');

    // Calculate simple relevance score based on keyword matches
    const results = (atoms || []).map((atom: any) => {
      const matchCount = keywords.filter(kw =>
        atom.search_keywords.some((sk: string) => sk.toLowerCase().includes(kw))
      ).length;

      return {
        ...atom,
        video: atom.videos,
        similarity: matchCount / keywords.length, // Simple relevance score
      };
    }).sort((a, b) => b.similarity - a.similarity);

    return NextResponse.json({
      success: true,
      results,
      total: results.length,
      query,
      mode: 'keyword',
      message: 'Using keyword search (vector search not available)',
    });
  } catch (error) {
    console.error('Simple search API error:', error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Search failed',
      },
      { status: 500 }
    );
  }
}
