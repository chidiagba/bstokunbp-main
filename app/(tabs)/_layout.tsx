import { Tabs } from 'expo-router';
import { Home, Search, Heart, Star } from 'lucide-react-native';
import SellTabIcon from '@/components/SellTabIcon';
import React from 'react';
import { Keyboard } from 'react-native';
import Colors from '@/constants/colors';

export default function TabLayout() {
  return (
    <Tabs
      screenListeners={{ tabPress: () => Keyboard.dismiss(), blur: () => Keyboard.dismiss() }}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: Colors.accentLight,
        tabBarInactiveTintColor: Colors.textMuted,
        tabBarStyle: {
          backgroundColor: Colors.tabBar,
          borderTopColor: Colors.tabBarBorder,
          borderTopWidth: 1,
        },
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: '500' as const,
        },
      }}
    >
      <Tabs.Screen
        name="(home)"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, size }) => <Home size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title: 'Search',
          tabBarIcon: ({ color, size }) => <Search size={size} color={color} />,
        }}
      />
      <Tabs.Screen name="sell" options={{ title: 'Sell +', tabBarLabelStyle: { color: Colors.accentLight, fontSize: 12, fontWeight: '800' }, tabBarIcon: () => <SellTabIcon /> }} />
      <Tabs.Screen
        name="favorites"
        options={{
          title: 'Car Park',
          tabBarIcon: ({ color, size }) => <Heart size={size} color={color} />,
        }}
      />

      <Tabs.Screen name="saved-searches" options={{ title: 'My Search', tabBarIcon: ({ color, size }) => <Star color={color} size={size} /> }} />
      <Tabs.Screen name="profile" options={{ href: null }} />
    </Tabs>
  );
}
