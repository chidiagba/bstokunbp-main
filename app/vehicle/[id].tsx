import VehicleVideo from '@/components/VehicleVideo';
import { Image } from 'expo-image';
import MarketplaceBottomNav from '@/components/MarketplaceBottomNav';
import VehicleGallery from '@/components/VehicleGallery';
import { normalizePhone } from '@/lib/phone';
import React, { useCallback, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Linking,
  Share,
  Platform,
  Alert,
  StatusBar,
  Animated,
  useWindowDimensions,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  Heart,
  Share2,
  Phone,
  MessageCircle,
  MapPin,
  Calendar,
  Gauge,
  Fuel,
  Cog,
  Palette,
  Shield,
  CheckCircle,
  ChevronRight,
} from 'lucide-react-native';
import Colors from '@/constants/colors';
import { useFavorites } from '@/contexts/FavoritesContext';
import { useDealerReviews } from '@/contexts/ReviewsContext';
import { useVehicleById } from '@/hooks/useVehicles';
import StarRating from '@/components/StarRating';
import * as Haptics from 'expo-haptics';


const WEBSITE_URL = 'https://bstokunbo.com/';
const ANDROID_APP_URL = 'https://play.google.com/store/apps/details?id=com.bstokunbo';
const IOS_APP_URL = 'https://apps.apple.com/us/app/bstokunbpo/id6762193718';

function formatPrice(price: number): string {
  return '₦' + price.toLocaleString();
}

function getConditionLabel(condition: string): string {
  switch (condition) {
    case 'new': return 'Brand New';
    case 'foreign-used': return 'Foreign Used';
    case 'nigerian-used': return 'Nigerian Used';
    default: return condition;
  }
}

function getConditionColor(condition: string): string {
  switch (condition) {
    case 'new': return Colors.success;
    case 'foreign-used': return Colors.accent;
    case 'nigerian-used': return Colors.textSecondary;
    default: return Colors.textSecondary;
  }
}

