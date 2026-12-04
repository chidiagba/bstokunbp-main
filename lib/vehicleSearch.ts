import type { Vehicle } from '../types/vehicle';

export const normalizeSearch = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// Model badges are commonly entered with different spaces and punctuation.
export const vehicleNameKey = (value: string) => normalizeSearch(value).replace(/\s+/g, '');

export function matchesVehicleSearch(vehicle: Vehicle, query: string) {
  const terms = normalizeSearch(query).split(/\s+/).filter(Boolean);
  const text = normalizeSearch([
    vehicle.title, vehicle.make, vehicle.model, vehicle.year, vehicle.state, vehicle.city,
    vehicle.type, vehicle.condition, vehicle.fuelType, vehicle.transmission,
    vehicle.condition === 'foreign-used' ? 'tokunbo foreign used' : '',
  ].join(' '));
  const compactText = vehicleNameKey(text);
  return terms.every(term => /^\d{4}$/.test(term) && Number(term) >= 1900 && Number(term) <= 2100
    ? vehicle.year === Number(term)
    : text.includes(term) || (/[a-z]/.test(term) && /[0-9]/.test(term) && compactText.includes(vehicleNameKey(term))));
}
