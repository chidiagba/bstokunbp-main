import { Stack } from 'expo-router';
import React from 'react';

export default function SettingsLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Screen name="duplicate-review" options={{ title: 'Duplicate Listing Review' }} />
      <Stack.Screen 
        name="index" 
        options={{ 
          title: 'Settings',
        }} 
      />
      <Stack.Screen
        name="profile-information"
        options={{
          animation: 'slide_from_right',
          title: 'Profile Information',
        }}
      />
      <Stack.Screen
        name="dealer-verification"
        options={{
          animation: 'slide_from_right',
          title: 'Dealer Verification',
        }}
      />
      <Stack.Screen
        name="privacy-security"
        options={{
          animation: 'slide_from_right',
          title: 'Privacy & Security',
        }}
      />
      <Stack.Screen
        name="blocked-users"
        options={{
          animation: 'slide_from_right',
          title: 'Blocked Users',
        }}
      />
      <Stack.Screen
        name="terms"
        options={{
          animation: 'slide_from_right',
          title: 'Terms & Services',
        }}
      />
      <Stack.Screen
        name="help"
        options={{
          animation: 'slide_from_right',
          title: 'Help & Support',
        }}
      />
    </Stack>
  );
}
