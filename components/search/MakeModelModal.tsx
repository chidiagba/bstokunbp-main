import React, { useMemo, useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Modal,
  FlatList,
  TextInput,
  Switch,
  Linking,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, ChevronLeft, ChevronRight, Search as SearchIcon } from 'lucide-react-native';
import BrandLogo from '@/components/BrandLogo';
import MakeGrid from '@/components/search/MakeGrid';
import Colors from '@/constants/colors';
import { BRAND_MODELS } from '@/constants/vehicleOptions';
import { Vehicle } from '@/types/vehicle';
import { vehicleNameKey } from '@/lib/vehicleSearch';

interface MakeModelModalProps {
  visible: boolean;
  initialMake: string | null;
  initialModel: string | null;
  vehicles: Vehicle[];
  recentMakes: string[];
  excludeNew: boolean;
  onExcludeNewChange: (value: boolean) => void;
  onApply: (make: string | null, model: string | null) => void;
  onClose: () => void;
}

const ALL_MAKES = Object.keys(BRAND_MODELS).sort((a, b) => a.localeCompare(b));
const MODEL_INDEX = Object.entries(BRAND_MODELS).flatMap(([make, models]) =>
  models.map(model => ({ make, model, key: vehicleNameKey(`${make} ${model}`) }))
);

