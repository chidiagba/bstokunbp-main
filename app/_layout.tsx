import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import React, { useCallback, useState } from 'react';
import AppUpdateNotice from '@/components/AppUpdateNotice';
import LaunchSplash from '@/components/LaunchSplash';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import TermsGate from '@/components/TermsGate';
import { AuthProvider } from '@/contexts/AuthContext';
import { FavoritesProvider } from '@/contexts/FavoritesContext';
import { ListingsProvider } from '../contexts/ListingsContext';
import { ModerationProvider } from '@/contexts/ModerationContext';
import { ReviewsProvider } from '@/contexts/ReviewsContext';
import Colors from '@/constants/colors';

void SplashScreen.preventAutoHideAsync().catch(() => undefined);

const queryClient = new QueryClient();

function RootLayoutNav({ showTerms }: { showTerms: boolean }) {
  return (
    <>
      <Stack
        screenOptions={{
          headerBackTitle: 'Back',
          contentStyle: { backgroundColor: Colors.background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="notifications"
          options={{
            headerShown: false,
            animation: 'slide_from_right',
          }}
        />
        <Stack.Screen
          name="my-listings"
          options={{
            headerShown: false,
            animation: 'slide_from_right',
          }}
        />
        <Stack.Screen
          name="settings"
          options={{
            headerShown: false,
            animation: 'slide_from_right',
          }}
        />
        <Stack.Screen
          name="vehicle/[id]"
          options={{
            headerShown: false,
            animation: 'slide_from_right',
          }}
        />
        <Stack.Screen
          name="dealer/[name]"
          options={{
            headerShown: false,
            animation: 'slide_from_right',
          }}
        />
        <Stack.Screen
          name="auth"
          options={{
            headerShown: false,
            presentation: 'modal',
          }}
        />
      </Stack>
      {showTerms ? <TermsGate /> : null}
      {showTerms ? <AppUpdateNotice /> : null}
    </>
  );
}

export default function RootLayout() {
  const [showSplash, setShowSplash] = useState(true);
  const finishSplash = useCallback(() => setShowSplash(false), []);

  return (
    <QueryClientProvider client={queryClient}>
      <GestureHandlerRootView
        style={{ flex: 1, backgroundColor: Colors.background }}
      >
        <AuthProvider>
          <ModerationProvider>
            <FavoritesProvider>
              <ListingsProvider>
                <ReviewsProvider>
                  <RootLayoutNav showTerms={!showSplash} />
                </ReviewsProvider>
              </ListingsProvider>
            </FavoritesProvider>
          </ModerationProvider>
          {showSplash ? <LaunchSplash onFinish={finishSplash} /> : null}
        </AuthProvider>
      </GestureHandlerRootView>
    </QueryClientProvider>
  );
}
