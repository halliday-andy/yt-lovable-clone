/**
 * Search Suggestions API Route
 *
 * GET /api/search/suggestions?q=<query>
 * Returns autocomplete suggestions based on:
 * - Entity names (from Cast List)
 * - Recent searches
 * - Popular emotion keywords
 */

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Common emotion and action suggestions
const EMOTION_SUGGESTIONS = [
  'funny moment',
  'emotional moment',
  'happy celebration',
  'sad goodbye',
  'angry reaction',
  'surprised reaction',
  'disgusted face',
  'joyful laughter',
  'heartwarming moment',
  'tense confrontation',
];

const ACTION_SUGGESTIONS = [
  'eating',
  'laughing',
  'crying',
  'talking',
  'walking',
  'dancing',
  'cooking',
  'reacting',
  'celebrating',
  'arguing',
];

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
    const query = searchParams.get('q')?.toLowerCase() || '';

    if (!query) {
      // Return default suggestions when no query
      return NextResponse.json({
        suggestions: EMOTION_SUGGESTIONS.slice(0, 5),
        entities: [],
        emotions: [],
        actions: [],
      });
    }

    // Fetch matching entities
    const { data: entities } = await supabase
      .from('entities')
      .select('id, name, type')
      .eq('user_id', user.id)
      .or(`name.ilike.%${query}%,aliases.cs.{${query}}`)
      .limit(5);

    // Filter emotion suggestions
    const matchingEmotions = EMOTION_SUGGESTIONS.filter((emotion) =>
      emotion.toLowerCase().includes(query)
    ).slice(0, 5);

    // Filter action suggestions
    const matchingActions = ACTION_SUGGESTIONS.filter((action) =>
      action.toLowerCase().includes(query)
    ).slice(0, 5);

    // Combine all suggestions
    const entitySuggestions = (entities || []).map((e) => ({
      type: 'entity' as const,
      text: e.name,
      subtext: e.type.toLowerCase(),
      id: e.id,
    }));

    const emotionSuggestions = matchingEmotions.map((emotion) => ({
      type: 'emotion' as const,
      text: emotion,
      subtext: 'emotion',
    }));

    const actionSuggestions = matchingActions.map((action) => ({
      type: 'action' as const,
      text: action,
      subtext: 'action',
    }));

    // Combine and limit total suggestions
    const allSuggestions = [
      ...entitySuggestions,
      ...emotionSuggestions,
      ...actionSuggestions,
    ].slice(0, 10);

    return NextResponse.json({
      query,
      suggestions: allSuggestions,
    });
  } catch (error) {
    console.error('Suggestions API error:', error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Failed to fetch suggestions',
      },
      { status: 500 }
    );
  }
}
