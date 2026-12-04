import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useModeration } from '@/contexts/ModerationContext';
import { supabase } from '@/lib/supabase';
import { Vehicle } from '@/types/vehicle';

type ListingRow = {
  id: string;
  user_id: string;
  title: string;
  make: string;
  model: string;
  year: number;
  price: number | string;
  mileage: number;
  type: string;
  transmission: string;
  fuel_type: string;
  doors?: number | null;
  seats?: number | null;
  color?: string | null;
  air_condition?: boolean | null;
  air_suspension?: boolean | null;
  airbags?: boolean | null;
  features?: string[] | null;
  condition: string;
  description?: string | null;
  state?: string | null;
  city?: string | null;
  image_urls?: string[] | null;
  featured?: boolean | null;
  created_at: string;
  video_urls?: string[] | null;
};

type DealerRow = {
  id: string;
  user_id: string;
  business_name: string;
  phone?: string | null;
  verification_status?: string | null;
  verification_mode?: string | null;
};

type ProfileRow = {
  id: string;
  full_name: string;
  phone?: string | null;
};

function normalizeVehicleType(rawType?: string | null): Vehicle['type'] {
  const value = rawType?.trim().toLowerCase();

  switch (value) {
    case 'suv':
    case 'sedan':
    case 'truck':
    case 'bus':
    case 'van':
    case 'coupe':
    case 'hatchback':
    case 'pickup':
    case 'minivan':
    case 'convertible':
      return value;
    default:
      return 'sedan';
  }
}

function normalizeCondition(rawCondition?: string | null): Vehicle['condition'] {
  const value = rawCondition?.trim().toLowerCase();

  if (!value) {
    return 'foreign-used';
  }

  if (value.includes('new')) {
    return 'new';
  }

  if (value.includes('foreign') || value.includes('tokunbo') || value.includes('belgium')) {
    return 'foreign-used';
  }

  return 'nigerian-used';
}

function normalizeFuelType(rawFuelType?: string | null): Vehicle['fuelType'] {
  const value = rawFuelType?.trim().toLowerCase();

  switch (value) {
    case 'diesel':
    case 'electric':
    case 'hybrid':
      return value;
    default:
      return 'petrol';
  }
}

function normalizeTransmission(rawTransmission?: string | null): Vehicle['transmission'] {
  return rawTransmission?.trim().toLowerCase() === 'manual' ? 'manual' : 'automatic';
}

function buildFeatures(row: ListingRow): string[] {
  const features = Array.isArray(row.features) ? [...row.features] : [];

  if (row.air_condition && !features.some((feature) => feature === 'Air Conditioning' || feature === 'Air Condition')) {
    features.push('Air Conditioning');
  }
  if (row.air_suspension && !features.includes('Air Suspension')) features.push('Air Suspension');
  if (row.airbags && !features.includes('Airbags')) features.push('Airbags');
  if (typeof row.doors === 'number') features.push(`${row.doors} Doors`);
  if (typeof row.seats === 'number') features.push(`${row.seats} Seats`);

  return features;
}

function normalizeVehicle(
  row: ListingRow,
  dealersByUserId: Map<string, DealerRow>,
  profilesById: Map<string, ProfileRow>
): Vehicle {
  const dealer = dealersByUserId.get(row.user_id);
  const profile = profilesById.get(row.user_id);

  return {
    id: String(row.id),
    sellerId: row.user_id,
    title: row.title,
    make: row.make,
    model: row.model,
    year: row.year,
    price: Number(row.price ?? 0),
    type: normalizeVehicleType(row.type),
    condition: normalizeCondition(row.condition),
    fuelType: normalizeFuelType(row.fuel_type),
    transmission: normalizeTransmission(row.transmission),
    mileage: row.mileage ?? 0,
    color: row.color ?? 'Unknown',
    state: row.state ?? 'Unknown',
    city: row.city ?? 'Unknown',
    images: Array.isArray(row.image_urls) ? row.image_urls : [],
    videos: Array.isArray(row.video_urls) ? row.video_urls : [],
    description: row.description ?? '',
    features: buildFeatures(row),
    sellerName: dealer?.business_name ?? profile?.full_name ?? 'Private Seller',
    sellerPhone: profile?.phone || dealer?.phone || '',
    sellerVerified: dealer?.verification_status === 'verified' && dealer?.verification_mode === 'live',
    postedDate: row.created_at.split('T')[0],
    isFeatured: Boolean(row.featured),
  };
}

async function fetchListingRows(): Promise<ListingRow[]> {
  const rows: ListingRow[] = [];
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase.from('listings').select('*')
      .in('duplicate_status', ['clear', 'possible_duplicate', 'approved'])
      .order('created_at', { ascending: false, nullsFirst: false }).order('id')
      .range(offset, offset + pageSize - 1);
    if (error) throw error;
    rows.push(...(data as ListingRow[]));
    if (data.length < pageSize) return rows;
  }
}

async function fetchVehicles(): Promise<Vehicle[]> {
  const [listings, { data: dealers }, { data: profiles }] = await Promise.all([
    fetchListingRows(),
    supabase.from('dealers').select('id, user_id, business_name, phone, verification_status, verification_mode'),
    supabase.from('profiles').select('id, full_name, phone'),
  ]);

  if (!listings || listings.length === 0) return [];

  const dealersByUserId = new Map(
    (dealers ?? []).map((dealer) => [dealer.user_id, dealer as DealerRow])
  );
  const profilesById = new Map(
    (profiles ?? []).map((profile) => [profile.id, profile as ProfileRow])
  );

  return listings.map((row) => normalizeVehicle(row as ListingRow, dealersByUserId, profilesById));
}

export function useVehicles() {
  const moderation = useModeration();

  return useQuery({
    queryKey: ['vehicles'],
    queryFn: fetchVehicles,
    staleTime: 60_000,
    retry: 1,
    select: (vehicles) => vehicles.filter((vehicle) => moderation.visibleListingFilter(vehicle)),
  });
}

export function useVehicleById(id?: string) {
  const vehiclesQuery = useVehicles();

  const vehicle = useMemo(() => {
    if (!id) return undefined;
    return (vehiclesQuery.data ?? []).find((item) => item.id === id);
  }, [vehiclesQuery.data, id]);

  return {
    ...vehiclesQuery,
    vehicle,
  };
}