export default function MakeModelModal({
  visible,
  initialMake,
  initialModel,
  vehicles,
  recentMakes,
  excludeNew,
  onExcludeNewChange,
  onApply,
  onClose,
}: MakeModelModalProps) {
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState<'make' | 'model'>('make');
  const [draftMake, setDraftMake] = useState<string | null>(initialMake);
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (visible) {
      setDraftMake(initialMake);
      setQuery('');
      setStep(initialMake ? 'model' : 'make');
    }
  }, [visible, initialMake]);

  const makeCount = useCallback((make: string) => {
    const q = vehicleNameKey(make);
    return vehicles.filter(v => vehicleNameKey(v.make) === q).length;
  }, [vehicles]);

  const modelCount = useCallback((make: string, model: string) => {
    const qm = vehicleNameKey(make);
    const qmodel = vehicleNameKey(model);
    return vehicles.filter(v => vehicleNameKey(v.make) === qm && vehicleNameKey(v.model) === qmodel).length;
  }, [vehicles]);

  const filteredMakes = useMemo(() => {
    if (!query.trim()) return [...new Set([...ALL_MAKES, ...vehicles.map(v => v.make)])].sort();
    const q = query.trim().toLowerCase();
    return [...new Set([...ALL_MAKES, ...vehicles.map(v => v.make)])].sort().filter(m => vehicleNameKey(m).includes(vehicleNameKey(q)));
  }, [query, vehicles]);

  const makeResults = useMemo(() => {
    const makes: { make: string; model?: string }[] = filteredMakes.map(make => ({ make }));
    const key = vehicleNameKey(query);
    if (key.length < 2) return makes;
    return [...makes, ...MODEL_INDEX.filter(item => item.key.includes(key)).slice(0, 100)];
  }, [filteredMakes, query]);

  const models = useMemo(() => draftMake ? [...new Set([...(BRAND_MODELS[draftMake] ?? []), ...vehicles.filter(v => vehicleNameKey(v.make) === vehicleNameKey(draftMake)).map(v => v.model)])].sort() : [], [draftMake, vehicles]);
  const filteredModels = useMemo(() => {
    if (!query.trim()) return models;
    const q = query.trim().toLowerCase();
    return models.filter(m => vehicleNameKey(m).includes(vehicleNameKey(q)));
  }, [models, query]);

  const selectMake = (make: string) => {
    setDraftMake(make);
    setQuery('');
    setStep('model');
  };

  const selectModel = (model: string | null) => {
    onApply(draftMake, model);
    onClose();
  };

  const handleBack = () => {
    setQuery('');
    setStep('make');
  };

  const handleClose = () => {
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={handleClose}>
      <View style={styles.overlay}>
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 10, paddingTop: insets.top + 12 }]}>
          <View style={styles.header}>
            {step === 'model' ? (
              <Pressable onPress={handleBack} hitSlop={12} style={styles.backBtn}>
                <ChevronLeft size={22} color={Colors.text} />
              </Pressable>
            ) : (
              <View style={styles.backBtn} />
            )}
            <Text style={styles.title}>
              {step === 'make' ? 'All Makes' : `${draftMake} Models`}
            </Text>
            <Pressable onPress={handleClose} hitSlop={12}>
              <X size={22} color={Colors.text} />
            </Pressable>
          </View>

          <View style={styles.searchBox}>
            <SearchIcon size={16} color={Colors.textMuted} />
            <TextInput
              style={styles.searchInput}
              value={query}
              onChangeText={setQuery}
              placeholder={step === 'make' ? 'Search make or model (e.g. Avante)' : 'Search model'}
              placeholderTextColor={Colors.textMuted}
              autoCapitalize="none"
            />
          </View>

          <Text style={{ color: Colors.textSecondary, fontSize: 12, paddingHorizontal: 24, paddingBottom: 8 }} onPress={() => void Linking.openURL('https://vehiclesdb.com')}>Vehicle data by VehiclesDB</Text>
          {step === 'make' ? (
            <FlatList
              data={makeResults}
              keyExtractor={item => JSON.stringify([item.make, item.model])}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              showsVerticalScrollIndicator
              ListHeaderComponent={<>
              <View style={styles.toggleRow}>
                <Text style={styles.toggleLabel}>Exclude Brand New</Text>
                <Switch
                  value={excludeNew}
                  onValueChange={onExcludeNewChange}
                  trackColor={{ false: Colors.secondary, true: Colors.accent }}
                  thumbColor={Colors.white}
                />
              </View>

              {recentMakes.length > 0 && !query.trim() && (
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>Last searched by you</Text>
                  <View style={styles.chipRow}>
                    {recentMakes.map(make => (
                      <Pressable key={make} style={styles.chip} onPress={() => selectMake(make)}>
                        <Text style={styles.chipText}>{make}</Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              )}

              {!query.trim() && (
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>Popular</Text>
                  <View style={{ paddingHorizontal: 24 }}><MakeGrid onSelect={selectMake} /></View>
                </View>
              )}

              <Text style={styles.sectionTitle}>{query.trim() ? 'Matching makes and models' : 'All Makes'}</Text>
              </>}
              renderItem={({ item: { make, model } }) => (
                <Pressable accessibilityRole="button" accessibilityLabel={model ? `${make} ${model}` : make} style={styles.option} onPress={() => { if (model) { onApply(make, model); onClose(); } else selectMake(make); }}>
                  <BrandLogo make={make} size={33} />
                  <Text style={[styles.optionLabel, draftMake === make && styles.optionLabelActive]}>{make}{model ? ` · ${model}` : ''}</Text>
                  <ChevronRight size={19} color={Colors.textMuted} />
                </Pressable>
              )}
              ListEmptyComponent={<Text style={styles.optionLabel}>No matching makes or models. Try a different name.</Text>}
            />
          ) : (
            <FlatList
              ListEmptyComponent={<Text style={styles.optionLabel}>No matching models. Try a different name.</Text>}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              showsVerticalScrollIndicator
              data={filteredModels}
              keyExtractor={(item) => item}
              ListHeaderComponent={
                !query.trim() ? (
                  <Pressable style={styles.option} onPress={() => selectModel(null)}>
                    <Text style={[styles.optionLabel, !initialModel && styles.optionLabelActive]}>
                      All models
                    </Text>
                    <Text style={styles.optionCount}>{draftMake ? makeCount(draftMake) : 0}</Text>
                  </Pressable>
                ) : null
              }
              renderItem={({ item }) => (
                <Pressable style={styles.option} onPress={() => selectModel(item)}>
                  <Text style={[styles.optionLabel, initialModel === item && styles.optionLabelActive]}>
                    {item}
                  </Text>
                  <Text style={styles.optionCount}>{draftMake ? modelCount(draftMake, item) : 0}</Text>
                </Pressable>
              )}
            />
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: Colors.overlay,
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Colors.primary,
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    height: '100%',
    paddingTop: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 14,
  },
  backBtn: {
    width: 22,
  },
  title: {
    fontSize: 15,
    fontWeight: '700' as const,
    color: Colors.text,
    flex: 1,
    textAlign: 'center',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.inputBg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.inputBorder,
    marginHorizontal: 20,
    paddingHorizontal: 12,
    height: 44,
    gap: 8,
    marginBottom: 8,
  },
  searchInput: {
    flex: 1,
    color: Colors.text,
    fontSize: 14,
  },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.cardBorder,
  },
  toggleLabel: {
    fontSize: 15,
    color: Colors.text,
    fontWeight: '500' as const,
  },
  section: {
    paddingTop: 16,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700' as const,
    color: Colors.textMuted,
    textTransform: 'none' as const,
    paddingHorizontal: 20,
    marginBottom: 10,
    letterSpacing: 0.5,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 20,
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: Colors.secondary,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  chipText: {
    color: Colors.textSecondary,
    fontSize: 13,
    fontWeight: '600' as const,
  },
  popularGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 20,
    gap: 14,
  },
  popularTile: {
    width: '20%',
    alignItems: 'center',
  },
  popularBadge: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: Colors.secondary,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  popularBadgeText: {
    color: Colors.accent,
    fontSize: 18,
    fontWeight: '800' as const,
  },
  popularLabel: {
    color: Colors.textSecondary,
    fontSize: 11,
    fontWeight: '500' as const,
  },
  option: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.cardBorder,
  },
  optionLabel: {
    flex: 1,
    marginLeft: 14,
    fontSize: 15,
    color: Colors.textSecondary,
  },
  optionLabelActive: {
    color: Colors.accent,
    fontWeight: '700' as const,
  },
  optionCount: {
    fontSize: 12,
    color: Colors.textMuted,
  },
});
