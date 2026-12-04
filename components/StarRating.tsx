import React, { useCallback } from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import { Star } from 'lucide-react-native';
import Colors from '@/constants/colors';

interface StarRatingProps {
  rating: number;
  size?: number;
  interactive?: boolean;
  onRate?: (rating: number) => void;
  color?: string;
}

export default function StarRating({ rating, size = 16, interactive = false, onRate, color = Colors.accent }: StarRatingProps) {
  const handlePress = useCallback((star: number) => {
    if (interactive && onRate) {
      onRate(star);
    }
  }, [interactive, onRate]);

  return (
    <View style={styles.container}>
      {[1, 2, 3, 4, 5].map(star => (
        <Pressable
          key={star}
          onPress={() => handlePress(star)}
          disabled={!interactive}
          hitSlop={interactive ? 8 : 0}
        >
          <Star
            size={size}
            color={star <= rating ? color : Colors.textMuted}
            fill={star <= rating ? color : 'transparent'}
          />
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    gap: 3,
  },
});
