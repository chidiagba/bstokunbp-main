import React from 'react';
import { Linking, Pressable, ScrollView, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import notices from '@/constants/vehicleDataNotices.json';
import Colors from '@/constants/colors';

export default function VehicleDataCredits() {
  const router = useRouter();
  return <SafeAreaView style={{ flex: 1, backgroundColor: Colors.background }}>
    <Pressable onPress={() => router.back()} style={{ padding: 16 }}><Text style={{ color: Colors.text }}>Back</Text></Pressable>
    <ScrollView contentContainerStyle={{ padding: 20 }}>
      <Text style={{ color: Colors.text, fontSize: 22, marginBottom: 16 }}>Vehicle data credits</Text>
      <Text onPress={() => void Linking.openURL('https://vehiclesdb.com')} style={{ color: Colors.accentLight, marginBottom: 16 }}>Vehicle data by VehiclesDB (vehiclesdb.com) · 2026.10.4</Text>
      <Text style={{ color: Colors.textSecondary, marginBottom: 16 }}>Catalog names have been merged with the app’s existing makes and models, deduplicated and sorted. Coverage varies by country; missing names can be entered when creating a listing.</Text>
      <Text selectable style={{ color: Colors.textSecondary, lineHeight: 22 }}>{notices}</Text>
    </ScrollView>
  </SafeAreaView>;
}
