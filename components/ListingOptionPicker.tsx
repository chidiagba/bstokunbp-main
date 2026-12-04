import React, { useMemo, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Colors from '@/constants/colors';

interface Props {
  title: string;
  options: readonly string[];
  value: string;
  allowCustom?: boolean;
  onSelect: (value: string) => void;
  onClose: () => void;
}

export default function ListingOptionPicker({ title, options, value, allowCustom, onSelect, onClose }: Props) {
  const [query, setQuery] = useState('');
  const filtered = useMemo(() => options.filter(option => option.toLowerCase().includes(query.trim().toLowerCase())), [options, query]);
  const custom = query.trim();
  return <Modal transparent animationType="fade" onRequestClose={onClose}>
    <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close options" />
      <View style={styles.card}>
        <View style={styles.header}><Text style={styles.title}>{title}</Text><Pressable onPress={onClose} accessibilityRole="button"><Text style={styles.text}>Close</Text></Pressable></View>
        <TextInput accessibilityLabel={`Search ${title}`} placeholder={allowCustom ? 'Search or enter a missing name' : 'Search options'} placeholderTextColor={Colors.textMuted} value={query} onChangeText={setQuery} autoCorrect={false} style={styles.input} />
        <FlatList data={filtered} keyExtractor={item => item} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator style={styles.list}
          renderItem={({ item }) => <Pressable accessibilityRole="button" accessibilityState={{ selected: item === value }} onPress={() => onSelect(item)} style={[styles.option, item === value && styles.selected]}><Text style={styles.text}>{item === value ? '✓ ' : ''}{item}</Text></Pressable>}
          ListEmptyComponent={<Text style={styles.text}>No matching options</Text>}
          ListFooterComponent={allowCustom && custom && !options.some(option => option.toLowerCase() === custom.toLowerCase()) ? <Pressable style={styles.option} onPress={() => onSelect(custom)}><Text style={styles.text}>Use “{custom}”</Text></Pressable> : null}
        />
        {allowCustom && <Text style={styles.credit} onPress={() => void Linking.openURL('https://vehiclesdb.com')}>Vehicle data by VehiclesDB · Missing name? Type it above.</Text>}
      </View>
    </KeyboardAvoidingView>
  </Modal>;
}
const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', padding: 20, backgroundColor: Colors.overlay },
  card: { height: '75%', backgroundColor: Colors.primary, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: Colors.cardBorder },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  title: { color: Colors.text, fontSize: 20, fontWeight: '700' },
  input: { color: Colors.text, borderWidth: 1, borderColor: Colors.cardBorder, borderRadius: 8, padding: 12, marginBottom: 12 },
  list: { flex: 1 }, option: { padding: 14, borderRadius: 10 }, selected: { backgroundColor: Colors.accent },
  text: { color: Colors.text, fontSize: 16 }, credit: { color: Colors.textSecondary, fontSize: 12, paddingTop: 10 },
});
