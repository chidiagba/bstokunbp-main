import { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { useAuth } from '@/contexts/AuthContext';
import Colors from '@/constants/colors';

export default function LaunchSplash({ onFinish }: { onFinish: () => void }) {
  const { isLoading } = useAuth();
  const [imageReady, setImageReady] = useState(false);
  const [minimumElapsed, setMinimumElapsed] = useState(false);

  useEffect(() => {
    if (!imageReady) return;
    void SplashScreen.hideAsync().catch(() => undefined);
    const timer = setTimeout(() => setMinimumElapsed(true), 1200);
    return () => clearTimeout(timer);
  }, [imageReady]);

  useEffect(() => {
    if (minimumElapsed && !isLoading) onFinish();
  }, [minimumElapsed, isLoading, onFinish]);

  return (
    <View style={styles.screen} accessibilityViewIsModal>
      <Image source={require('@/assets/images/splash-icon.png')} style={styles.logo}
        resizeMode="contain" accessibilityLabel="BSTokunbo logo" onLoadEnd={() => setImageReady(true)} />
      <Text style={styles.title}>BSTokunbo</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { ...StyleSheet.absoluteFillObject, zIndex: 1000, backgroundColor: Colors.background, alignItems: 'center', justifyContent: 'center' },
  logo: { width: 240, height: 240, borderRadius: 24 },
  title: { color: Colors.white, fontSize: 32, fontWeight: '800', marginTop: 24 },
});
