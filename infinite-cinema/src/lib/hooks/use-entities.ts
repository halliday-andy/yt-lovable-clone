'use client';

import { useEffect, useState, useCallback } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { EntityType } from '@/lib/types/database';

export interface Entity {
  id: string;
  user_id: string;
  name: string;
  type: EntityType;
  description: string | null;
  aliases: string[];
  attributes: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export function useEntities(typeFilter?: EntityType | 'all') {
  const [entities, setEntities] = useState<Entity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchEntities = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const supabase = createClient();
      let query = supabase.from('entities').select('*').order('name');

      if (typeFilter && typeFilter !== 'all') {
        query = query.eq('type', typeFilter);
      }

      const { data, error: fetchError } = await query;

      if (fetchError) throw fetchError;
      setEntities(data || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch entities');
    } finally {
      setLoading(false);
    }
  }, [typeFilter]);

  useEffect(() => {
    fetchEntities();
  }, [fetchEntities]);

  return { entities, loading, error, refetch: fetchEntities };
}
