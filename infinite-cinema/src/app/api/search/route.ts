/**
 * Search API Route
 *
 * POST /api/search
 * Performs semantic search on atoms with optional filters
 */

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import {
  searchAtoms,
  hybridSearch,
  searchByEntity,
  type SearchFilters,
  type SearchOptions,
} from '@/lib/search/vector-search';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface SearchRequest {
  query?: string;
  entityId?: string;
  filters?: SearchFilters;
  options?: SearchOptions;
  mode?: 'vector' | 'hybrid'; // Default: hybrid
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
    const {
      query,
      entityId,
      filters = {},
      options = {},
      mode = 'hybrid',
    } = body;

    // Validate input
    if (!query && !entityId) {
      return NextResponse.json(
        { error: 'Either query or entityId is required' },
        { status: 400 }
      );
    }

    let results;

    // Entity-based search
    if (entityId) {
      results = await searchByEntity(entityId, user.id, options);
    }
    // Text query search
    else if (query) {
      if (mode === 'vector') {
        results = await searchAtoms(query, user.id, filters, options);
      } else {
        results = await hybridSearch(query, user.id, filters, options);
      }
    }

    return NextResponse.json({
      success: true,
      ...results,
      query,
      entityId,
      filters,
      mode,
    });
  } catch (error) {
    console.error('Search API error:', error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Search failed',
      },
      { status: 500 }
    );
  }
}

/**
 * GET /api/search/similar/:atomId
 * Find similar atoms
 */
export async function GET(request: NextRequest) {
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

    const { searchParams } = new URL(request.url);
    const atomId = searchParams.get('atomId');
    const limit = parseInt(searchParams.get('limit') || '10');

    if (!atomId) {
      return NextResponse.json(
        { error: 'atomId is required' },
        { status: 400 }
      );
    }

    const { getSimilarAtoms } = await import('@/lib/search/vector-search');
    const results = await getSimilarAtoms(atomId, user.id, limit);

    return NextResponse.json({
      success: true,
      results,
      atomId,
    });
  } catch (error) {
    console.error('Similar search API error:', error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Similar search failed',
      },
      { status: 500 }
    );
  }
}
