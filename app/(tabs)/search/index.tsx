import { matchesVehicleSearch, vehicleNameKey } from '@/lib/vehicleSearch';
import React, { useState, useCallback, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Pressable,
  StatusBar,
  ScrollView, TextInput, BackHandler, Alert, Keyboard,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import {
  Car,
  CarFront,
  Truck,
  Building2,
  Calendar,
  MapPin,
  SlidersHorizontal, Search, RotateCcw, X, ChevronLeft, ChevronRight, ArrowDownUp, LayoutGrid, List, Star, CircleDollarSign, Wrench, Bus, Caravan,
} from 'lucide-react-native';
import Colors from '@/constants/colors';
import BrandLogo from '@/components/BrandLogo';
import MakeGrid from '@/components/search/MakeGrid';
import SearchSection from '@/components/search/SearchSection';
import OfferCard from '@/components/OfferCard';
import { useSavedSearches } from '@/lib/savedSearches';
import ChoiceModal, { ChoiceOption, CHOICE_ANY_VALUE } from '@/components/search/ChoiceModal';
import MakeModelModal from '@/components/search/MakeModelModal';
import YearRangeModal from '@/components/search/YearRangeModal';
import { useVehicles } from '@/hooks/useVehicles';
import { nigerianStates } from '@/mocks/states';
import { vehicleCategories } from '@/mocks/categories';
import { BRAND_MODELS } from '@/constants/vehicleOptions';
import { VehicleType, VehicleCondition, FuelType, TransmissionType } from '@/types/vehicle';

type ModalKey = 'make' | 'year' | 'mileage' | 'price' | 'body' | 'fuel' | 'transmission' | 'location' | 'sort' | 'more' | null;

interface Group {
  id: string;
  label: string;
  icon: React.ComponentType<{ size?: number; color?: string }>;
  types: VehicleType[];
}

const GROUPS: Group[] = [
  { id: 'cars', label: 'All cars', icon: Car, types: [] },
  { id: 'suvs', label: 'SUVs', icon: CarFront, types: ['suv', 'minivan'] },
  { id: 'utility', label: 'Pickups', icon: Truck, types: ['pickup'] },
  { id: 'vans', label: 'Vans', icon: Caravan, types: ['van'] },
  { id: 'trucks', label: 'Buses and trucks', icon: Bus, types: ['truck', 'bus'] },
];

const CONDITION_OPTIONS: ChoiceOption[] = [
  { label: 'Brand New', value: 'new' },
  { label: 'Foreign Used', value: 'foreign-used' },
  { label: 'Nigerian Used', value: 'nigerian-used' },
];

const FUEL_OPTIONS: ChoiceOption[] = [
  { label: 'Petrol', value: 'petrol' },
  { label: 'Diesel', value: 'diesel' },
  { label: 'Electric', value: 'electric' },
  { label: 'Hybrid', value: 'hybrid' },
];

const TRANSMISSION_OPTIONS: ChoiceOption[] = [
  { label: 'Automatic', value: 'automatic' },
  { label: 'Manual', value: 'manual' },
];

const BODY_TYPE_OPTIONS: ChoiceOption[] = vehicleCategories.map(cat => ({ label: cat.label, value: cat.id }));

const MILEAGE_OPTIONS: ChoiceOption[] = [
  { label: 'Any mileage', value: CHOICE_ANY_VALUE },
  { label: 'Under 20,000 km', value: '20000' },
  { label: 'Under 50,000 km', value: '50000' },
  { label: 'Under 100,000 km', value: '100000' },
  { label: 'Under 150,000 km', value: '150000' },
  { label: 'Under 200,000 km', value: '200000' },
];

const PRICE_RANGES = [
  { label: 'Under ₦5M', min: 0, max: 5000000 },
  { label: '₦5M - ₦15M', min: 5000000, max: 15000000 },
  { label: '₦15M - ₦30M', min: 15000000, max: 30000000 },
  { label: '₦30M - ₦50M', min: 30000000, max: 50000000 },
  { label: 'Over ₦50M', min: 50000000, max: Infinity },
];

const PRICE_OPTIONS: ChoiceOption[] = [
  { label: 'Any price', value: CHOICE_ANY_VALUE },
  ...PRICE_RANGES.map((p, idx) => ({ label: p.label, value: String(idx) })),
];

const STATE_OPTIONS: ChoiceOption[] = [
  { label: 'All states', value: CHOICE_ANY_VALUE },
  ...nigerianStates.map(s => ({ label: s.name, value: s.name })),
];

interface Filters {
  query: string;
  make: string | null;
  model: string | null;
  types: VehicleType[];
  conditions: VehicleCondition[];
  fuelTypes: FuelType[];
  transmissions: TransmissionType[];
  state: string | null;
  yearFrom: number | null;
  yearTo: number | null;
  maxMileage: number | null;
  priceRangeIndex: number | null;
  excludeNew: boolean;
}

const DEFAULT_FILTERS: Filters = {
  query: '',
  make: null,
  model: null,
  types: [],
  conditions: [],
  fuelTypes: [],
  transmissions: [],
  state: null,
  yearFrom: null,
  yearTo: null,
  maxMileage: null,
  priceRangeIndex: null,
  excludeNew: false,
};

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const sameTypeSet = (a: VehicleType[], b: VehicleType[]) =>
  a.length === b.length && a.every(t => b.includes(t));

export default function SearchScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ type?: string; q?: string; saved?: string; request?: string }>();
  const { data: vehicles = [], isLoading, isError, refetch } = useVehicles();
  const [showResults, setShowResults] = useState(false);
  const [sort, setSort] = useState('recent');
  const [gridView, setGridView] = useState(false);
  const { data: savedSearches = [], save, saving, isLoading: loadingSaved, isError: savedError } = useSavedSearches();
  useEffect(() => { const subscription = BackHandler.addEventListener('hardwareBackPress', () => { if (!showResults) return false; setShowResults(false); return true; }); return () => subscription.remove(); }, [showResults]);

  const [filters, setFilters] = useState<Filters>({
    ...DEFAULT_FILTERS,
    query: params.q || '',
    types: params.type ? [params.type as VehicleType] : [],
  });
  const [searchDraft, setSearchDraft] = useState(filters.query);
  const [activeModal, setActiveModal] = useState<ModalKey>(null);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);

  useFocusEffect(useCallback(() => () => {
    Keyboard.dismiss();
    setActiveModal(null);
  }, []));

  useEffect(() => {
    if (params.saved) {
      try { const value = JSON.parse(params.saved); const restored = { ...DEFAULT_FILTERS, ...value };
        if (typeof restored.query !== 'string' || !['types', 'conditions', 'fuelTypes', 'transmissions'].every(k => Array.isArray(restored[k]))) throw new Error('Invalid search');
        setFilters(restored); setSearchDraft(restored.query); setShowResults(true);
      } catch { Alert.alert('Search unavailable', 'Please create a new search.'); }
      return;
    }
    if (params.q === undefined && params.type === undefined) return;
    setFilters({ ...DEFAULT_FILTERS, query: params.q || '', types: params.type ? [params.type as VehicleType] : [] });
    setSearchDraft(params.q || '');
    setShowResults(true);
    setActiveModal(null);
    Keyboard.dismiss();
  }, [params.q, params.type, params.saved, params.request]);

  useEffect(() => {
    const timer = setTimeout(() => setFilters(prev => ({ ...prev, query: searchDraft.trim() })), 250);
    return () => clearTimeout(timer);
  }, [searchDraft]);

  const pushRecent = useCallback((label: string) => {
    const trimmed = label.trim();
    if (!trimmed) return;
    setRecentSearches(prev => [trimmed, ...prev.filter(x => x.toLowerCase() !== trimmed.toLowerCase())].slice(0, 8));
  }, []);

  const filteredVehicles = useMemo(() => {
    return vehicles.filter(v => {
      if (!matchesVehicleSearch(v, filters.query)) return false;
      if (filters.make && vehicleNameKey(v.make) !== vehicleNameKey(filters.make)) return false;
      if (filters.model && vehicleNameKey(v.model) !== vehicleNameKey(filters.model)) return false;
      if (filters.types.length > 0 && !filters.types.includes(v.type)) return false;
      if (filters.conditions.length > 0) {
        if (!filters.conditions.includes(v.condition)) return false;
      } else if (filters.excludeNew && v.condition === 'new') {
        return false;
      }
      if (filters.fuelTypes.length > 0 && !filters.fuelTypes.includes(v.fuelType)) return false;
      if (filters.transmissions.length > 0 && !filters.transmissions.includes(v.transmission)) return false;
      if (filters.state && vehicleNameKey(v.state) !== vehicleNameKey(filters.state)) return false;
      if (filters.yearFrom !== null && v.year < filters.yearFrom) return false;
      if (filters.yearTo !== null && v.year > filters.yearTo) return false;
      if (filters.maxMileage !== null && v.mileage > filters.maxMileage) return false;
      if (filters.priceRangeIndex !== null) {
        const range = PRICE_RANGES[filters.priceRangeIndex];
        if (range && (v.price < range.min || v.price > range.max)) return false;
      }
      return true;
    });
  }, [filters, vehicles]);

  const activeGroupId = useMemo(
    () => GROUPS.find(g => sameTypeSet(g.types, filters.types))?.id ?? null,
    [filters.types]
  );

  const handleGroupPress = useCallback((group: Group) => {
    setFilters(prev => ({
      ...prev,
      types: sameTypeSet(prev.types, group.types) ? [] : group.types,
    }));
  }, []);

  const handleVehiclePress = useCallback((id: string) => {
    router.push(`/vehicle/${id}`);
  }, [router]);

  const handleSearchSubmit = useCallback(() => {
    const trimmed = searchDraft.trim();
    setFilters(prev => ({ ...prev, query: trimmed }));
    if (trimmed) pushRecent(trimmed);
    Keyboard.dismiss();
    setShowResults(true);
  }, [searchDraft, pushRecent]);

  const clearFilters = useCallback(() => {
    setFilters(DEFAULT_FILTERS);
    setSearchDraft('');
  }, []);

  const hasFilters = !!(
    filters.query || filters.make || filters.model || filters.types.length ||
    filters.conditions.length || filters.fuelTypes.length || filters.transmissions.length ||
    filters.state || filters.yearFrom !== null || filters.yearTo !== null ||
    filters.maxMileage !== null || filters.priceRangeIndex !== null || filters.excludeNew
  );

  const yearValue = filters.yearFrom || filters.yearTo
    ? `${filters.yearFrom ?? 'Any'} - ${filters.yearTo ?? 'Any'}`
    : null;
  const mileageValue = filters.maxMileage !== null ? `Under ${filters.maxMileage.toLocaleString()} km` : null;
  const priceValue = filters.priceRangeIndex !== null ? PRICE_RANGES[filters.priceRangeIndex].label : null;
  const bodyTypeValue = filters.types.length
    ? filters.types.map(t => BODY_TYPE_OPTIONS.find(o => o.value === t)?.label ?? t).join(', ')
    : null;
  const fuelValue = filters.fuelTypes.length ? filters.fuelTypes.map(capitalize).join(', ') : null;
  const transmissionValue = filters.transmissions.length ? filters.transmissions.map(capitalize).join(', ') : null;

  const recentMakes = useMemo(
    () => recentSearches.filter(label => Object.keys(BRAND_MODELS).some(m => m.toLowerCase() === label.toLowerCase())),
    [recentSearches]
  );

  const offers = useMemo(() => [...filteredVehicles].sort((a, b) => sort === 'price-low' ? a.price - b.price : sort === 'price-high' ? b.price - a.price : sort === 'year' ? b.year - a.year : b.postedDate.localeCompare(a.postedDate)), [filteredVehicles, sort]);
  const saveSearch = async () => {
    if (loadingSaved || savedError || saving) return;
    const snapshot = JSON.stringify(filters);
    const item = { id: String(Date.now()), name: [filters.make, filters.model, filters.query, filters.state].filter(Boolean).join(' · ') || 'All vehicles', filters: snapshot };
    try { await save([item, ...savedSearches.filter(x => x.filters !== snapshot)].slice(0, 50)); Alert.alert('Search saved', 'Find this search in My Searches.'); } catch { Alert.alert('Could not save search', 'Please try again.'); }
  };
  const row = (label: string, value: string | null, modal: ModalKey) => <Pressable accessibilityRole="button" onPress={() => { Keyboard.dismiss(); setActiveModal(modal); }} style={styles.fieldRow}><View style={{ flex: 1 }}><Text style={styles.fieldLabel}>{label}</Text><Text style={styles.fieldValue}>{value || 'Any'}</Text></View><ChevronRight size={18} color={Colors.textMuted} /></Pressable>;
  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar barStyle="light-content" />
      {showResults ? <>
        <View style={styles.resultsHeader}>
          <Pressable accessibilityRole="button" accessibilityLabel="Back to search" hitSlop={12} onPress={() => setShowResults(false)}><ChevronLeft size={27} color={Colors.text} /></Pressable>
          <Text style={styles.resultsTitle}>{isLoading ? 'Loading…' : `${offers.length.toLocaleString()} Offers`}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Sort offers" hitSlop={12} onPress={() => setActiveModal('sort')}><ArrowDownUp size={20} color={Colors.textSecondary} /></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Change offer layout" hitSlop={12} onPress={() => setGridView(!gridView)}>{gridView ? <List size={21} color={Colors.textSecondary} /> : <LayoutGrid size={21} color={Colors.textSecondary} />}</Pressable>
        </View>
        <FlatList key={gridView ? 'grid' : 'list'} numColumns={gridView ? 2 : 1} data={isError ? [] : offers} keyExtractor={item => item.id} renderItem={({ item }) => <View style={{ flex: 1, maxWidth: gridView ? '50%' : '100%', padding: 5 }}><OfferCard vehicle={item} grid={gridView} onPress={() => handleVehiclePress(item.id)} /></View>} contentContainerStyle={{ padding: 7, paddingBottom: 90 }} ListEmptyComponent={<View style={styles.empty}><Text style={styles.emptyTitle}>{isLoading ? 'Loading vehicles…' : isError ? 'Could not load offers' : 'No vehicles found'}</Text><Pressable onPress={() => isError ? void refetch() : setShowResults(false)}><Text style={styles.purpleText}>{isError ? 'Tap to retry' : 'Adjust your search filters'}</Text></Pressable></View>} />
        <Pressable accessibilityRole="button" disabled={saving || loadingSaved || savedError} onPress={() => void saveSearch()} style={[styles.saveSearch, (saving || loadingSaved || savedError) && { opacity: 0.5 }]}><Star size={18} color={Colors.white} /><Text style={styles.orangeText}>{saving ? 'Saving…' : 'Save search'}</Text></Pressable>
      </> : <>
        <View style={styles.searchHeader}><View style={styles.searchInputWrap}><Search size={20} color={Colors.textMuted} /><TextInput accessibilityLabel="Search anything" placeholder="Search anything" placeholderTextColor={Colors.textSecondary} value={searchDraft} onChangeText={setSearchDraft} onSubmitEditing={handleSearchSubmit} returnKeyType="search" style={styles.searchInput} /></View><Pressable accessibilityRole="button" accessibilityLabel="Reset search" hitSlop={10} onPress={clearFilters}><RotateCcw size={25} color={Colors.text} /></Pressable></View>
        <View style={styles.tabRow}>{GROUPS.map(group => { const Icon = group.icon; const active = activeGroupId === group.id; return <Pressable key={group.id} accessibilityRole="button" accessibilityLabel={group.label} accessibilityState={{ selected: active }} onPress={() => handleGroupPress(group)} style={[styles.tabItem, active && styles.activeTab]}><Icon size={27} color={active ? Colors.accentLight : Colors.textSecondary} /></Pressable>; })}</View>
        <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false} contentContainerStyle={styles.sections}>
          <SearchSection title="Make & Model" icon={Building2} initiallyOpen large>
            {filters.make ? <><View style={styles.selectedMake}><BrandLogo make={filters.make} /><Pressable accessibilityLabel="Change model" style={{ flex: 1 }} onPress={() => { Keyboard.dismiss(); setActiveModal('make'); }}><Text style={styles.makeName}>{filters.make}</Text><Text style={styles.fieldValue}>{filters.model || 'Any'}</Text></Pressable><Pressable accessibilityLabel="Remove make" hitSlop={12} onPress={() => setFilters(prev => ({ ...prev, make: null, model: null }))}><X size={17} color={Colors.textMuted} /></Pressable></View><Pressable style={styles.outlineButton} onPress={() => { Keyboard.dismiss(); setActiveModal('make'); }}><Text style={styles.purpleText}>+ Select Make / Model</Text></Pressable></> : <><MakeGrid onSelect={make => { Keyboard.dismiss(); setFilters(prev => ({ ...prev, make, model: null })); setActiveModal('make'); }} /><Pressable accessibilityRole="button" style={styles.outlineButton} onPress={() => { Keyboard.dismiss(); setActiveModal('make'); }}><Text style={styles.purpleText}>Search all makes and models</Text></Pressable></>}
          </SearchSection>
          <SearchSection title="Condition" subtitle={[yearValue ? `From ${filters.yearFrom || 'Any'}${filters.yearTo ? ` to ${filters.yearTo}` : ''}` : 'Any year', mileageValue || 'Any mileage'].join('  ·  ')} icon={Calendar}>{row('First registration', yearValue, 'year')}{row('Mileage', mileageValue, 'mileage')}{row('Condition', filters.conditions.map(x => CONDITION_OPTIONS.find(o => o.value === x)?.label).join(', '), 'more')}</SearchSection>
          <SearchSection title="Financial" subtitle={priceValue || 'Price'} icon={CircleDollarSign}>{row('Price', priceValue, 'price')}</SearchSection>
          <SearchSection title="Technical" subtitle={[transmissionValue, fuelValue].filter(Boolean).join(', ') || 'Transmission, Fuel type, Body type'} icon={Wrench}>{row('Transmission', transmissionValue, 'transmission')}{row('Fuel type', fuelValue, 'fuel')}{row('Body type', bodyTypeValue, 'body')}</SearchSection>
          <SearchSection title="Location" subtitle={filters.state || 'Any'} icon={MapPin}>{row('State', filters.state, 'location')}</SearchSection>
        </ScrollView>
        <View style={styles.bottomActions}><Pressable style={[styles.outlineButton, styles.moreButton]} onPress={() => setActiveModal('more')}><SlidersHorizontal size={20} color={Colors.purple} /><Text style={styles.purpleText}>More filters</Text>{hasFilters && <View style={styles.filterDot} />}</Pressable><Pressable accessibilityRole="button" style={styles.offersButton} onPress={handleSearchSubmit}><Search size={21} color={Colors.white} /><Text style={styles.orangeText}>{isLoading ? 'Loading…' : isError ? 'View offers' : `${filteredVehicles.length.toLocaleString()} Offers`}</Text></Pressable></View>
      </>}
      <ChoiceModal visible={activeModal === 'sort'} title="Sort offers" options={[{ label: 'Newest listings', value: 'recent' }, { label: 'Price: low to high', value: 'price-low' }, { label: 'Price: high to low', value: 'price-high' }, { label: 'Newest model year', value: 'year' }]} selected={[sort]} onApply={values => setSort(values[0] || 'recent')} onClose={() => setActiveModal(null)} />
      <MakeModelModal
        visible={activeModal === 'make'}
        initialMake={filters.make}
        initialModel={filters.model}
        vehicles={vehicles}
        recentMakes={recentMakes}
        excludeNew={filters.excludeNew}
        onExcludeNewChange={(value) => setFilters(prev => ({ ...prev, excludeNew: value }))}
        onApply={(make, model) => {
          setFilters(prev => ({ ...prev, make, model }));
          if (make) pushRecent(make);
        }}
        onClose={() => setActiveModal(null)}
      />

      <YearRangeModal
        visible={activeModal === 'year'}
        yearFrom={filters.yearFrom}
        yearTo={filters.yearTo}
        onApply={(yearFrom, yearTo) => setFilters(prev => ({ ...prev, yearFrom, yearTo }))}
        onClose={() => setActiveModal(null)}
      />

      <ChoiceModal
        visible={activeModal === 'mileage'}
        title="Mileage"
        options={MILEAGE_OPTIONS}
        selected={filters.maxMileage !== null ? [String(filters.maxMileage)] : []}
        onApply={(values) => setFilters(prev => ({ ...prev, maxMileage: values[0] ? Number(values[0]) : null }))}
        onClose={() => setActiveModal(null)}
      />

      <ChoiceModal
        visible={activeModal === 'price'}
        title="Price"
        options={PRICE_OPTIONS}
        selected={filters.priceRangeIndex !== null ? [String(filters.priceRangeIndex)] : []}
        onApply={(values) => setFilters(prev => ({ ...prev, priceRangeIndex: values[0] ? Number(values[0]) : null }))}
        onClose={() => setActiveModal(null)}
      />

      <ChoiceModal
        visible={activeModal === 'body'}
        title="Body type"
        options={BODY_TYPE_OPTIONS}
        multi
        selected={filters.types}
        onApply={(values) => setFilters(prev => ({ ...prev, types: values as VehicleType[] }))}
        onClose={() => setActiveModal(null)}
      />

      <ChoiceModal
        visible={activeModal === 'fuel'}
        title="Fuel"
        options={FUEL_OPTIONS}
        multi
        selected={filters.fuelTypes}
        onApply={(values) => setFilters(prev => ({ ...prev, fuelTypes: values as FuelType[] }))}
        onClose={() => setActiveModal(null)}
      />

      <ChoiceModal
        visible={activeModal === 'transmission'}
        title="Transmission"
        options={TRANSMISSION_OPTIONS}
        multi
        selected={filters.transmissions}
        onApply={(values) => setFilters(prev => ({ ...prev, transmissions: values as TransmissionType[] }))}
        onClose={() => setActiveModal(null)}
      />

      <ChoiceModal
        visible={activeModal === 'location'}
        title="Location"
        options={STATE_OPTIONS}
        searchable
        selected={filters.state ? [filters.state] : []}
        onApply={(values) => setFilters(prev => ({ ...prev, state: values[0] ?? null }))}
        onClose={() => setActiveModal(null)}
      />

      <ChoiceModal
        visible={activeModal === 'more'}
        title="More filters · Condition"
        options={CONDITION_OPTIONS}
        multi
        selected={filters.conditions}
        onApply={(values) => setFilters(prev => ({ ...prev, conditions: values as VehicleCondition[] }))}
        onClose={() => setActiveModal(null)}
      />    </View>
  );
}
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  searchHeader: { paddingHorizontal: 24, paddingTop: 9, paddingBottom: 12, flexDirection: 'row', gap: 24, alignItems: 'center' },
  searchInputWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 15, backgroundColor: Colors.surface, borderRadius: 24, height: 46 },
  searchInput: { flex: 1, color: Colors.text, fontSize: 16, fontWeight: '600', paddingVertical: 8 },
  tabRow: { flexDirection: 'row', borderBottomWidth: 1, borderColor: Colors.cardBorder },
  tabItem: { flex: 1, alignItems: 'center', paddingTop: 12, paddingBottom: 14, borderBottomWidth: 2, borderColor: 'transparent' },
  activeTab: { borderColor: Colors.accentLight }, sections: { padding: 15, paddingBottom: 20 },
  selectedMake: { flexDirection: 'row', alignItems: 'center', gap: 15, padding: 14, backgroundColor: Colors.surface, borderRadius: 8 },
  makeName: { color: Colors.text, fontWeight: '700', fontSize: 14 },
  outlineButton: { borderWidth: 1, borderColor: Colors.purpleBorder, borderRadius: 7, minHeight: 53, justifyContent: 'center', alignItems: 'center', padding: 12, flexDirection: 'row', gap: 9 },
  purpleText: { color: Colors.purple, fontWeight: '600', fontSize: 14 },
  fieldRow: { flexDirection: 'row', alignItems: 'center', padding: 12, backgroundColor: Colors.card, borderRadius: 7 },
  fieldLabel: { color: Colors.textSecondary, fontSize: 12 }, fieldValue: { color: Colors.text, fontSize: 14, marginTop: 5 },
  bottomActions: { paddingHorizontal: 15, paddingVertical: 17, backgroundColor: Colors.background, flexDirection: 'row', alignItems: 'center', gap: 9 },
  moreButton: { flex: 0.85, minHeight: 68 }, filterDot: { position: 'absolute', right: -4, top: -4, width: 11, height: 11, borderRadius: 6, backgroundColor: '#8B4DA5' },
  offersButton: { flex: 1.15, minHeight: 55, borderRadius: 7, backgroundColor: Colors.accent, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  orangeText: { color: Colors.white, fontSize: 15, fontWeight: '700' },
  resultsHeader: { height: 54, paddingHorizontal: 15, flexDirection: 'row', alignItems: 'center', gap: 23, borderBottomWidth: 1, borderColor: Colors.cardBorder },
  resultsTitle: { flex: 1, color: Colors.text, fontSize: 16, fontWeight: '700', textAlign: 'center' },
  saveSearch: { position: 'absolute', bottom: 18, alignSelf: 'center', backgroundColor: Colors.accent, borderRadius: 12, padding: 17, flexDirection: 'row', alignItems: 'center', gap: 9, elevation: 6, shadowOpacity: 0.3, shadowRadius: 6 },
  empty: { padding: 35, gap: 20, alignItems: 'center' }, emptyTitle: { color: Colors.text, fontSize: 19, fontWeight: '600' },
});
