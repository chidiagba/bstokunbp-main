import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { Home, Search, Star, Heart } from 'lucide-react-native';
import { useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Colors from '@/constants/colors';
import SellTabIcon from '@/components/SellTabIcon';
export default function MarketplaceBottomNav() {
  const router = useRouter(); const insets = useSafeAreaInsets();
  return <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, flexDirection: 'row', backgroundColor: Colors.tabBar, borderTopWidth: 1, borderColor: Colors.tabBarBorder, paddingTop: 10, paddingBottom: Math.max(insets.bottom, 8) }}>{[{ label: 'Home', path: '/(tabs)/(home)', icon: Home }, { label: 'Search', path: '/search', icon: Search }, { label: 'Sell +', path: '/sell', icon: null }, { label: 'Car Park', path: '/favorites', icon: Heart }, { label: 'My Search', path: '/saved-searches', icon: Star }].map(({ label, path, icon: Icon }) => <Pressable accessibilityRole="button" key={path} onPress={() => router.navigate(path as Href)} style={{ flex: 1, alignItems: 'center', gap: 5 }}>{Icon ? <Icon size={23} color={label === 'Search' ? Colors.accentLight : Colors.textMuted} /> : <SellTabIcon />}<Text style={{ fontSize: label === 'Sell +' ? 12 : 10, fontWeight: label === 'Sell +' ? '800' : '500', color: label === 'Search' || label === 'Sell +' ? Colors.accentLight : Colors.textMuted }}>{label}</Text></Pressable>)}</View>;
}
