import { Redirect, useRouter } from 'expo-router';
import React from 'react';
import { ActivityIndicator, Pressable, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '@/contexts/AuthContext';
import Colors from '@/constants/colors';

export default function Index() {
  const { isAuthenticated, isLoading } = useAuth();
  const router = useRouter();
  if (isLoading) return <ActivityIndicator style={{ flex: 1 }} />;
  if (isAuthenticated) return <Redirect href="/(tabs)/(home)" />;
  const open = (mode: string, account = 'individual') => router.push({ pathname: '/auth', params: { mode, account } });
  return <SafeAreaView style={styles.page}><View style={styles.panel}>
    <Text style={styles.brand}>BSTOKUNBO</Text><Text style={styles.title}>Find your next vehicle with confidence</Text>
    <Text style={styles.copy}>Choose how you would like to get started.</Text>
    {[
      ['Log in', () => open('signin')],
      ['Create an individual account', () => open('signup')],
      ['Continue as an individual user', () => router.replace('/(tabs)/(home)')],
      ['Register as a dealer', () => open('signup', 'dealer')],
      ['Dealer login', () => open('signin', 'dealer')],
      ['Use phone verification', () => router.push('/phone-auth')],
    ].map(([label, action]) => <Pressable accessibilityRole="button" key={String(label)} onPress={action as () => void} style={styles.button}><Text style={styles.buttonText}>{String(label)}</Text></Pressable>)}
    <Text style={styles.copy}>Browsing is available to everyone. Sign in to save or publish vehicles. Dealer verification requires an identity check.</Text>
  </View></SafeAreaView>;
}
const styles = StyleSheet.create({ page: { flex: 1, justifyContent: 'center', backgroundColor: Colors.background, padding: 24 }, panel: { width: '100%', maxWidth: 560, alignSelf: 'center', gap: 12, padding: 20 }, brand: { color: Colors.accent, fontWeight: '800', fontSize: 22 }, title: { color: Colors.text, fontWeight: '700', fontSize: 30, lineHeight: 38 }, copy: { color: Colors.textSecondary, lineHeight: 23 }, button: { backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.accent, borderRadius: 12, padding: 16 }, buttonText: { color: Colors.text, fontSize: 16, fontWeight: '600' } });
