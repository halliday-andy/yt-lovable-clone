/**
 * Search Query Expansion
 *
 * Uses Gemini to expand search queries with synonyms, related terms,
 * and suggested filters for better semantic matching.
 */

import { analyzeWithGemini } from '@/lib/ai/gemini';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const PROMPT_SEARCH_EXPANSION = `
SYSTEM: You are a search query optimizer for a video archive.

TASK: Expand this user search query into related terms and concepts for better matching.

USER QUERY: "{user_query}"

AVAILABLE ENTITY TYPES: PERSON, LOCATION, OBJECT, CONCEPT
KNOWN ENTITIES IN SYSTEM: {entity_names}

OUTPUT SCHEMA (JSON):
{
  "original_query": "funny moment eating weird food",
  "expanded_terms": [
    "humor", "comedy", "laughing", "amusing",
    "eating", "trying", "tasting", "consuming",
    "unusual food", "strange food", "exotic food", "unfamiliar food"
  ],
  "emotion_filters": ["joy", "amusement", "disgust", "surprise"],
  "action_filters": ["eating", "trying", "hesitating", "reacting"],
  "entity_matches": ["Kara", "Nate"],
  "search_strategy": "semantic_with_emotion_boost"
}

GUIDELINES:
- Include synonyms and related concepts
- Consider what emotions would be present in matching clips
- Match against known entity names if relevant
- Suggest which emotions/actions to boost in results
`;

export interface QueryExpansion {
  original_query: string;
  expanded_terms: string[];
  emotion_filters: string[];
  action_filters: string[];
  entity_matches: string[];
  search_strategy: 'semantic_only' | 'semantic_with_emotion_boost' | 'entity_focused' | 'action_focused';
}

/**
 * Fetches all entity names from the database for query matching
 */
async function getKnownEntities(userId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from('entities')
    .select('name')
    .eq('user_id', userId);

  if (error) {
    console.error('Error fetching entities:', error);
    return [];
  }

  return (data || []).map(e => e.name);
}

/**
 * Expands a user search query using Gemini
 * Returns expanded terms, emotion filters, and entity matches
 */
export async function expandSearchQuery(
  query: string,
  userId: string
): Promise<QueryExpansion> {
  // Get known entities for matching
  const entityNames = await getKnownEntities(userId);
  const entityNamesList = entityNames.length > 0
    ? entityNames.join(', ')
    : 'No entities yet';

  // Build the prompt
  const prompt = PROMPT_SEARCH_EXPANSION
    .replace('{user_query}', query)
    .replace('{entity_names}', entityNamesList);

  try {
    // Use Gemini for query expansion (no thinking needed)
    const expansion = await analyzeWithGemini<QueryExpansion>(prompt);

    // Validate and sanitize
    return {
      original_query: expansion.original_query || query,
      expanded_terms: Array.isArray(expansion.expanded_terms) ? expansion.expanded_terms : [],
      emotion_filters: Array.isArray(expansion.emotion_filters) ? expansion.emotion_filters : [],
      action_filters: Array.isArray(expansion.action_filters) ? expansion.action_filters : [],
      entity_matches: Array.isArray(expansion.entity_matches) ? expansion.entity_matches : [],
      search_strategy: expansion.search_strategy || 'semantic_only',
    };
  } catch (error) {
    console.error('Query expansion failed:', error);

    // Fallback: return basic expansion
    return {
      original_query: query,
      expanded_terms: query.toLowerCase().split(/\s+/).filter(w => w.length > 2),
      emotion_filters: [],
      action_filters: [],
      entity_matches: [],
      search_strategy: 'semantic_only',
    };
  }
}

/**
 * Combines original query with expanded terms into a single search string
 */
export function combineQueryTerms(expansion: QueryExpansion): string {
  const terms = [
    expansion.original_query,
    ...expansion.expanded_terms,
  ];

  // Deduplicate terms
  const unique = Array.from(new Set(terms.map(t => t.toLowerCase())));

  return unique.join(' ');
}

/**
 * Converts entity names to entity IDs for filtering
 */
export async function resolveEntityMatches(
  entityNames: string[],
  userId: string
): Promise<string[]> {
  if (entityNames.length === 0) {
    return [];
  }

  const { data, error } = await supabase
    .from('entities')
    .select('id')
    .eq('user_id', userId)
    .in('name', entityNames);

  if (error) {
    console.error('Error resolving entity matches:', error);
    return [];
  }

  return (data || []).map(e => e.id);
}

/**
 * Performs smart search with query expansion
 * Combines the original query with AI-expanded terms
 */
export async function smartSearch(
  query: string,
  userId: string
): Promise<{
  expansion: QueryExpansion;
  combinedQuery: string;
  entityIds: string[];
}> {
  // Expand the query
  const expansion = await expandSearchQuery(query, userId);

  // Combine terms into single query string
  const combinedQuery = combineQueryTerms(expansion);

  // Resolve entity names to IDs
  const entityIds = await resolveEntityMatches(expansion.entity_matches, userId);

  return {
    expansion,
    combinedQuery,
    entityIds,
  };
}
