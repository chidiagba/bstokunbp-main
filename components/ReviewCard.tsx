import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { ThumbsUp, Car } from 'lucide-react-native';
import Colors from '@/constants/colors';
import StarRating from '@/components/StarRating';
import { DealerReview } from '@/types/vehicle';

interface ReviewCardProps {
  review: DealerReview;
}

function formatDate(dateStr: string): string {
  const date = new Date(dateStr);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
}

export default React.memo(function ReviewCard({ review }: ReviewCardProps) {
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.avatarCircle}>
          <Text style={styles.avatarText}>{review.reviewerName.charAt(0)}</Text>
        </View>
        <View style={styles.headerInfo}>
          <Text style={styles.reviewerName}>{review.reviewerName}</Text>
          <Text style={styles.reviewDate}>{formatDate(review.date)}</Text>
        </View>
        <StarRating rating={review.rating} size={14} />
      </View>

      <Text style={styles.reviewTitle}>{review.title}</Text>
      <Text style={styles.reviewComment}>{review.comment}</Text>

      {review.vehiclePurchased && (
        <View style={styles.vehicleTag}>
          <Car size={12} color={Colors.accent} />
          <Text style={styles.vehicleTagText}>{review.vehiclePurchased}</Text>
        </View>
      )}

      {review.helpful !== null ? (
        <View style={styles.footer}>
          <View style={styles.helpfulRow}>
            <ThumbsUp size={13} color={Colors.textMuted} />
            <Text style={styles.helpfulText}>{review.helpful} found helpful</Text>
          </View>
        </View>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    marginBottom: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  avatarCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.accent,
  },
  avatarText: {
    fontSize: 16,
    fontWeight: '700' as const,
    color: Colors.accent,
  },
  headerInfo: {
    flex: 1,
    marginLeft: 10,
  },
  reviewerName: {
    fontSize: 14,
    fontWeight: '600' as const,
    color: Colors.text,
  },
  reviewDate: {
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 2,
  },
  reviewTitle: {
    fontSize: 15,
    fontWeight: '700' as const,
    color: Colors.text,
    marginBottom: 6,
  },
  reviewComment: {
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 20,
    marginBottom: 10,
  },
  vehicleTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    alignSelf: 'flex-start',
    marginBottom: 10,
  },
  vehicleTagText: {
    fontSize: 11,
    color: Colors.accentLight,
    fontWeight: '500' as const,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.cardBorder,
  },
  helpfulRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  helpfulText: {
    fontSize: 12,
    color: Colors.textMuted,
  },
});
