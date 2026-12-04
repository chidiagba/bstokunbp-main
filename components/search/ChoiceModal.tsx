import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, Pressable, Modal, FlatList, TextInput } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, Check, Search as SearchIcon } from 'lucide-react-native';
import Colors from '@/constants/colors';

export interface ChoiceOption {
  label: string;
  value: string;
  count?: number;
}

export const CHOICE_ANY_VALUE = '__any__';

interface ChoiceModalProps {
  visible: boolean;
  title: string;
  options: ChoiceOption[];
  multi?: boolean;
  selected: string[];
  searchable?: boolean;
  onApply: (values: string[]) => void;
  onClose: () => void;
}

export default function ChoiceModal({
  visible,
  title,
  options,
  multi = false,
  selected,
  searchable = false,
  onApply,
  onClose,
}: ChoiceModalProps) {
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState<string[]>(selected);
  const [query, setQuery] = useState('');

  React.useEffect(() => {
    if (visible) {
      setDraft(selected);
      setQuery('');
    }
  }, [visible, selected]);

  const filteredOptions = useMemo(() => {
    if (!query.trim()) return options;
    const q = query.trim().toLowerCase();
    return options.filter(o => o.label.toLowerCase().includes(q));
  }, [options, query]);

  const toggle = (value: string) => {
    if (multi) {
      setDraft(prev => prev.includes(value) ? prev.filter(v => v !== value) : [...prev, value]);
    } else {
      const next = value === CHOICE_ANY_VALUE || draft.includes(value) ? [] : [value];
      setDraft(next);
      onApply(next);
      onClose();
    }
  };

  const handleApply = () => {
    onApply(draft);
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 20 }]}>
          <View style={styles.header}>
            <Text style={styles.title}>{title}</Text>
            <Pressable onPress={onClose} hitSlop={12}>
              <X size={22} color={Colors.text} />
            </Pressable>
          </View>

          {searchable && (
            <View style={styles.searchBox}>
              <SearchIcon size={16} color={Colors.textMuted} />
              <TextInput
                style={styles.searchInput}
                value={query}
                onChangeText={setQuery}
                placeholder={`Search ${title.toLowerCase()}`}
                placeholderTextColor={Colors.textMuted}
                autoCapitalize="none"
              />
            </View>
          )}

          <FlatList
            data={filteredOptions}
            keyExtractor={(item) => item.value}
            style={styles.list}
            renderItem={({ item }) => {
              const isSelected = item.value === CHOICE_ANY_VALUE
                ? draft.length === 0
                : draft.includes(item.value);
              return (
                <Pressable style={styles.option} onPress={() => toggle(item.value)}>
                  <Text style={[styles.optionLabel, isSelected && styles.optionLabelActive]}>
                    {item.label}
                  </Text>
                  <View style={styles.optionRight}>
                    {item.count !== undefined && (
                      <Text style={styles.optionCount}>{item.count}</Text>
                    )}
                    {isSelected && (
                      <View style={styles.checkWrap}>
                        <Check size={14} color={Colors.primary} />
                      </View>
                    )}
                  </View>
                </Pressable>
              );
            }}
          />

          {multi && (
            <Pressable style={styles.applyButton} onPress={handleApply}>
              <Text style={styles.applyButtonText}>Apply</Text>
            </Pressable>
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
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '80%',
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
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    color: Colors.text,
    fontSize: 14,
  },
  list: {
    flexGrow: 0,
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
    fontSize: 15,
    color: Colors.textSecondary,
  },
  optionLabelActive: {
    color: Colors.accent,
    fontWeight: '700' as const,
  },
  optionRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  optionCount: {
    fontSize: 12,
    color: Colors.textMuted,
  },
  checkWrap: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyButton: {
    marginHorizontal: 20,
    marginTop: 12,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    backgroundColor: Colors.accent,
  },
  applyButtonText: {
    color: Colors.primary,
    fontSize: 15,
    fontWeight: '700' as const,
  },
});
