import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, Pressable, Modal, FlatList } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import Colors from '@/constants/colors';

interface YearRangeModalProps {
  visible: boolean;
  yearFrom: number | null;
  yearTo: number | null;
  onApply: (yearFrom: number | null, yearTo: number | null) => void;
  onClose: () => void;
}

const CURRENT_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: CURRENT_YEAR - 1989 }, (_, i) => CURRENT_YEAR - i);

export default function YearRangeModal({ visible, yearFrom, yearTo, onApply, onClose }: YearRangeModalProps) {
  const insets = useSafeAreaInsets();
  const [from, setFrom] = useState<number | null>(yearFrom);
  const [to, setTo] = useState<number | null>(yearTo);

  useEffect(() => {
    if (visible) {
      setFrom(yearFrom);
      setTo(yearTo);
    }
  }, [visible, yearFrom, yearTo]);

  const fromOptions = useMemo(() => [null, ...YEARS], []);
  const toOptions = useMemo(() => [null, ...YEARS], []);

  const handleApply = () => {
    onApply(from, to);
    onClose();
  };

  const handleClear = () => {
    setFrom(null);
    setTo(null);
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 20 }]}>
          <View style={styles.header}>
            <Text style={styles.title}>Year</Text>
            <Pressable onPress={onClose} hitSlop={12}>
              <X size={22} color={Colors.text} />
            </Pressable>
          </View>

          <View style={styles.columns}>
            <View style={styles.column}>
              <Text style={styles.columnLabel}>From</Text>
              <FlatList
                data={fromOptions}
                keyExtractor={(item) => `from-${item ?? 'any'}`}
                renderItem={({ item }) => (
                  <Pressable
                    style={[styles.row, from === item && styles.rowActive]}
                    onPress={() => setFrom(item)}
                  >
                    <Text style={[styles.rowText, from === item && styles.rowTextActive]}>
                      {item ?? 'Any'}
                    </Text>
                  </Pressable>
                )}
              />
            </View>
            <View style={styles.column}>
              <Text style={styles.columnLabel}>To</Text>
              <FlatList
                data={toOptions}
                keyExtractor={(item) => `to-${item ?? 'any'}`}
                renderItem={({ item }) => (
                  <Pressable
                    style={[styles.row, to === item && styles.rowActive]}
                    onPress={() => setTo(item)}
                  >
                    <Text style={[styles.rowText, to === item && styles.rowTextActive]}>
                      {item ?? 'Any'}
                    </Text>
                  </Pressable>
                )}
              />
            </View>
          </View>

          <View style={styles.footer}>
            <Pressable onPress={handleClear} hitSlop={8}>
              <Text style={styles.clearText}>Clear</Text>
            </Pressable>
            <Pressable style={styles.applyButton} onPress={handleApply}>
              <Text style={styles.applyButtonText}>Apply</Text>
            </Pressable>
          </View>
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
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    height: '70%',
    paddingTop: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 14,
  },
  title: {
    fontSize: 19,
    fontWeight: '700' as const,
    color: Colors.text,
  },
  columns: {
    flex: 1,
    flexDirection: 'row',
  },
  column: {
    flex: 1,
  },
  columnLabel: {
    fontSize: 13,
    fontWeight: '700' as const,
    color: Colors.textMuted,
    textTransform: 'uppercase' as const,
    paddingHorizontal: 20,
    marginBottom: 8,
    letterSpacing: 0.5,
  },
  row: {
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  rowActive: {
    backgroundColor: Colors.card,
  },
  rowText: {
    fontSize: 15,
    color: Colors.textSecondary,
  },
  rowTextActive: {
    color: Colors.accent,
    fontWeight: '700' as const,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: Colors.cardBorder,
  },
  clearText: {
    color: Colors.textSecondary,
    fontSize: 14,
    fontWeight: '600' as const,
  },
  applyButton: {
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: Colors.accent,
  },
  applyButtonText: {
    color: Colors.primary,
    fontSize: 15,
    fontWeight: '700' as const,
  },
});
