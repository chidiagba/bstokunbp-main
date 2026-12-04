import { useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useMutation, useQuery } from '@tanstack/react-query';
import createContextHook from '@nkzw/create-context-hook';
import { supabase } from '@/lib/supabase';

const FAVORITES_KEY = 'naija_auto_favorites';
const FAVORITES_TABLE_CANDIDATES = ['favorites', 'saved_vehicles', 'saved_listings', 'wishlist', 'bookmarks', 'user_favorites'];

type FavoritesSchema = {
  table: string;
  listingColumn: 'listing_id' | 'vehicle_id';
};

async function detectFavoritesSchema(): Promise<FavoritesSchema | null> {
  for (const table of FAVORITES_TABLE_CANDIDATES) {
    const checkListing = await supabase.from(table).select('listing_id').limit(1);

    if (!checkListing.error) {
      return { table, listingColumn: 'listing_id' };
    }

    const listingErr = checkListing.error.message || '';
    const missingTable = listingErr.includes('Could not find the table');
    const missingListingColumn = listingErr.includes('column') && listingErr.includes('listing_id');

    if (missingTable) {
      continue;
    }

    if (missingListingColumn) {
      const checkVehicle = await supabase.from(table).select('vehicle_id').limit(1);
      if (!checkVehicle.error) {
        return { table, listingColumn: 'vehicle_id' };
      }
      continue;
    }

    return null;
  }

  return null;
}

async function fetchRemoteFavorites(userId: string, schema: FavoritesSchema): Promise<string[]> {
  const selectQuery = `${schema.listingColumn}`;
  const { data, error } = await supabase
    .from(schema.table)
    .select(selectQuery)
    .eq('user_id', userId);

  if (error) {
    throw error;
  }

  const values = (data ?? [])
    .map((row) => String((row as unknown as Record<string, unknown>)[schema.listingColumn] ?? ''))
    .filter(Boolean);

  return Array.from(new Set(values));
}

async function syncRemoteFavorites(userId: string, schema: FavoritesSchema, favoriteIds: string[]) {
  const { error: deleteError } = await supabase
    .from(schema.table)
    .delete()
    .eq('user_id', userId);

  if (deleteError) {
    throw deleteError;
  }

  if (favoriteIds.length === 0) {
    return;
  }

  const rows = favoriteIds.map((id) => ({
    user_id: userId,
    [schema.listingColumn]: id,
  }));

  const { error: insertError } = await supabase
    .from(schema.table)
    .insert(rows);

  if (insertError) {
    throw insertError;
  }
}

export const [FavoritesProvider, useFavorites] = createContextHook(() => {
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [favoritesSchema, setFavoritesSchema] = useState<FavoritesSchema | null>(null);

  const favoritesQuery = useQuery({
    queryKey: ['favorites'],
    queryFn: async () => {
      const [{ data: authResult }, stored] = await Promise.all([
        supabase.auth.getUser(),
        AsyncStorage.getItem(FAVORITES_KEY),
      ]);

      const local = stored ? (JSON.parse(stored) as string[]) : [];
      const userId = authResult.user?.id;

      if (!userId) {
        return local;
      }

      try {
        const schema = await detectFavoritesSchema();
        setFavoritesSchema(schema);

        if (!schema) {
          return local;
        }

        const remote = await fetchRemoteFavorites(userId, schema);
        await AsyncStorage.setItem(FAVORITES_KEY, JSON.stringify(remote));
        return remote;
      } catch {
        return local;
      }
    },
  });

  const syncMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      const [{ data: authResult }] = await Promise.all([
        supabase.auth.getUser(),
      ]);

      const userId = authResult.user?.id;
      await AsyncStorage.setItem(FAVORITES_KEY, JSON.stringify(ids));

      if (userId) {
        try {
          const schema = favoritesSchema ?? await detectFavoritesSchema();
          setFavoritesSchema(schema);

          if (schema) {
            await syncRemoteFavorites(userId, schema, ids);
          }
        } catch {
          // Keep local persistence as fallback if remote sync fails.
        }
      }

      return ids;
    },
  });

  useEffect(() => {
    if (favoritesQuery.data) {
      setFavoriteIds(favoritesQuery.data);
    }
  }, [favoritesQuery.data]);

  const toggleFavorite = useCallback((id: string) => {
    setFavoriteIds(prev => {
      const updated = prev.includes(id)
        ? prev.filter(fid => fid !== id)
        : [...prev, id];
      syncMutation.mutate(updated);
      return updated;
    });
  }, [syncMutation]);

  const isFavorite = useCallback((id: string) => {
    return favoriteIds.includes(id);
  }, [favoriteIds]);

  return { favoriteIds, toggleFavorite, isFavorite };
});