export default function VehicleDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const SCREEN_WIDTH = Platform.OS === 'web' ? Math.min(width, 1120) : width;
  const insets = useSafeAreaInsets();
  const { isFavorite, toggleFavorite } = useFavorites();
  const heartScale = useRef(new Animated.Value(1)).current;
  const [galleryIndex, setGalleryIndex] = useState<number | null>(null);
  const scrollX = useRef(new Animated.Value(0)).current;

  const { vehicle, isLoading, isError, refetch } = useVehicleById(id);
  const liked = vehicle ? isFavorite(vehicle.id) : false;
  const { rating: dealerRating } = useDealerReviews(vehicle?.sellerName ?? '');

  const handleFavorite = useCallback(() => {
    if (!vehicle) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Animated.sequence([
      Animated.spring(heartScale, { toValue: 1.4, useNativeDriver: true }),
      Animated.spring(heartScale, { toValue: 1, friction: 3, useNativeDriver: true }),
    ]).start();
    toggleFavorite(vehicle.id);
  }, [vehicle, heartScale, toggleFavorite]);

  const handleCall = useCallback(() => {
    if (!vehicle) return;
    const phone = normalizePhone(vehicle.sellerPhone);
    if (!phone) { Alert.alert('Phone unavailable', 'This seller has not provided a valid phone number.'); return; }
    void Linking.openURL(`tel:${phone}`).catch(() => Alert.alert('Unable to call', 'Please try again on a device that supports calls.'));
  }, [vehicle]);

  const handleWhatsApp = useCallback(() => {
    if (!vehicle) return;
    const phone = normalizePhone(vehicle.sellerPhone).replace('+', '');
    if (!phone) { Alert.alert('Phone unavailable', 'This seller has not provided a valid phone number.'); return; }
    const vehicleUrl = `${WEBSITE_URL}vehicle/${encodeURIComponent(vehicle.id)}`;
    const message = `Hello, I am interested in this vehicle:\n\n${vehicle.title}\n\nView this vehicle:\n${vehicleUrl}\n\nBstokunbo:\n${WEBSITE_URL}\n\nDownload the Bstokunbo App:\n\nAndroid:\n${ANDROID_APP_URL}\n\niPhone / iOS:\n${IOS_APP_URL}\n\nPlease provide more information about this vehicle.`;
    const whatsappUrl = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;

    void Linking.openURL(whatsappUrl).catch(() => {
      Alert.alert('Unable to open WhatsApp', 'Please check that WhatsApp or a browser is available.');
    });
  }, [vehicle]);

  if (!vehicle) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <StatusBar barStyle="light-content" />
        <View style={styles.notFound}>
          <Text style={styles.notFoundText}>{isLoading ? 'Loading vehicle…' : isError ? 'Unable to load vehicle' : 'Vehicle not found'}</Text>
          {isError ? <Pressable onPress={() => void refetch()}><Text style={styles.backBtnText}>Retry</Text></Pressable> : null}
          <Pressable onPress={() => { if (router.canGoBack()) router.back(); else router.replace('/(tabs)/(home)'); }} style={styles.backBtn}>
            <Text style={styles.backBtnText}>Go Back</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const specs = [
    { icon: Calendar, label: 'Year', value: String(vehicle.year) },
    { icon: Gauge, label: 'Mileage', value: `${(vehicle.mileage / 1000).toFixed(0)}k km` },
    { icon: Fuel, label: 'Fuel', value: vehicle.fuelType },
    { icon: Cog, label: 'Trans.', value: vehicle.transmission },
    { icon: Palette, label: 'Color', value: vehicle.color },
    { icon: Shield, label: 'Condition', value: getConditionLabel(vehicle.condition) },
  ];

  return (
    <View style={styles.container}>
      <VehicleGallery images={vehicle.images} visible={galleryIndex !== null} initialIndex={galleryIndex ?? 0} onClose={() => setGalleryIndex(null)} onCall={handleCall} onMessage={handleWhatsApp} />
      <StatusBar barStyle="light-content" />
      <ScrollView showsVerticalScrollIndicator={false} bounces={false}>
        <View style={styles.imageSection}>
          <Animated.ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onScroll={Animated.event(
              [{ nativeEvent: { contentOffset: { x: scrollX } } }],
              { useNativeDriver: false }
            )}
            scrollEventThrottle={16}
          >
            {vehicle.images.map((img, idx) => (
              <Pressable key={idx} accessibilityRole="button" accessibilityLabel={`Open photo ${idx + 1}`} onPress={() => setGalleryIndex(idx)}><Image source={{ uri: img }} style={[styles.heroImage, { width: SCREEN_WIDTH, height: Platform.OS === 'web' && width > 700 ? 520 : 300 }]} contentFit="cover" /></Pressable>
            ))}
          </Animated.ScrollView>

          <View style={[styles.imageTopBar, { top: insets.top + 8 }]}>
            <Pressable onPress={() => { if (router.canGoBack()) router.back(); else router.replace('/(tabs)/(home)'); }} style={styles.roundBtn}>
              <ArrowLeft size={22} color={Colors.white} />
            </Pressable>
            <View style={styles.topActions}>
              <Pressable onPress={handleFavorite} style={styles.roundBtn}>
                <Animated.View style={{ transform: [{ scale: heartScale }] }}>
                  <Heart size={22} color={liked ? '#E74C3C' : Colors.white} fill={liked ? '#E74C3C' : 'transparent'} />
                </Animated.View>
              </Pressable>
              <Pressable accessibilityLabel="Share vehicle" onPress={async () => {
                try {
                  const message = `${vehicle.title} — ${formatPrice(vehicle.price)}\n${WEBSITE_URL}vehicle/${encodeURIComponent(vehicle.id)}`;
                  if (Platform.OS === 'web' && !navigator.share) {
                    await navigator.clipboard.writeText(message);
                    window.alert('Vehicle link copied. You can paste it into a message.');
                  } else { await Share.share({ message }); }
                }
                catch { Alert.alert('Unable to share', 'Please try sharing this vehicle again.'); }
              }} style={styles.roundBtn}>
                <Share2 size={20} color={Colors.white} />
              </Pressable>
            </View>
          </View>

          <View pointerEvents="none" style={styles.imageDots}>
            {vehicle.images.map((_, idx) => {
              const inputRange = [(idx - 1) * SCREEN_WIDTH, idx * SCREEN_WIDTH, (idx + 1) * SCREEN_WIDTH];
              const opacity = scrollX.interpolate({
                inputRange,
                outputRange: [0.4, 1, 0.4],
                extrapolate: 'clamp',
              });
              const scale = scrollX.interpolate({
                inputRange,
                outputRange: [1, 1.3, 1],
                extrapolate: 'clamp',
              });
              return (
                <Animated.View
                  key={idx}
                  style={[styles.dot, { opacity, transform: [{ scale }] }]}
                />
              );
            })}
          </View>
        </View>

        <View style={styles.content}>
          {vehicle.videos?.map(uri => <VehicleVideo key={uri} uri={uri} />)}
          <View style={styles.titleSection}>
            <Text style={{ color: Colors.textSecondary, marginBottom: 12 }}>Uploaded {new Date(vehicle.postedDate).toLocaleDateString('en-NG', { day: 'numeric', month: 'long', year: 'numeric' })}</Text>
            <View style={[styles.conditionBadge, { backgroundColor: getConditionColor(vehicle.condition) }]}>
              <Text style={styles.conditionText}>{getConditionLabel(vehicle.condition)}</Text>
            </View>
            <Text style={styles.vehicleTitle}>{vehicle.title}</Text>
            <Text style={styles.vehiclePrice}>{formatPrice(vehicle.price)}</Text>
            <View style={styles.locationRow}>
              <MapPin size={14} color={Colors.accent} />
              <Text style={styles.locationText}>{vehicle.city}, {vehicle.state}</Text>
            </View>
          </View>

          <View style={styles.specsGrid}>
            {specs.map((spec, idx) => {
              const IconComp = spec.icon;
              return (
                <View key={idx} style={styles.specCard}>
                  <IconComp size={18} color={Colors.accent} />
                  <Text style={styles.specLabel}>{spec.label}</Text>
                  <Text style={styles.specValue}>{spec.value}</Text>
                </View>
              );
            })}
          </View>

          <View style={styles.descSection}>
            <Text style={styles.sectionTitle}>Description</Text>
            <Text style={styles.descText}>{vehicle.description}</Text>
          </View>

          <View style={styles.featuresSection}>
            <Text style={styles.sectionTitle}>Features</Text>
            <View style={styles.featuresGrid}>
              {vehicle.features.map((feat, idx) => (
                <View key={idx} style={styles.featureItem}>
                  <CheckCircle size={14} color={Colors.success} />
                  <Text style={styles.featureText}>{feat}</Text>
                </View>
              ))}
            </View>
          </View>

          <Pressable
            onPress={() => router.push(`/dealer/${encodeURIComponent(vehicle.sellerName)}`)}
            style={styles.sellerCard}
          >
            <View style={styles.sellerInfo}>
              <View style={styles.sellerAvatar}>
                <Text style={styles.sellerInitial}>{vehicle.sellerName.charAt(0)}</Text>
              </View>
              <View style={styles.sellerDetails}>
                <View style={styles.sellerNameRow}>
                  <Text style={styles.sellerName}>{vehicle.sellerName}</Text>
                  {vehicle.sellerVerified && (
                    <CheckCircle size={14} color={Colors.success} />
                  )}
                </View>
                <Text style={styles.sellerLabel}>
                  {vehicle.sellerVerified ? 'Verified Dealer' : 'Private Seller'}
                </Text>
              </View>
              <ChevronRight size={20} color={Colors.textMuted} />
            </View>
            {dealerRating.count > 0 && (
              <View style={styles.sellerRatingRow}>
                <StarRating rating={Math.round(dealerRating.average)} size={14} />
                <Text style={styles.sellerRatingText}>
                  {dealerRating.average} ({dealerRating.count} review{dealerRating.count !== 1 ? 's' : ''})
                </Text>
              </View>
            )}
            <View style={styles.viewReviewsRow}>
              <Text style={styles.viewReviewsText}>View reviews & write a review</Text>
              <ChevronRight size={16} color={Colors.accent} />
            </View>
          </Pressable>

          <View style={{ height: 170 }} />
        </View>
      </ScrollView>

      <View style={[styles.bottomBar, { bottom: Math.max(insets.bottom, 8) + 48, paddingBottom: 12 }]}>
        <Pressable onPress={handleCall} style={styles.callBtn}>
          <Phone size={18} color={Colors.white} />
          <Text style={styles.callBtnText}>Call</Text>
        </Pressable>
        <Pressable onPress={handleWhatsApp} style={styles.whatsappBtn}>
          <MessageCircle size={18} color={Colors.white} />
          <Text style={styles.whatsappBtnText}>Message</Text>
        </Pressable>
      </View>
      <MarketplaceBottomNav />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    ...(Platform.OS === 'web' ? { width: '100%' as const, maxWidth: 1120, alignSelf: 'center' as const } : {}),
  },
  notFound: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notFoundText: {
    color: Colors.text,
    fontSize: 18,
    fontWeight: '600' as const,
    marginBottom: 16,
  },
  backBtn: {
    backgroundColor: Colors.accent,
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 12,
  },
  backBtnText: {
    color: Colors.primary,
    fontWeight: '700' as const,
  },
  imageSection: {
    position: 'relative',
  },
  heroImage: {
    width: '100%',
    height: 300,
  },
  imageTopBar: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  roundBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topActions: {
    flexDirection: 'row',
    gap: 10,
  },
  imageDots: {
    position: 'absolute',
    bottom: 65,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: Colors.white,
  },
  content: {
    paddingHorizontal: Platform.OS === 'web' ? 32 : 20,
    paddingTop: 28,
  },
  titleSection: {
    marginBottom: 20,
  },
  conditionBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 20,
    marginBottom: 10,
  },
  conditionText: {
    color: Colors.white,
    fontSize: 12,
    fontWeight: '600' as const,
  },
  vehicleTitle: {
    fontSize: 24,
    fontWeight: '800' as const,
    color: Colors.text,
    marginBottom: 6,
  },
  vehiclePrice: {
    fontSize: 28,
    fontWeight: '800' as const,
    color: Colors.accent,
    marginBottom: 8,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  locationText: {
    color: Colors.textSecondary,
    fontSize: 14,
  },
  specsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 24,
  },
  specCard: {
    width: '31%',
    backgroundColor: Colors.card,
    borderRadius: 14,
    padding: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  specLabel: {
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 6,
  },
  specValue: {
    fontSize: 13,
    fontWeight: '700' as const,
    color: Colors.text,
    marginTop: 2,
    textTransform: 'capitalize' as const,
  },
  descSection: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700' as const,
    color: Colors.text,
    marginBottom: 10,
  },
  descText: {
    fontSize: 14,
    color: Colors.textSecondary,
    lineHeight: 22,
  },
  featuresSection: {
    marginBottom: 24,
  },
  featuresGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.card,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  featureText: {
    color: Colors.text,
    fontSize: 13,
  },
  sellerCard: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  sellerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sellerAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sellerInitial: {
    fontSize: 20,
    fontWeight: '800' as const,
    color: Colors.primary,
  },
  sellerDetails: {
    flex: 1,
    marginLeft: 12,
  },
  sellerNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sellerName: {
    fontSize: 16,
    fontWeight: '700' as const,
    color: Colors.text,
  },
  sellerLabel: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  sellerRatingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.cardBorder,
  },
  sellerRatingText: {
    fontSize: 13,
    color: Colors.textSecondary,
  },
  viewReviewsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    marginTop: 12,
    backgroundColor: Colors.primaryLight,
    paddingVertical: 10,
    borderRadius: 10,
  },
  viewReviewsText: {
    fontSize: 13,
    fontWeight: '600' as const,
    color: Colors.accent,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 12,
    backgroundColor: Colors.primary,
    borderTopWidth: 1,
    borderTopColor: Colors.cardBorder,
  },
  callBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.accent,
    paddingVertical: 14,
    borderRadius: 14,
  },
  callBtnText: {
    color: Colors.white,
    fontSize: 16,
    fontWeight: '700' as const,
  },
  whatsappBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.accent,
    paddingVertical: 14,
    borderRadius: 14,
  },
  whatsappBtnText: {
    color: Colors.white,
    fontSize: 16,
    fontWeight: '700' as const,
  },
});
