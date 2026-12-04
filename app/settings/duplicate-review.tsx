import { useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import Colors from '@/constants/colors';
import VehiclePhoto from '@/components/VehiclePhoto';
import { duplicateLabel, type DuplicateStatus } from '@/lib/duplicateDetection';

type Review = {
  id: string; title: string; image_urls: string[]; duplicate_status: DuplicateStatus;
  duplicate_revision: number; duplicate_of: string | null;
  duplicate_reasons: { type: string; listing_id: string; strong_matches?: number; weak_matches?: number; best_distance?: number; same_seller?: boolean; same_phone?: boolean }[];
  duplicate_errors: { error: string }[];
};

export default function DuplicateReviewScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const client = useQueryClient();
  const isAdmin = user?.app_metadata?.role === 'admin';
  const [approving, setApproving] = useState<string | null>(null);
  const query = useQuery({
    queryKey: ['duplicate-review', user?.id], enabled: isAdmin,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('duplicate_review_queue');
      if (error) throw error;
      return data as Review[];
    },
  });
  const approve = (item: Review) => Alert.alert('Approve this listing?', 'Approval will publish this version. Check the photo and detail matches first.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Approve', onPress: async () => {
      setApproving(item.id);
      try {
        const { data, error } = await supabase.functions.invoke('check-duplicates', {
          body: { action: 'approve', listing_id: item.id, revision: item.duplicate_revision },
        });
        if (error || data?.status !== 'approved') throw new Error('Approval failed. Refresh the queue and try again.');
        await Promise.all(['duplicate-review', 'vehicles', 'my-listings', 'marketplace-stats'].map(key => client.invalidateQueries({ queryKey: [key] })));
      } catch (error) { Alert.alert('Unable to approve', error instanceof Error ? error.message : 'Please try again.'); }
      finally { setApproving(null); }
    } },
  ]);
  return <View style={[styles.screen, { paddingTop: insets.top }]}>
    <View style={styles.header}>
      <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.canGoBack() ? router.back() : router.replace('/settings')} style={styles.back}>
        <ChevronLeft color={Colors.text} /><Text style={styles.text}>Back</Text>
      </Pressable>
      <Text style={styles.heading}>Duplicate Review</Text>
    </View>
    {!isAdmin ? <Text style={styles.message}>Admin access required.</Text> : query.isLoading ? <ActivityIndicator color={Colors.accentLight} /> : query.error ?
      <Pressable onPress={() => query.refetch()}><Text style={styles.message}>Unable to load reviews. Tap to retry.</Text></Pressable> :
      <FlatList data={query.data} keyExtractor={item => item.id} contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24 }}
        refreshing={query.isRefetching} onRefresh={() => query.refetch()} ListEmptyComponent={<Text style={styles.text}>No listings awaiting review.</Text>}
        renderItem={({ item }) => <View style={styles.card}>
          {item.image_urls?.[0] ? <VehiclePhoto uri={item.image_urls[0]} style={styles.photo} /> : null}
          <Text style={styles.heading}>{item.title}</Text>
          <Text style={styles.text}>{duplicateLabel(item.duplicate_status)}</Text>
          {item.duplicate_reasons.map((reason, index) => <View key={index} style={styles.evidence}>
            <Text style={styles.text}>{reason.type === 'photos'
              ? `${reason.strong_matches} strong and ${reason.weak_matches} loose photo matches; best distance ${reason.best_distance}/64.`
              : `Matching vehicle details. Same seller: ${reason.same_seller ? 'yes' : 'no'}; same phone: ${reason.same_phone ? 'yes' : 'no'}.`}</Text>
            <Pressable onPress={() => router.push(`/vehicle/${reason.listing_id}`)}><Text style={styles.link}>View matching listing</Text></Pressable>
          </View>)}
          {item.duplicate_errors.map((error, index) => <Text key={index} style={styles.text}>{error.error}</Text>)}
          <Pressable accessibilityRole="button" disabled={approving !== null} style={styles.button} onPress={() => approve(item)}>
            {approving === item.id ? <ActivityIndicator color={Colors.white} /> : <Text style={styles.buttonText}>Approve and publish</Text>}
          </Pressable>
        </View>} />}
  </View>;
}
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background }, header: { padding: 16, gap: 12 },
  back: { flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: 6 },
  heading: { color: Colors.text, fontSize: 20, fontWeight: '700' }, text: { color: Colors.textSecondary, lineHeight: 22 },
  message: { color: Colors.textSecondary, padding: 24 }, card: { backgroundColor: Colors.card, borderRadius: 16, padding: 16, gap: 12, marginBottom: 16 },
  photo: { height: 180, width: '100%', borderRadius: 12 }, evidence: { gap: 6 },
  link: { color: Colors.accentLight, paddingVertical: 8 }, button: { minHeight: 44, backgroundColor: Colors.accent, borderRadius: 10, padding: 12, alignItems: 'center' },
  buttonText: { color: Colors.white, fontWeight: '700' },
});
