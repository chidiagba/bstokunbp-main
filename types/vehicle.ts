export type VehicleType = 'sedan' | 'suv' | 'truck' | 'bus' | 'van' | 'coupe' | 'hatchback' | 'pickup' | 'minivan' | 'convertible';

export type VehicleCondition = 'new' | 'foreign-used' | 'nigerian-used';

export type FuelType = 'petrol' | 'diesel' | 'electric' | 'hybrid';

export type TransmissionType = 'automatic' | 'manual';

export interface Vehicle {
  id: string;
  sellerId: string;
  title: string;
  make: string;
  model: string;
  year: number;
  price: number;
  type: VehicleType;
  condition: VehicleCondition;
  fuelType: FuelType;
  transmission: TransmissionType;
  mileage: number;
  color: string;
  state: string;
  city: string;
  images: string[];
  videos?: string[];
  description: string;
  features: string[];
  sellerName: string;
  sellerPhone: string;
  sellerVerified: boolean;
  postedDate: string;
  isFeatured: boolean;
}

export interface VehicleCategory {
  id: VehicleType;
  label: string;
  icon: string;
  count?: number;
}

export interface NigerianState {
  name: string;
  cities: string[];
}

export interface DealerReview {
  id: string;
  dealerName: string;
  reviewerName: string;
  rating: number;
  title: string;
  comment: string;
  date: string;
  vehiclePurchased?: string;
  helpful: number | null;
}

export interface SearchFilters {
  query: string;
  type: VehicleType | null;
  state: string | null;
  city: string | null;
  condition: VehicleCondition | null;
  minPrice: number | null;
  maxPrice: number | null;
  transmission: TransmissionType | null;
  fuelType: FuelType | null;
  yearFrom: number | null;
  yearTo: number | null;
}
