import React, { useState } from 'react';
import { View, Text } from 'react-native';
import { Image } from 'expo-image';
import logos from '@/constants/brandLogos.json';
import Colors from '@/constants/colors';
const bundled: Record<string, number> = {
  'Volkswagen': require('@/assets/brands/volkswagen.svg'),
  'Mercedes-Benz': require('@/assets/brands/mercedes-benz.svg'),
  'BMW': require('@/assets/brands/bmw.png'),
  'Audi': require('@/assets/brands/audi.svg'),
  'Skoda': require('@/assets/brands/skoda.svg'),
  'Ford': require('@/assets/brands/ford.svg'),
  'Opel': require('@/assets/brands/opel.svg'),
  'Hyundai': require('@/assets/brands/hyundai.svg'),
};
export default function BrandLogo({ make, size = 40 }: { make: string; size?: number }) {
  const [failed, setFailed] = useState(false);
  const uri = (logos as Record<string, string>)[make];
  return uri && !failed ? <Image source={bundled[make] ?? { uri }} style={{ width: make === 'BMW' ? size * 1.4 : size, height: make === 'BMW' ? size * 1.4 : size }} contentFit="contain" cachePolicy="memory-disk" accessibilityLabel={`${make} logo`} onError={() => setFailed(true)} /> : <View style={{ width: size, height: size, justifyContent: 'center', alignItems: 'center' }}><Text style={{ color: Colors.textSecondary, fontSize: 12 }}>{make.slice(0, 3)}</Text></View>;
}
