import AsyncStorage from '@react-native-async-storage/async-storage';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
export interface SavedSearch { id: string; name: string; filters: string; }
const KEY = 'bstokunbo.saved-searches.v1';
export function useSavedSearches() {
  const client = useQueryClient();
  const query = useQuery<SavedSearch[]>({ queryKey: ['saved-searches'], queryFn: async () => {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return [];
    try { const items = JSON.parse(raw); return Array.isArray(items) ? items.filter(x => x && typeof x.id === 'string' && typeof x.name === 'string' && typeof x.filters === 'string') : []; } catch { return []; }
  } });
  const mutation = useMutation({ mutationFn: async (items: SavedSearch[]) => { await AsyncStorage.setItem(KEY, JSON.stringify(items)); return items; }, onSuccess: items => client.setQueryData(['saved-searches'], items) });
  return { ...query, save: mutation.mutateAsync, saving: mutation.isPending };
}
