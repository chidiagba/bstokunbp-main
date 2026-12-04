import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Linking from 'expo-linking';
import { createClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

export const supabaseUrl = 'https://yokonoqfgorybetdgciv.supabase.co';
export const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inlva29ub3FmZ29yeWJldGRnY2l2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU4MTY4NDQsImV4cCI6MjA5MTM5Mjg0NH0.5sZKJAu621nf7_iTQr4yZrGg_nIt4_eQm_H5DDcXjss';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: Platform.OS === 'web',
    storage: Platform.OS === 'web' ? undefined : AsyncStorage,
  },
});

export function getSupabaseEmailRedirectUrl() {
  if (Platform.OS === 'web') {
    return Linking.createURL('/auth');
  }

  return 'rork-app://auth';
}

export function extractSupabaseSessionFromUrl(url: string) {
  const fragmentIndex = url.indexOf('#');
  const normalizedUrl = fragmentIndex >= 0
    ? `${url.slice(0, fragmentIndex)}${url.slice(0, fragmentIndex).includes('?') ? '&' : '?'}${url.slice(fragmentIndex + 1)}`
    : url;
  const { queryParams } = Linking.parse(normalizedUrl);
  const accessToken = typeof queryParams?.access_token === 'string' ? queryParams.access_token : null;
  const refreshToken = typeof queryParams?.refresh_token === 'string' ? queryParams.refresh_token : null;

  if (!accessToken || !refreshToken) {
    return null;
  }

  return {
    accessToken,
    refreshToken,
  };
}