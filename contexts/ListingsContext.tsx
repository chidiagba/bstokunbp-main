import { isValidVehicleIdentifier, listingSaveError, normalizeVehicleIdentifier } from '@/lib/vehicleIdentity';
import { useCallback, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import createContextHook from '@nkzw/create-context-hook';
import { supabase } from '@/lib/supabase';
import type { DuplicateStatus } from '@/lib/duplicateDetection';

const LISTINGS_KEY = 'naija_auto_my_listings';

export type ListingStatus = 'active' | 'sold' | 'pending';

export interface Listing {
  duplicateStatus: DuplicateStatus;
  id: string;
  title: string;
  price: string;
  image: string;
  status: ListingStatus;
  views: number | null;
  date: string;
  priceValue: number;
  make: string;
  model: string;
  year: number;
  type: string;
  condition: string;
  fuelType: string;
  transmission: string;
  mileage: number;
  doors: number;
  seats: number;
  color: string;
  state: string;
  city: string;
  vehicleIdentifier: string;
  firstRegistration: string;
  description: string;
  airCondition: boolean;
  airSuspension: boolean;
  airbags: boolean;
  features: string[];
  imageUrls: string[];
  videoUrls: string[];
}

export type ListingInput = {
  title: string;
  price: number;
  make: string;
  model: string;
  year: number;
  type: string;
  condition: string;
  fuelType: string;
  transmission: string;
  mileage: number;
  doors: number;
  seats: number;
  color: string;
  state: string;
  city: string;
  vehicleIdentifier?: string;
  firstRegistration: string;
  description: string;
  airCondition: boolean;
  airSuspension: boolean;
  airbags: boolean;
  features: string[];
  imageUrls: string[];
  videoUrls: string[];
};

type ListingRow = {
  duplicate_status?: DuplicateStatus;
  id: string | number;
  title: string;
  make: string;
  model: string;
  year: number;
  price: number;
  mileage?: number | null;
  type?: string | null;
  transmission?: string | null;
  fuel_type?: string | null;
  doors?: number | null;
  seats?: number | null;
  color?: string | null;
  air_condition?: boolean | null;
  air_suspension?: boolean | null;
  airbags?: boolean | null;
  features?: string[] | null;
  condition?: string | null;
  description?: string | null;
  state?: string | null;
  city?: string | null;
  vehicle_identifier?: string | null;
  first_registration?: string | null;
  image_urls?: string[] | null;
  video_urls?: string[] | null;
  created_at?: string | null;
};

function getVehicleEmoji(type: string) {
  switch (type.toLowerCase()) {
    case 'suv':
      return '🚙';
    case 'truck':
    case 'pickup':
      return '🚚';
    case 'bus':
      return '🚌';
    case 'van':
    case 'minivan':
      return '🚐';
    default:
      return '🚗';
  }
}

function normalizeConditionForDb(condition: string) {
  const value = condition.trim().toLowerCase();

  if (value === 'new') return 'new';
  if (value.includes('foreign')) return 'foreign-used';
  if (value.includes('nigerian')) return 'nigerian-used';
  if (value.includes('certified')) return 'foreign-used';
  return 'nigerian-used';
}

function toTitleCase(value: string) {
  return value
    .replace(/[-_]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\w\S*/g, (txt) => txt.charAt(0).toUpperCase() + txt.slice(1).toLowerCase());
}

function formatDate(dateIso?: string | null) {
  if (!dateIso) return 'Just now';
  const date = new Date(dateIso);
  if (Number.isNaN(date.getTime())) return 'Just now';
  return date.toLocaleDateString('en-NG', { year: 'numeric', month: 'short', day: 'numeric' });
}

function toListing(row: ListingRow): Listing {
  const images = Array.isArray(row.image_urls) ? row.image_urls : [];
  const videos = Array.isArray(row.video_urls) ? row.video_urls : [];

  return {
    id: String(row.id),
    title: row.title,
    price: `₦${Number(row.price ?? 0).toLocaleString('en-NG')}`,
    image: getVehicleEmoji(row.type ?? 'sedan'),
    status: row.duplicate_status === 'unchecked' || row.duplicate_status === 'likely_duplicate' ? 'pending' : 'active',
    duplicateStatus: row.duplicate_status ?? 'unchecked',
    views: null,
    date: formatDate(row.created_at),
    priceValue: Number(row.price ?? 0),
    make: row.make,
    model: row.model,
    year: Number(row.year ?? 0),
    type: toTitleCase(row.type ?? 'sedan'),
    condition: toTitleCase((row.condition ?? 'nigerian-used').replace('used', ' Used')),
    fuelType: toTitleCase(row.fuel_type ?? 'petrol'),
    transmission: toTitleCase(row.transmission ?? 'automatic'),
    mileage: Number(row.mileage ?? 0),
    doors: Number(row.doors ?? 4),
    seats: Number(row.seats ?? 5),
    color: row.color ?? 'Black',
    state: row.state ?? '',
    city: row.city ?? '',
    vehicleIdentifier: row.vehicle_identifier ?? '',
    firstRegistration: row.first_registration ?? '',
    description: row.description ?? '',
    airCondition: Boolean(row.air_condition),
    airSuspension: Boolean(row.air_suspension),
    airbags: Boolean(row.airbags),
    features: Array.isArray(row.features) ? row.features : [],
    imageUrls: images,
    videoUrls: videos,
  };
}

function toDbPayload(input: ListingInput) {
  return {
    ...(input.vehicleIdentifier ? { vehicle_identifier: normalizeVehicleIdentifier(input.vehicleIdentifier) } : {}),
    title: input.title.trim(),
    make: input.make.trim(),
    model: input.model.trim(),
    year: input.year,
    price: input.price,
    mileage: input.mileage,
    type: input.type.trim().toLowerCase(),
    transmission: input.transmission.trim().toLowerCase(),
    fuel_type: input.fuelType.trim().toLowerCase(),
    doors: input.doors,
    seats: input.seats,
    color: input.color.trim(),
    air_condition: input.airCondition,
    air_suspension: input.airSuspension,
    airbags: input.airbags,
    features: input.features,
    condition: normalizeConditionForDb(input.condition),
    description: input.description.trim(),
    state: input.state.trim(),
    city: input.city.trim(),
    first_registration: input.firstRegistration || null,
    image_urls: input.imageUrls,
    video_urls: input.videoUrls,
    featured: false,
  };
}

async function checkSavedListing(row: ListingRow) {
  try {
    const { data, error } = await supabase.functions.invoke('check-duplicates', { body: { listing_id: row.id } });
    if (!error && data?.status) return toListing({ ...row, duplicate_status: data.status });
  } catch {
    // The database queued this scan durably. Saving must not be retried as a
    // second insert just because checking failed or the connection was lost.
  }
  return toListing(row);
}

export const [ListingsProvider, useListings] = createContextHook(() => {
  const queryClient = useQueryClient();
  const [listings, setListings] = useState<Listing[]>([]);

  const listingsQuery = useQuery({
    queryKey: ['my-listings'],
    refetchInterval: query => query.state.data?.some(item => item.duplicateStatus === 'unchecked' || item.duplicateStatus === 'likely_duplicate') ? 15000 : false,
    queryFn: async () => {
      const [{ data: userResult }, storedLocal] = await Promise.all([
        supabase.auth.getUser(),
        AsyncStorage.getItem(LISTINGS_KEY),
      ]);

      const localListings = storedLocal ? (JSON.parse(storedLocal) as Listing[]) : [];
      const userId = userResult.user?.id;

      if (!userId) {
        return localListings;
      }

      const { data, error } = await supabase
        .from('listings')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false, nullsFirst: false });

      if (error) {
        return localListings;
      }

      const { data: identities, error: identityError } = await supabase
        .from('listing_vehicle_identities')
        .select('listing_id, identifier');
      if (identityError) throw new Error('Unable to load vehicle identifiers. Please try again.');
      const identityById = new Map((identities ?? []).map(row => [row.listing_id, row.identifier]));
      const remoteListings = (data ?? []).map(row => toListing({ ...row, vehicle_identifier: identityById.get(row.id) ?? '' } as ListingRow));
      await AsyncStorage.setItem(LISTINGS_KEY, JSON.stringify(remoteListings));
      return remoteListings;
    },
  });

  const persistMutation = useMutation({
    mutationFn: async (nextListings: Listing[]) => {
      await AsyncStorage.setItem(LISTINGS_KEY, JSON.stringify(nextListings));
      return nextListings;
    },
  });

  const upsertMutation = useMutation({
    mutationFn: async ({ id, input }: { id?: string; input: ListingInput }) => {
      const { data: authResult, error: authError } = await supabase.auth.getUser();
      if (authError) throw listingSaveError(authError);
      const userId = authResult.user?.id;

      if (!userId || authResult.user?.is_anonymous) {
        throw new Error('You need to sign in to an account before publishing a listing.');
      }

      if (input.vehicleIdentifier && !isValidVehicleIdentifier(input.vehicleIdentifier)) {
        throw new Error('Enter a valid VIN or chassis number (5–30 letters and numbers).');
      }
      const payload = toDbPayload(input);

      if (id) {
        const { data, error } = await supabase
          .from('listings')
          .update(payload)
          .eq('id', id)
          .eq('user_id', userId)
          .select('*')
          .single();

        if (error) throw listingSaveError(error);
        return checkSavedListing({ ...data, vehicle_identifier: payload.vehicle_identifier } as ListingRow);
      }

      const { data, error } = await supabase
        .from('listings')
        .insert({ ...payload, user_id: userId })
        .select('*')
        .single();

      if (error) throw listingSaveError(error);
      return checkSavedListing({ ...data, vehicle_identifier: payload.vehicle_identifier } as ListingRow);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { data: authResult } = await supabase.auth.getUser();
      const userId = authResult.user?.id;

      if (!userId) {
        throw new Error('You need to sign in before deleting a listing.');
      }

      const { error } = await supabase
        .from('listings')
        .delete()
        .eq('id', id)
        .eq('user_id', userId);

      if (error) throw error;
      return id;
    },
  });

  useEffect(() => {
    if (listingsQuery.data) {
      setListings(listingsQuery.data);
    }
  }, [listingsQuery.data]);

  const syncAndInvalidate = useCallback(async (nextListings: Listing[]) => {
    persistMutation.mutate(nextListings);
    await queryClient.invalidateQueries({ queryKey: ['vehicles'] });
    await queryClient.invalidateQueries({ queryKey: ['marketplace-stats'] });
    await queryClient.invalidateQueries({ queryKey: ['my-listings'] });
  }, [persistMutation, queryClient]);

  const checkVehicleAvailable = useCallback(async (identifier: string, listingId?: string) => {
    const { data, error } = await supabase.rpc('vehicle_identifier_available', {
      identifier_input: normalizeVehicleIdentifier(identifier),
      excluding_listing_id: listingId ?? null,
    });
    if (error) throw listingSaveError(error);
    if (data !== true) throw new Error('This vehicle is already listed. The owner and dealer cannot publish separate listings for the same VIN or chassis number.');
  }, []);

  const addListing = useCallback(async (input: ListingInput) => {
    const created = await upsertMutation.mutateAsync({ input });

    setListings((prev) => {
      const updated = [created, ...prev.filter((item) => item.id !== created.id)];
      void syncAndInvalidate(updated);
      return updated;
    });

    return created;
  }, [syncAndInvalidate, upsertMutation]);

  const updateListing = useCallback(async (id: string, input: ListingInput) => {
    const updatedListing = await upsertMutation.mutateAsync({ id, input });

    setListings((prev) => {
      const updated = prev.map((item) => (item.id === id ? updatedListing : item));
      void syncAndInvalidate(updated);
      return updated;
    });

    return updatedListing;
  }, [syncAndInvalidate, upsertMutation]);

  const deleteListing = useCallback(async (id: string) => {
    await deleteMutation.mutateAsync(id);

    setListings((prev) => {
      const updated = prev.filter((item) => item.id !== id);
      void syncAndInvalidate(updated);
      return updated;
    });
  }, [deleteMutation, syncAndInvalidate]);

  const getListingById = useCallback((id?: string) => {
    if (!id) return undefined;
    return listings.find((item) => item.id === id);
  }, [listings]);

  const isSaving = useMemo(
    () => upsertMutation.isPending || deleteMutation.isPending,
    [deleteMutation.isPending, upsertMutation.isPending]
  );

  return {
    listings,
    addListing,
    updateListing,
    deleteListing,
    getListingById,
    checkVehicleAvailable,
    isSaving,
  };
});
