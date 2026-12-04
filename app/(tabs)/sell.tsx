import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Tag } from 'lucide-react-native';
import { useAuth } from '@/contexts/AuthContext';
import Colors from '@/constants/colors';
export default function SellScreen() {
  const router = useRouter(); const insets = useSafeAreaInsets(); const { isAuthenticated } = useAuth();
  return <View style={[styles.screen, { paddingTop: insets.top + 35 }]}><Tag size={36} color={Colors.accentLight} /><Text style={styles.title}>Sell your vehicle</Text><Text style={styles.subtitle}>Add photos and vehicle details to reach buyers across Nigeria.</Text><Pressable style={styles.button} onPress={() => router.push(isAuthenticated ? '/my-listings/vehivleListing' : '/auth')}><Text style={styles.buttonText}>{isAuthenticated ? 'Create a listing' : 'Sign in to sell'}</Text></Pressable><Pressable onPress={() => router.push('/profile')}><Text style={styles.link}>My account</Text></Pressable></View>;
}
const styles = StyleSheet.create({ screen: { flex: 1, backgroundColor: Colors.background, padding: 24, alignItems: 'center', gap: 23 }, title: { color: Colors.text, fontSize: 25, fontWeight: '700' }, subtitle: { color: Colors.textSecondary, textAlign: 'center', lineHeight: 23 }, button: { backgroundColor: Colors.accent, padding: 17, borderRadius: 7, width: '100%', alignItems: 'center' }, buttonText: { color: Colors.white, fontWeight: '700', fontSize: 16 }, link: { color: Colors.purple } });
