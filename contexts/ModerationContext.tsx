import { useCallback, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import createContextHook from '@nkzw/create-context-hook';
import { supabase } from '@/lib/supabase';

const TERMS_KEY = 'bstokunbo_terms_accepted_v1';
const BLOCKED_USERS_KEY = 'bstokunbo_blocked_users_v1';
const HIDDEN_LISTINGS_KEY = 'bstokunbo_hidden_listings_v1';

const MISSING_RELATION_CODES = new Set(['42P01', 'PGRST204', 'PGRST205']);
const unavailableTables = new Set<string>();

export type ReportReason =
  | 'spam'
  | 'harassment'
  | 'hate'
  | 'nudity'
  | 'fraud'
  | 'misinformation'
  | 'other';

type ReportListingInput = {
  listingId: string;
  listingTitle: string;
  listingOwnerId: string;
  reason: ReportReason;
  details?: string;
};

type BlockUserInput = {
  blockedUserId: string;
  blockedUserName: string;
  listingId?: string;
  listingTitle?: string;
  reason?: ReportReason;
};

type BlockedUser = {
  userId: string;
  name: string;
  blockedAt: string;
};

function isMissingRelationError(error: unknown) {
  if (!error || typeof error !== 'object') {
    return false;
  }

  const maybeError = error as { code?: string; message?: string };
  return (
    MISSING_RELATION_CODES.has(maybeError.code ?? '') ||
    /relation .* does not exist/i.test(maybeError.message ?? '') ||
    /could not find the table .* in the schema cache/i.test(maybeError.message ?? '')
  );
}

async function runTableAction<T>(table: string, action: () => Promise<T>) {
  if (unavailableTables.has(table)) {
    return null;
  }

  try {
    return await action();
  } catch (error) {
    if (isMissingRelationError(error)) {
      unavailableTables.add(table);
      return null;
    }

    throw error;
  }
}

export const [ModerationProvider, useModeration] = createContextHook(() => {
  const [isHydrating, setIsHydrating] = useState(true);
  const [hasAcceptedTerms, setHasAcceptedTerms] = useState(false);
  const [blockedUsers, setBlockedUsers] = useState<BlockedUser[]>([]);
  const [hiddenListingIds, setHiddenListingIds] = useState<string[]>([]);

  useEffect(() => {
    let isMounted = true;

    const hydrate = async () => {
      const [{ data: authResult }, accepted, blocked, hidden] = await Promise.all([
        supabase.auth.getUser(),
        AsyncStorage.getItem(TERMS_KEY),
        AsyncStorage.getItem(BLOCKED_USERS_KEY),
        AsyncStorage.getItem(HIDDEN_LISTINGS_KEY),
      ]);

      if (!isMounted) {
        return;
      }

      setHasAcceptedTerms(accepted === 'true');
      setBlockedUsers(blocked ? (JSON.parse(blocked) as BlockedUser[]) : []);
      setHiddenListingIds(hidden ? (JSON.parse(hidden) as string[]) : []);

      const userId = authResult.user?.id;
      if (!userId) {
        setIsHydrating(false);
        return;
      }

      const [remoteTerms, remoteBlocked] = await Promise.all([
        runTableAction('terms_acceptances', async () => {
          const { data, error } = await supabase
            .from('terms_acceptances')
            .select('accepted_at')
            .eq('user_id', userId)
            .maybeSingle();

          if (error) {
            throw error;
          }

          return data;
        }),
        runTableAction('blocked_users', async () => {
          const { data, error } = await supabase
            .from('blocked_users')
            .select('blocked_user_id, blocked_user_name, created_at')
            .eq('user_id', userId)
            .order('created_at', { ascending: false, nullsFirst: false });

          if (error) {
            throw error;
          }

          return data;
        }),
      ]);

      if (!isMounted) {
        return;
      }

      if (remoteTerms?.accepted_at) {
        setHasAcceptedTerms(true);
        await AsyncStorage.setItem(TERMS_KEY, 'true');
      }

      if (Array.isArray(remoteBlocked) && remoteBlocked.length > 0) {
        const normalizedBlocked = remoteBlocked.map((entry) => ({
          userId: String(entry.blocked_user_id),
          name: entry.blocked_user_name ?? 'Blocked user',
          blockedAt: entry.created_at ?? new Date().toISOString(),
        }));

        setBlockedUsers(normalizedBlocked);
        setHiddenListingIds((current) => current);
        await AsyncStorage.setItem(BLOCKED_USERS_KEY, JSON.stringify(normalizedBlocked));
      }

      setIsHydrating(false);
    };

    void hydrate();

    return () => {
      isMounted = false;
    };
  }, []);

  const acceptTerms = useCallback(async () => {
    setHasAcceptedTerms(true);
    await AsyncStorage.setItem(TERMS_KEY, 'true');

    const { data: authResult } = await supabase.auth.getUser();
    const userId = authResult.user?.id;

    if (!userId) {
      return;
    }

    await runTableAction('terms_acceptances', async () => {
      const { error } = await supabase.from('terms_acceptances').upsert(
        {
          user_id: userId,
          accepted_at: new Date().toISOString(),
          source: 'mobile-app',
          version: '2026-04-17',
        },
        { onConflict: 'user_id' }
      );

      if (error) {
        throw error;
      }

      return true;
    });
  }, []);

  const hideListing = useCallback(async (listingId: string) => {
    setHiddenListingIds((current) => {
      if (current.includes(listingId)) {
        return current;
      }

      const updated = [...current, listingId];
      void AsyncStorage.setItem(HIDDEN_LISTINGS_KEY, JSON.stringify(updated));
      return updated;
    });
  }, []);

  const reportListing = useCallback(async ({ listingId, listingTitle, listingOwnerId, reason, details }: ReportListingInput) => {
    await hideListing(listingId);

    const { data: authResult } = await supabase.auth.getUser();
    const reporterId = authResult.user?.id;

    await runTableAction('content_reports', async () => {
      const { error } = await supabase.from('content_reports').insert({
        listing_id: listingId,
        listing_title: listingTitle,
        reported_user_id: listingOwnerId,
        reporter_user_id: reporterId ?? null,
        reason,
        details: details?.trim() || null,
        status: 'pending',
        source: 'mobile-app',
      });

      if (error) {
        throw error;
      }

      return true;
    });
  }, [hideListing]);

  const blockUser = useCallback(async ({ blockedUserId, blockedUserName, listingId, listingTitle, reason = 'harassment' }: BlockUserInput) => {
    const blockedAt = new Date().toISOString();

    setBlockedUsers((current) => {
      if (current.some((entry) => entry.userId === blockedUserId)) {
        return current;
      }

      const updated = [{ userId: blockedUserId, name: blockedUserName, blockedAt }, ...current];
      void AsyncStorage.setItem(BLOCKED_USERS_KEY, JSON.stringify(updated));
      return updated;
    });

    if (listingId) {
      await hideListing(listingId);
    }

    const { data: authResult } = await supabase.auth.getUser();
    const userId = authResult.user?.id;

    if (!userId) {
      return;
    }

    await runTableAction('blocked_users', async () => {
      const { error } = await supabase.from('blocked_users').upsert(
        {
          user_id: userId,
          blocked_user_id: blockedUserId,
          blocked_user_name: blockedUserName,
          created_at: blockedAt,
        },
        { onConflict: 'user_id,blocked_user_id' }
      );

      if (error) {
        throw error;
      }

      return true;
    });

    await runTableAction('content_reports', async () => {
      const { error } = await supabase.from('content_reports').insert({
        listing_id: listingId ?? null,
        listing_title: listingTitle ?? null,
        reported_user_id: blockedUserId,
        reporter_user_id: userId,
        reason,
        details: 'User was blocked from the mobile app.',
        status: 'pending',
        source: 'mobile-app',
      });

      if (error) {
        throw error;
      }

      return true;
    });
  }, [hideListing]);

  const unblockUser = useCallback(async (blockedUserId: string) => {
    setBlockedUsers((current) => {
      const updated = current.filter((entry) => entry.userId !== blockedUserId);
      void AsyncStorage.setItem(BLOCKED_USERS_KEY, JSON.stringify(updated));
      return updated;
    });

    const { data: authResult } = await supabase.auth.getUser();
    const userId = authResult.user?.id;

    if (!userId) {
      return;
    }

    await runTableAction('blocked_users', async () => {
      const { error } = await supabase
        .from('blocked_users')
        .delete()
        .eq('user_id', userId)
        .eq('blocked_user_id', blockedUserId);

      if (error) {
        throw error;
      }

      return true;
    });
  }, []);

  const isBlockedUser = useCallback((userId?: string | null) => {
    if (!userId) {
      return false;
    }

    return blockedUsers.some((entry) => entry.userId === userId);
  }, [blockedUsers]);

  const isHiddenListing = useCallback((listingId?: string | null) => {
    if (!listingId) {
      return false;
    }

    return hiddenListingIds.includes(listingId);
  }, [hiddenListingIds]);

  const visibleListingFilter = useCallback((listing: { id: string; sellerId?: string | null }) => {
    if (isHiddenListing(listing.id)) {
      return false;
    }

    if (listing.sellerId && isBlockedUser(listing.sellerId)) {
      return false;
    }

    return true;
  }, [isBlockedUser, isHiddenListing]);

  return useMemo(() => ({
    isHydrating,
    hasAcceptedTerms,
    blockedUsers,
    hiddenListingIds,
    acceptTerms,
    hideListing,
    reportListing,
    blockUser,
    unblockUser,
    isBlockedUser,
    isHiddenListing,
    visibleListingFilter,
  }), [
    acceptTerms,
    blockUser,
    blockedUsers,
    hasAcceptedTerms,
    hiddenListingIds,
    hideListing,
    isBlockedUser,
    isHiddenListing,
    isHydrating,
    reportListing,
    unblockUser,
    visibleListingFilter,
  ]);
});