import React from 'react';
import { View, Text, FlatList, Pressable, Alert, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Star, X, ChevronRight } from 'lucide-react-native';
import Colors from '@/constants/colors';
import { useSavedSearches } from '@/lib/savedSearches';
export default function SavedSearchesScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { data = [], isLoading, isError, refetch, save, saving } = useSavedSearches();
  return <View style={[styles.screen, { paddingTop: insets.top + 18 }]}><Text style={styles.heading}>My Searches</Text><Text style={styles.note}>Saved on this device</Text><FlatList data={data} keyExtractor={item => item.id} ListEmptyComponent={<View style={styles.empty}><Star size={35} color={Colors.purple} /><Text style={styles.title}>{isLoading ? 'Loading searches…' : isError ? 'Could not load searches' : 'Your saved searches appear here'}</Text><Pressable onPress={() => isError ? void refetch() : router.push('/search')}><Text style={styles.link}>{isError ? 'Retry' : 'Find your next car'}</Text></Pressable></View>} renderItem={({ item }) => <View style={styles.row}><Pressable style={styles.open} onPress={() => router.push({ pathname: '/search', params: { saved: item.filters } })}><Star size={21} color={Colors.purple} /><View style={{ flex: 1 }}><Text style={styles.title}>{item.name}</Text><Text style={styles.note}>View matching offers</Text></View><ChevronRight size={20} color={Colors.textMuted} /></Pressable><Pressable accessibilityLabel={`Delete ${item.name} search`} disabled={saving} hitSlop={10} onPress={() => { void save(data.filter(x => x.id !== item.id)).catch(() => Alert.alert('Unable to delete', 'Please try again.')); }}><X size={18} color={Colors.textMuted} /></Pressable></View>} /></View>;
}
const styles = StyleSheet.create({ screen: { flex: 1, backgroundColor: Colors.background }, heading: { color: Colors.text, fontSize: 20, fontWeight: '700', textAlign: 'center', marginBottom: 12 }, note: { color: Colors.textMuted, fontSize: 12, margin: 10 }, title: { color: Colors.text, fontSize: 14, fontWeight: '600' }, row: { flexDirection: 'row', gap: 20, alignItems: 'center', padding: 17, borderBottomWidth: 1, borderColor: Colors.cardBorder }, open: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14 }, empty: { padding: 45, gap: 22, alignItems: 'center' }, link: { color: Colors.purple, fontWeight: '600' } });
