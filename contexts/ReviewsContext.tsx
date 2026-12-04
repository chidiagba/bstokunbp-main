import { useState, useEffect, useCallback, useMemo } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useMutation, useQuery } from '@tanstack/react-query';
import createContextHook from '@nkzw/create-context-hook';
import { DealerReview } from '@/types/vehicle';
import { supabase } from '@/lib/supabase';

const REVIEWS_KEY = 'naija_auto_reviews';

type SupabaseReviewRow = {
  id: string;
  reviewer_id: string;
  dealer_id: string;
  listing_id?: string | null;
  rating: number;
  comment: string;
  created_at: string;
};

type SupabaseDealerRow = {
  id: string;
  business_name: string;
};

type SupabaseProfileRow = {
  id: string;
  full_name: string;
};

function normalizeReview(
  row: SupabaseReviewRow,
  dealersById: Map<string, SupabaseDealerRow>,
  profilesById: Map<string, SupabaseProfileRow>
): DealerReview {
  const dealer = dealersById.get(row.dealer_id);
  const reviewer = profilesById.get(row.reviewer_id);

  return {
    id: row.id,
    dealerName: dealer?.business_name ?? 'Dealer',
    reviewerName: reviewer?.full_name ?? 'Anonymous',
    rating: row.rating,
    title: row.comment.slice(0, 48) || 'Review',
    comment: row.comment,
    date: row.created_at.split('T')[0],
    vehiclePurchased: row.listing_id ?? undefined,
    helpful: null,
  };
}

function mergeReviews(primary: DealerReview[], secondary: DealerReview[]) {
  const seen = new Set(primary.map((review) => review.id));
  return [...primary, ...secondary.filter((review) => !seen.has(review.id))];
}

async function fetchRemoteReviews(): Promise<DealerReview[]> {
  const [{ data: reviews, error: reviewsError }, { data: dealers }, { data: profiles }] = await Promise.all([
    supabase
      .from('reviews')
      .select('*')
      .order('created_at', { ascending: false, nullsFirst: false }),
    supabase.from('dealers').select('id, business_name'),
    supabase.from('profiles').select('id, full_name'),
  ]);

  if (reviewsError) {
    throw reviewsError;
  }

  const dealersById = new Map((dealers ?? []).map((dealer) => [dealer.id, dealer as SupabaseDealerRow]));
  const profilesById = new Map((profiles ?? []).map((profile) => [profile.id, profile as SupabaseProfileRow]));

  return (reviews ?? []).map((row) => normalizeReview(row as SupabaseReviewRow, dealersById, profilesById));
}

export const [ReviewsProvider, useReviews] = createContextHook(() => {
  const [reviews, setReviews] = useState<DealerReview[]>([]);

  const reviewsQuery = useQuery({
    queryKey: ['reviews'],
    queryFn: async () => {
      const stored = await AsyncStorage.getItem(REVIEWS_KEY);
      const userReviews = stored ? (JSON.parse(stored) as DealerReview[]) : [];

      try {
        const remoteReviews = await fetchRemoteReviews();
        if (remoteReviews.length > 0) {
          return mergeReviews(remoteReviews, userReviews);
        }
      } catch {
        // Fall back to bundled data and local user reviews if Supabase is not ready yet.
      }

      return userReviews;
    },
  });

  const syncMutation = useMutation({
    mutationFn: async (review: DealerReview) => {
      try {
        const [{ data: authResult }, { data: dealers }] = await Promise.all([
          supabase.auth.getUser(),
          supabase.from('dealers').select('id, business_name'),
        ]);

        const userId = authResult.user?.id;

        if (userId) {
          const dealerByName = new Map((dealers ?? []).map((dealer) => [dealer.business_name, dealer.id]));
          const dealerId = dealerByName.get(review.dealerName);

          if (dealerId) {
            const { error } = await supabase.from('reviews').insert({
              reviewer_id: userId,
              dealer_id: dealerId,
              listing_id: review.vehiclePurchased ?? null,
              rating: review.rating,
              comment: review.comment,
            });

            if (!error) {
              return review;
            }
          }
        }
      } catch {
        // Keep local persistence as the compatibility fallback.
      }

      const stored = await AsyncStorage.getItem(REVIEWS_KEY);
      const existing = stored ? (JSON.parse(stored) as DealerReview[]) : [];
      const updated = mergeReviews([review], existing);
      await AsyncStorage.setItem(REVIEWS_KEY, JSON.stringify(updated));
      return review;
    },
  });

  useEffect(() => {
    if (reviewsQuery.data) {
      setReviews(reviewsQuery.data);
    }
  }, [reviewsQuery.data]);

  const addReview = useCallback((review: DealerReview) => {
    setReviews(prev => {
      const updated = [review, ...prev];
      syncMutation.mutate(review);
      return updated;
    });
  }, [syncMutation]);

  const getReviewsForDealer = useCallback((dealerName: string) => {
    return reviews.filter(r => r.dealerName === dealerName);
  }, [reviews]);

  const getDealerRating = useCallback((dealerName: string) => {
    const dealerReviews = reviews.filter(r => r.dealerName === dealerName);
    if (dealerReviews.length === 0) return { average: 0, count: 0 };
    const sum = dealerReviews.reduce((acc, r) => acc + r.rating, 0);
    return {
      average: Math.round((sum / dealerReviews.length) * 10) / 10,
      count: dealerReviews.length,
    };
  }, [reviews]);

  return { reviews, addReview, getReviewsForDealer, getDealerRating };
});

export function useDealerReviews(dealerName: string) {
  const { getReviewsForDealer, getDealerRating } = useReviews();
  const dealerReviews = useMemo(() => getReviewsForDealer(dealerName), [getReviewsForDealer, dealerName]);
  const rating = useMemo(() => getDealerRating(dealerName), [getDealerRating, dealerName]);
  return { reviews: dealerReviews, rating };
}
