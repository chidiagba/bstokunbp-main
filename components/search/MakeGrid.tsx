import React from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import BrandLogo from '@/components/BrandLogo';
import Colors from '@/constants/colors';
export const VIDEO_MAKES = ['Volkswagen', 'Mercedes-Benz', 'BMW', 'Audi', 'Skoda', 'Ford', 'Opel', 'Hyundai'];
export default function MakeGrid({ onSelect }: { onSelect: (make: string) => void }) {
  return <View style={styles.grid}>{VIDEO_MAKES.map(make => <Pressable key={make} accessibilityRole="button" accessibilityLabel={`Select ${make}`} style={styles.tile} onPress={() => onSelect(make)}><BrandLogo make={make} /></Pressable>)}</View>;
}
const styles = StyleSheet.create({ grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 }, tile: { width: '22%', flexGrow: 1, height: 68, backgroundColor: Colors.surface, borderRadius: 8, alignItems: 'center', justifyContent: 'center' } });
