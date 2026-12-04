import React, { useEffect, useState } from 'react';
import { AppState, Linking, Platform, Pressable, Text, View } from 'react-native';
import Constants from 'expo-constants';
import { supabase } from '@/lib/supabase';
import Colors from '@/constants/colors';

type Release = { version_name: string; version_code: number; store_url: string };
export default function AppUpdateNotice() {
  const [release, setRelease] = useState<Release | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'android' && Platform.OS !== 'ios') return;
    let active = true;
    const check = async () => {
      const { data, error } = await supabase.from('app_releases').select('version_name,version_code,store_url').eq('platform', Platform.OS).maybeSingle();
      const installed = Number(Platform.OS === 'android' ? Constants.expoConfig?.android?.versionCode : Constants.expoConfig?.ios?.buildNumber);
      if (active && !error && data && Number.isFinite(installed) && data.version_code > installed) {
        const url = String(data.store_url);
        if (url.startsWith('https://play.google.com/store/apps/details?') || url.startsWith('https://apps.apple.com/')) setRelease(data);
      }
    };
    void check();
    const subscription = AppState.addEventListener('change', state => { if (state === 'active') void check(); });
    return () => { active = false; subscription.remove(); };
  }, []);
  if (!release || dismissed) return null;
  return <View accessibilityLiveRegion="polite" style={{ position: 'absolute', top: 60, left: 16, right: 16, padding: 20, backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.accent, borderRadius: 12 }}>
    <Text style={{ color: Colors.text, fontSize: 18, fontWeight: '700' }}>Update available: {release.version_name}</Text>
    <Text style={{ color: Colors.textSecondary, marginVertical: 10 }}>{failed ? 'Unable to open the store. Please try again.' : 'Get the latest improvements from the app store.'}</Text>
    <Pressable accessibilityRole="button" onPress={() => void Linking.openURL(release.store_url).catch(() => setFailed(true))} style={{ padding: 12 }}><Text style={{ color: Colors.accent }}>Update now</Text></Pressable>
    <Pressable accessibilityRole="button" onPress={() => setDismissed(true)} style={{ padding: 12 }}><Text style={{ color: Colors.text }}>Later</Text></Pressable>
  </View>;
}
