/** VINs are 17 characters; older/imported vehicles may use a shorter chassis number. */
export function normalizeVehicleIdentifier(value: string): string {
  return value.replace(/[\s-]/g, '').toUpperCase();
}

export function isValidVehicleIdentifier(value: string): boolean {
  return /^[A-Z0-9]{5,30}$/.test(normalizeVehicleIdentifier(value));
}

export function listingSaveError(error: unknown): Error {
  const failure = error && typeof error === 'object'
    ? error as { code?: string; message?: unknown }
    : {};
  const message = typeof failure.message === 'string' ? failure.message.trim() : '';
  if (failure.code === '23505' && message.includes('listing_vehicle_identities_identifier_key')) {
    return new Error('This vehicle is already listed. Only one listing is allowed for the same VIN or chassis number, even when the owner and dealer use different accounts.');
  }
  if (failure.code === 'PGRST301' || failure.code === 'PGRST303' || /jwt expired|invalid jwt/i.test(message)) {
    return new Error('Your session has expired. Please sign in again before publishing.');
  }
  if (/failed to fetch|network request failed|network error/i.test(message)) {
    return new Error('Unable to connect. Check your internet connection and try publishing again. Your selected files are still here.');
  }
  return new Error(message || (typeof error === 'string' && error.trim()) || 'Unable to save listing right now. Please try again. Your selected files are still here.');
}
