import React, { useState, useCallback, useRef, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Alert,
  Animated,
} from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  Star,
  CheckCircle,
  MessageSquarePlus,
  X,
  Send,
  Users,
  Award,
} from 'lucide-react-native';
import Colors from '@/constants/colors';
import { useReviews, useDealerReviews } from '@/contexts/ReviewsContext';
import { useVehicles } from '@/hooks/useVehicles';
import { DealerReview } from '@/types/vehicle';
import ReviewCard from '@/components/ReviewCard';
import StarRating from '@/components/StarRating';
import * as Haptics from 'expo-haptics';

export default function DealerScreen() {
  const { name } = useLocalSearchParams<{ name: string }>();
  const dealerName = decodeURIComponent(name ?? '');
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { addReview } = useReviews();
  const { reviews: dealerReviews, rating } = useDealerReviews(dealerName);
  const { data: vehicles = [] } = useVehicles();

  const [showForm, setShowForm] = useState<boolean>(false);
  const [newRating, setNewRating] = useState<number>(0);
  const [newTitle, setNewTitle] = useState<string>('');
  const [newComment, setNewComment] = useState<string>('');
  const [newName, setNewName] = useState<string>('');
  const formSlide = useRef(new Animated.Value(0)).current;

  const dealer = useMemo(() => {
    const vehicle = vehicles.find(v => v.sellerName === dealerName);
    return vehicle ? {
      name: vehicle.sellerName,
      verified: vehicle.sellerVerified,
      location: `${vehicle.city}, ${vehicle.state}`,
      phone: vehicle.sellerPhone,
      listingsCount: vehicles.filter(v => v.sellerName === dealerName).length,
    } : null;
  }, [dealerName, vehicles]);

  const ratingBreakdown = useMemo(() => {
    const breakdown = [0, 0, 0, 0, 0];
    dealerReviews.forEach(r => {
      if (r.rating >= 1 && r.rating <= 5) {
        breakdown[r.rating - 1]++;
      }
    });
    return breakdown.reverse();
  }, [dealerReviews]);

  const openForm = useCallback(() => {
    setShowForm(true);
    Animated.spring(formSlide, {
      toValue: 1,
      useNativeDriver: true,
      friction: 8,
    }).start();
  }, [formSlide]);

  const closeForm = useCallback(() => {
    Animated.timing(formSlide, {
      toValue: 0,
      duration: 200,
      useNativeDriver: true,
    }).start(() => {
      setShowForm(false);
      setNewRating(0);
      setNewTitle('');
      setNewComment('');
      setNewName('');
    });
  }, [formSlide]);

  const handleSubmit = useCallback(() => {
    if (newRating === 0) {
      Alert.alert('Rating Required', 'Please select a star rating.');
      return;
    }
    if (!newName.trim()) {
      Alert.alert('Name Required', 'Please enter your name.');
      return;
    }
    if (!newTitle.trim()) {
      Alert.alert('Title Required', 'Please enter a review title.');
      return;
    }
    if (!newComment.trim()) {
      Alert.alert('Review Required', 'Please write your review.');
      return;
    }

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

    const review: DealerReview = {
      id: `user_${Date.now()}`,
      dealerName,
      reviewerName: newName.trim(),
      rating: newRating,
      title: newTitle.trim(),
      comment: newComment.trim(),
      date: new Date().toISOString().split('T')[0],
      helpful: null,
    };

    addReview(review);
    closeForm();
    Alert.alert('Review Submitted', 'Thank you for your feedback!');
  }, [newRating, newName, newTitle, newComment, dealerName, addReview, closeForm]);

  if (!dealer) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={styles.notFound}>
          <Text style={styles.notFoundText}>Dealer not found</Text>
          <Pressable onPress={() => router.back()} style={styles.goBackBtn}>
            <Text style={styles.goBackText}>Go Back</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const formTranslateY = formSlide.interpolate({
    inputRange: [0, 1],
    outputRange: [400, 0],
  });

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Stack.Screen options={{ headerShown: false }} />

      <ScrollView
        style={styles.container}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 80 }}
      >
        <View style={[styles.headerBg, { paddingTop: insets.top + 8 }]}>
          <Pressable onPress={() => router.back()} style={styles.backBtn} testID="dealer-back">
            <ArrowLeft size={22} color={Colors.white} />
          </Pressable>

          <View style={styles.dealerHeader}>
            <View style={styles.dealerAvatarLarge}>
              <Text style={styles.dealerInitialLarge}>{dealer.name.charAt(0)}</Text>
            </View>
            <View style={styles.dealerNameRow}>
              <Text style={styles.dealerNameLarge}>{dealer.name}</Text>
              {dealer.verified && <CheckCircle size={18} color={Colors.success} />}
            </View>
            <Text style={styles.dealerLocation}>{dealer.location}</Text>

            <View style={styles.statsRow}>
              <View style={styles.statItem}>
                <Star size={16} color={Colors.accent} fill={Colors.accent} />
                <Text style={styles.statValue}>{rating.average || '\u2014'}</Text>
                <Text style={styles.statLabel}>Rating</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Users size={16} color={Colors.accent} />
                <Text style={styles.statValue}>{rating.count}</Text>
                <Text style={styles.statLabel}>Reviews</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Award size={16} color={Colors.accent} />
                <Text style={styles.statValue}>{dealer.listingsCount}</Text>
                <Text style={styles.statLabel}>Listings</Text>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.content}>
          <View style={styles.ratingBreakdownCard}>
            <Text style={styles.sectionTitle}>Rating Breakdown</Text>
            {ratingBreakdown.map((count, idx) => {
              const starNum = 5 - idx;
              const pct = rating.count > 0 ? (count / rating.count) * 100 : 0;
              return (
                <View key={starNum} style={styles.breakdownRow}>
                  <Text style={styles.breakdownStar}>{starNum}</Text>
                  <Star size={12} color={Colors.accent} fill={Colors.accent} />
                  <View style={styles.breakdownBarBg}>
                    <View style={[styles.breakdownBarFill, { width: `${pct}%` }]} />
                  </View>
                  <Text style={styles.breakdownCount}>{count}</Text>
                </View>
              );
            })}
          </View>

          <View style={styles.reviewsHeader}>
            <Text style={styles.sectionTitle}>Reviews ({dealerReviews.length})</Text>
          </View>

          {dealerReviews.length === 0 ? (
            <View style={styles.emptyReviews}>
              <MessageSquarePlus size={40} color={Colors.textMuted} />
              <Text style={styles.emptyText}>No reviews yet</Text>
              <Text style={styles.emptySubText}>Be the first to review this dealer</Text>
            </View>
          ) : (
            dealerReviews.map(review => (
              <ReviewCard key={review.id} review={review} />
            ))
          )}
        </View>
      </ScrollView>

      {showForm && (
        <Animated.View
          style={[
            styles.formOverlay,
            { paddingBottom: insets.bottom + 16, transform: [{ translateY: formTranslateY }] },
          ]}
        >
          <View style={styles.formHeader}>
            <Text style={styles.formTitle}>Write a Review</Text>
            <Pressable onPress={closeForm} style={styles.closeFormBtn}>
              <X size={20} color={Colors.text} />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} style={styles.formScroll}>
            <Text style={styles.formLabel}>Your Rating</Text>
            <View style={styles.ratingPicker}>
              <StarRating rating={newRating} size={32} interactive onRate={setNewRating} />
              <Text style={styles.ratingPickerText}>
                {newRating === 0 ? 'Tap to rate' : `${newRating} star${newRating > 1 ? 's' : ''}`}
              </Text>
            </View>

            <Text style={styles.formLabel}>Your Name</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter your name"
              placeholderTextColor={Colors.textMuted}
              value={newName}
              onChangeText={setNewName}
              testID="review-name-input"
            />

            <Text style={styles.formLabel}>Review Title</Text>
            <TextInput
              style={styles.input}
              placeholder="Summarize your experience"
              placeholderTextColor={Colors.textMuted}
              value={newTitle}
              onChangeText={setNewTitle}
              testID="review-title-input"
            />

            <Text style={styles.formLabel}>Your Review</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Share details of your experience with this dealer..."
              placeholderTextColor={Colors.textMuted}
              value={newComment}
              onChangeText={setNewComment}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              testID="review-comment-input"
            />

            <Pressable
              onPress={handleSubmit}
              style={({ pressed }) => [styles.submitBtn, pressed && styles.submitBtnPressed]}
              testID="submit-review-btn"
            >
              <Send size={18} color={Colors.primary} />
              <Text style={styles.submitBtnText}>Submit Review</Text>
            </Pressable>
          </ScrollView>
        </Animated.View>
      )}

      {!showForm && (
        <View style={[styles.fabContainer, { bottom: insets.bottom + 16 }]}>
          <Pressable
            onPress={openForm}
            style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}
            testID="write-review-fab"
          >
            <MessageSquarePlus size={22} color={Colors.primary} />
            <Text style={styles.fabText}>Write Review</Text>
          </Pressable>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  notFound: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notFoundText: {
    color: Colors.text,
    fontSize: 18,
    fontWeight: '600' as const,
    marginBottom: 16,
  },
  goBackBtn: {
    backgroundColor: Colors.accent,
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 12,
  },
  goBackText: {
    color: Colors.primary,
    fontWeight: '700' as const,
  },
  headerBg: {
    backgroundColor: Colors.secondary,
    paddingHorizontal: 20,
    paddingBottom: 24,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  dealerHeader: {
    alignItems: 'center',
  },
  dealerAvatarLarge: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  dealerInitialLarge: {
    fontSize: 30,
    fontWeight: '800' as const,
    color: Colors.primary,
  },
  dealerNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  dealerNameLarge: {
    fontSize: 22,
    fontWeight: '800' as const,
    color: Colors.text,
  },
  dealerLocation: {
    fontSize: 14,
    color: Colors.textSecondary,
    marginBottom: 20,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 20,
    width: '100%',
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  statValue: {
    fontSize: 18,
    fontWeight: '800' as const,
    color: Colors.text,
  },
  statLabel: {
    fontSize: 11,
    color: Colors.textMuted,
  },
  statDivider: {
    width: 1,
    height: 32,
    backgroundColor: Colors.cardBorder,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  ratingBreakdownCard: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700' as const,
    color: Colors.text,
    marginBottom: 14,
  },
  breakdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  breakdownStar: {
    fontSize: 13,
    fontWeight: '600' as const,
    color: Colors.text,
    width: 14,
    textAlign: 'center',
  },
  breakdownBarBg: {
    flex: 1,
    height: 8,
    backgroundColor: Colors.primaryLight,
    borderRadius: 4,
    overflow: 'hidden',
  },
  breakdownBarFill: {
    height: '100%',
    backgroundColor: Colors.accent,
    borderRadius: 4,
  },
  breakdownCount: {
    fontSize: 12,
    color: Colors.textMuted,
    width: 24,
    textAlign: 'right',
  },
  reviewsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  emptyReviews: {
    alignItems: 'center',
    paddingVertical: 40,
    gap: 8,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '600' as const,
    color: Colors.textSecondary,
  },
  emptySubText: {
    fontSize: 13,
    color: Colors.textMuted,
  },
  fabContainer: {
    position: 'absolute',
    right: 20,
    left: 20,
  },
  fab: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: Colors.accent,
    paddingVertical: 16,
    borderRadius: 16,
    shadowColor: Colors.accent,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  fabPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.97 }],
  },
  fabText: {
    fontSize: 16,
    fontWeight: '700' as const,
    color: Colors.primary,
  },
  formOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Colors.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 16,
    maxHeight: '80%',
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: Colors.cardBorder,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 10,
  },
  formHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  formTitle: {
    fontSize: 18,
    fontWeight: '700' as const,
    color: Colors.text,
  },
  closeFormBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  formScroll: {
    flexGrow: 0,
  },
  formLabel: {
    fontSize: 13,
    fontWeight: '600' as const,
    color: Colors.textSecondary,
    marginBottom: 8,
    marginTop: 4,
  },
  ratingPicker: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 16,
    backgroundColor: Colors.primaryLight,
    padding: 14,
    borderRadius: 14,
  },
  ratingPickerText: {
    fontSize: 14,
    color: Colors.textMuted,
  },
  input: {
    backgroundColor: Colors.inputBg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.inputBorder,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: Colors.text,
    marginBottom: 14,
  },
  textArea: {
    minHeight: 100,
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: Colors.accent,
    paddingVertical: 16,
    borderRadius: 14,
    marginTop: 4,
    marginBottom: 16,
  },
  submitBtnPressed: {
    opacity: 0.85,
  },
  submitBtnText: {
    fontSize: 16,
    fontWeight: '700' as const,
    color: Colors.primary,
  },
});
