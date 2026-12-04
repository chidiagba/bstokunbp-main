import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  StatusBar,
  Keyboard,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { UserCircle, ChevronRight, Car, Truck, Bus, CarTaxiFront, Tractor, Caravan, CarFront } from 'lucide-react-native';
import { Image } from 'expo-image';
import OfferCard from '@/components/OfferCard';
import Colors from '@/constants/colors';
import SearchBar from '@/components/SearchBar';
import VehicleCard from '@/components/VehicleCard';
import { vehicleCategories } from '@/mocks/categories';
import { useVehicles } from '@/hooks/useVehicles';
import { VehicleType } from '@/types/vehicle';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { nigerianStates } from '@/mocks/states';

const categoryIcons: Record<string, React.ElementType> = {
  sedan: Car,
  suv: Truck,
  truck: Truck,
  bus: Bus,
  van: Caravan,
  pickup: Tractor,
  hatchback: CarFront,
  minivan: CarTaxiFront,
};

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const { data: vehicles = [], isLoading, isError, refetch } = useVehicles();
  const [visibleCount, setVisibleCount] = useState(12);
  const [shuffleSeed] = useState(() => Math.random());
  const statsQuery = useQuery({
    queryKey: ['marketplace-stats'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('marketplace_stats');
      if (error?.code === 'PGRST202') {
        // Compatibility with servers awaiting the aggregate migration.
        const [listingCount, dealerCount] = await Promise.all([
          supabase.from('listings').select('id', { count: 'exact', head: true }).in('duplicate_status', ['clear', 'possible_duplicate', 'approved']),
          supabase.from('dealers').select('id', { count: 'exact', head: true }),
        ]);
        if (listingCount.error) throw listingCount.error;
        if (dealerCount.error) throw dealerCount.error;
        const categories: Record<string, number> = {};
        for (let offset = 0; ; offset += 500) {
          const page = await supabase.from('listings').select('type').in('duplicate_status', ['clear', 'possible_duplicate', 'approved']).order('id').range(offset, offset + 499);
          if (page.error) throw page.error;
          for (const row of page.data) {
            const type = row.type?.trim().toLowerCase();
            if (type) categories[type] = (categories[type] || 0) + 1;
          }
          if (page.data.length < 500) break;
        }
        return { vehicles: listingCount.count ?? 0, dealers: dealerCount.count ?? 0, categories };
      }
      if (error) throw error;
      return data as { vehicles: number; dealers: number; categories: Record<string, number> };
    },
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
  const { refetch: refetchStats } = statsQuery;
  useFocusEffect(useCallback(() => { void refetchStats(); }, [refetchStats]));

  const featuredVehicles = useMemo(() => [...vehicles].map(v => ({ v, rank: Math.sin(Number.parseInt(v.id.replace(/-/g, '').slice(0, 8), 16) + shuffleSeed * 10000) })).sort((a, b) => a.rank - b.rank).slice(0, 12).map(item => item.v), [vehicles, shuffleSeed]);
  const recentVehicles = useMemo(() => vehicles.slice(0, visibleCount), [vehicles, visibleCount]);
  const formatMetric = (value?: number) => value === undefined ? '—' : value.toLocaleString('en-NG');

  const handleVehiclePress = useCallback((id: string) => {
    router.push(`/vehicle/${id}`);
  }, [router]);

  const handleCategoryPress = useCallback((type: VehicleType) => {
    Keyboard.dismiss();
    router.navigate({ pathname: '/search', params: { type, q: '', saved: '', request: String(Date.now()) } });
  }, [router]);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <ScrollView
        onScroll={({ nativeEvent: { layoutMeasurement, contentOffset, contentSize } }) => {
          if (vehicles.length > 0 && layoutMeasurement.height + contentOffset.y >= contentSize.height - 400) setVisibleCount(count => Math.min(count + 12, vehicles.length));
        }}
        scrollEventThrottle={200}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingBottom: 20,
        }}
      >
        <LinearGradient
          colors={[Colors.primaryLight, Colors.background]}
          style={[styles.header, { paddingTop: insets.top + 12 }]}
        >
          <View style={styles.headerTop}>
            <View style={styles.brandHeader}>
              <View style={styles.logoFrame}>
                <Image
                  source={require('@/assets/images/icon.png')}
                  style={styles.logo}
                  contentFit="cover"
                  accessibilityLabel="BSTOKUNBO logo"
                />
              </View>
              <View style={styles.brandText}>
                <Text style={styles.greeting} numberOfLines={1} adjustsFontSizeToFit>BSTOKUNBO</Text>
                <Text style={styles.subtitle} numberOfLines={1} adjustsFontSizeToFit>Find your perfect ride</Text>
              </View>
            </View>
            <Pressable accessibilityLabel="My profile" onPress={() => router.push('/profile')} style={styles.notifBtn}>
              <UserCircle size={24} color={Colors.text} />
            </Pressable>
          </View>

          <View style={styles.searchRow}>
            <SearchBar
              value={searchQuery}
              onChangeText={setSearchQuery}
              onSubmitEditing={() => { Keyboard.dismiss(); router.navigate({ pathname: '/search', params: { q: searchQuery.trim(), type: '', saved: '', request: String(Date.now()) } }); }}
              placeholder="Search make, model, or keyword..."
            />
          </View>

          {statsQuery.isError ? <Pressable onPress={() => void refetchStats()}><Text style={{ color: Colors.accent }}>Counts unavailable. Tap to retry.</Text></Pressable> : null}
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{formatMetric(statsQuery.data?.vehicles)}</Text>
              <Text style={styles.statLabel}>Vehicles</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{nigerianStates.length}</Text>
              <Text style={styles.statLabel}>States</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{formatMetric(statsQuery.data?.dealers)}</Text>
              <Text style={styles.statLabel}>Dealers</Text>
            </View>
          </View>
        </LinearGradient>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Browse by Category</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoriesScroll}
          >
            {vehicleCategories.map((cat) => {
              const IconComp = categoryIcons[cat.id] || Car;
              return (
                <Pressable
                  key={cat.id}
                  style={styles.categoryItem}
                  onPress={() => handleCategoryPress(cat.id)}
                >
                  <View style={styles.categoryIcon}>
                    <IconComp size={24} color={Colors.accent} />
                  </View>
                  <Text style={styles.categoryLabel}>{cat.label}</Text>
                  <Text style={styles.categoryCount}>{formatMetric(statsQuery.data?.categories[cat.id] ?? (statsQuery.data ? 0 : undefined))}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitleInner}>Discover Vehicles</Text>
            <Pressable
              style={styles.seeAllBtn}
              onPress={() => router.navigate('/search')}
            >
              <Text style={styles.seeAllText}>See All</Text>
              <ChevronRight size={16} color={Colors.accent} />
            </Pressable>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 20 }}
          >
            {featuredVehicles.map((item) => (
              <VehicleCard
                key={item.id}
                vehicle={item}
                variant="featured"
                priceDisplayMode="million"
                onPress={() => handleVehiclePress(item.id)}
              />
            ))}
          </ScrollView>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitleInner}>Recent Listings</Text>
            <Pressable
              style={styles.seeAllBtn}
              onPress={() => router.navigate('/search')}
            >
              <Text style={styles.seeAllText}>See All</Text>
              <ChevronRight size={16} color={Colors.accent} />
            </Pressable>
          </View>
          {isLoading ? <Text style={{ color: Colors.text, padding: 20 }}>Loading vehicles…</Text> : null}
          {isError ? <Pressable onPress={() => void refetch()}><Text style={{ color: Colors.accent, padding: 20 }}>Unable to load vehicles. Tap to retry.</Text></Pressable> : null}
          <View style={styles.recentList}>
            {recentVehicles.map((vehicle) => (
              <OfferCard
                key={vehicle.id}
                vehicle={vehicle}
                onPress={() => handleVehiclePress(vehicle.id)}
              />
            ))}
          </View>
          {visibleCount < vehicles.length ? <Pressable onPress={() => setVisibleCount(count => count + 12)}><Text style={{ color: Colors.accent, padding: 20 }}>Load more vehicles</Text></Pressable> : null}
        </View>
      </ScrollView>


    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    ...(Platform.OS === 'web' ? { width: '100%' as const, maxWidth: 1200, alignSelf: 'center' as const } : {}),
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 24,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
    gap: 12,
  },
  brandHeader: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logoFrame: {
    width: 48,
    height: 48,
    borderRadius: 24,
    overflow: 'hidden',
    flexShrink: 0,
    backgroundColor: Colors.secondary,
  },
  logo: {
    width: '100%',
    height: '100%',
    borderRadius: 24,
  },
  brandText: {
    flex: 1,
    minWidth: 0,
  },
  greeting: {
    fontSize: 28,
    fontWeight: '800' as const,
    color: Colors.accent,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 14,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  notifBtn: {
    width: 44,
    height: 44,
    flexShrink: 0,
    borderRadius: 22,
    backgroundColor: Colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifDot: {
    position: 'absolute',
    top: 10,
    right: 12,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.danger,
  },
  searchRow: {
    marginBottom: 20,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.card,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 20,
    fontWeight: '800' as const,
    color: Colors.accent,
  },
  statLabel: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 30,
    backgroundColor: Colors.cardBorder,
  },
  section: {
    marginTop: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700' as const,
    color: Colors.text,
    paddingHorizontal: 20,
    marginBottom: 14,
  },
  sectionTitleInner: {
    fontSize: 18,
    fontWeight: '700' as const,
    color: Colors.text,
  },
  seeAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  seeAllText: {
    color: Colors.accent,
    fontSize: 13,
    fontWeight: '600' as const,
  },
  categoriesScroll: {
    paddingHorizontal: 20,
  },
  categoryItem: {
    alignItems: 'center',
    marginRight: 16,
    width: 76,
  },
  categoryIcon: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: Colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    marginBottom: 6,
  },
  categoryLabel: {
    fontSize: 12,
    fontWeight: '600' as const,
    color: Colors.text,
  },
  categoryCount: {
    fontSize: 10,
    color: Colors.textMuted,
    marginTop: 1,
  },
  recentList: {
    paddingHorizontal: 20,
  },
});
