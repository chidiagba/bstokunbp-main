import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import Colors from '@/constants/colors';

interface FilterCardProps {
  icon: React.ComponentType<{ size?: number; color?: string }>;
  label: string;
  value?: string | null;
  onPress: () => void;
}

export default React.memo(function FilterCard({ icon: Icon, label, value, onPress }: FilterCardProps) {
  const active = !!value;
  return (
    <Pressable
      style={[styles.card, active && styles.cardActive]}
      onPress={onPress}
      accessibilityRole="button"
    >
      <View style={[styles.iconWrap, active && styles.iconWrapActive]}>
        <Icon size={18} color={active ? Colors.primary : Colors.accent} />
      </View>
      <Text style={styles.label} numberOfLines={1}>{label}</Text>
      <Text style={[styles.value, active && styles.valueActive]} numberOfLines={1}>
        {value || 'Any'}
      </Text>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: {
    width: '48%',
    backgroundColor: Colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    padding: 14,
  },
  cardActive: {
    borderColor: Colors.accent,
  },
  iconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: Colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  iconWrapActive: {
    backgroundColor: Colors.accent,
  },
  label: {
    color: Colors.text,
    fontSize: 14,
    fontWeight: '700' as const,
    marginBottom: 3,
  },
  value: {
    color: Colors.textMuted,
    fontSize: 12,
    fontWeight: '500' as const,
  },
  valueActive: {
    color: Colors.accent,
    fontWeight: '700' as const,
  },
});
