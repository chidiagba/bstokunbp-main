import { Redirect, Stack } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import { useAuth } from '@/contexts/AuthContext';
import Colors from '@/constants/colors';

export default function MyListingsLayout() {
  const { isLoading, isAuthenticated } = useAuth();
  if (isLoading) {
    return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.background }}>
      <ActivityIndicator accessibilityLabel="Checking your account" color={Colors.accent} />
    </View>;
  }
  // Protect the whole route, including direct links and the edit form.
  if (!isAuthenticated) return <Redirect href="/auth" />;
  return <Stack screenOptions={{ headerShown: false }} />;
}
