import VehiclePhoto from './VehiclePhoto';
import React, { useCallback, useRef } from 'react';
import { View, Text, StyleSheet, Pressable, Animated, Alert } from 'react-native';
import { MapPin, Heart, Fuel, Gauge, Calendar, MoreVertical } from 'lucide-react-native';
import { Vehicle } from '@/types/vehicle';
import { useFavorites } from '@/contexts/FavoritesContext';
import { useModeration } from '@/contexts/ModerationContext';
import Colors from '@/constants/colors';
import * as Haptics from 'expo-haptics';

interface VehicleCardProps {
  vehicle: Vehicle;
  onPress: () => void;
  variant?: 'default' | 'compact' | 'featured';
  priceDisplayMode?: 'default' | 'million';
}

function formatPrice(price: number, priceDisplayMode: 'default' | 'million' = 'default'): string {
  const inMillions = Math.round((price / 1000000) * 10) / 10;
  const formattedMillions = Number.isInteger(inMillions) ? inMillions.toFixed(0) : inMillions.toFixed(1);

  if (priceDisplayMode === 'million') {
    return '₦' + formattedMillions + ' million';
  }

  if (price >= 1000000) {
    return '₦' + formattedMillions + 'M';
  }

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

export default React.memo(function VehicleCard({ vehicle, onPress, variant = 'default', priceDisplayMode = 'default' }: VehicleCardProps) {
  const { isFavorite, toggleFavorite } = useFavorites();
  const { blockUser, hideListing, reportListing } = useModeration();
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const heartScale = useRef(new Animated.Value(1)).current;
  const liked = isFavorite(vehicle.id);

  const handlePressIn = useCallback(() => {
    Animated.spring(scaleAnim, {
      toValue: 0.97,
      useNativeDriver: true,
    }).start();
  }, [scaleAnim]);

  const handlePressOut = useCallback(() => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      friction: 3,
      useNativeDriver: true,
    }).start();
  }, [scaleAnim]);

  const handleFavorite = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Animated.sequence([
      Animated.spring(heartScale, { toValue: 1.3, useNativeDriver: true }),
      Animated.spring(heartScale, { toValue: 1, friction: 3, useNativeDriver: true }),
    ]).start();
    toggleFavorite(vehicle.id);
  }, [heartScale, toggleFavorite, vehicle.id]);

  const handleHide = useCallback(() => {
    void hideListing(vehicle.id);
    Alert.alert('Listing hidden', 'This listing has been removed from your feed.');
  }, [hideListing, vehicle.id]);

  const handleReport = useCallback(() => {
    Alert.alert('Report listing', 'Report this listing as objectionable content?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Report',
        style: 'destructive',
        onPress: () => {
          void reportListing({
            listingId: vehicle.id,
            listingTitle: vehicle.title,
            listingOwnerId: vehicle.sellerId,
            reason: 'other',
          });
          Alert.alert('Listing reported', 'Thanks. The listing was hidden from your feed and queued for moderation review.');
        },
      },
    ]);
  }, [reportListing, vehicle.id, vehicle.sellerId, vehicle.title]);

  const handleBlockSeller = useCallback(() => {
    Alert.alert('Block seller', `Block ${vehicle.sellerName} and remove their listings from your feed?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Block',
        style: 'destructive',
        onPress: () => {
          void blockUser({
            blockedUserId: vehicle.sellerId,
            blockedUserName: vehicle.sellerName,
            listingId: vehicle.id,
            listingTitle: vehicle.title,
          });
          Alert.alert('Seller blocked', 'This seller has been blocked and their listings were removed from your feed.');
        },
      },
    ]);
  }, [blockUser, vehicle.id, vehicle.sellerId, vehicle.sellerName, vehicle.title]);

  const openActions = useCallback(() => {
    Alert.alert('Listing actions', vehicle.title, [
      { text: 'Hide listing', onPress: handleHide },
      { text: 'Report listing', onPress: handleReport },
      { text: 'Block seller', style: 'destructive', onPress: handleBlockSeller },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }, [handleBlockSeller, handleHide, handleReport, vehicle.title]);

  if (variant === 'featured') {
    return (
      <Animated.View style={[styles.featuredCard, { transform: [{ scale: scaleAnim }] }]}>
        <Pressable onPress={onPress} onPressIn={handlePressIn} onPressOut={handlePressOut}>
          <VehiclePhoto uri={vehicle.images[0]} style={styles.featuredImage} />
          <View pointerEvents="box-none" style={styles.featuredOverlay}>
            <View style={styles.featuredTopRow}>
              <View style={[styles.conditionBadge, { backgroundColor: getConditionColor(vehicle.condition) }]}>
                <Text style={styles.conditionText}>{getConditionLabel(vehicle.condition)}</Text>
              </View>
              <View style={styles.actionRow}>
                <Pressable onPress={openActions} style={styles.moreBtn} hitSlop={12}>
                  <MoreVertical size={18} color={Colors.white} />
                </Pressable>
                <Pressable onPress={handleFavorite} hitSlop={12}>
                  <Animated.View style={{ transform: [{ scale: heartScale }] }}>
                    <Heart
                      size={22}
                      color={liked ? '#E74C3C' : Colors.white}
                      fill={liked ? '#E74C3C' : 'transparent'}
                    />
                  </Animated.View>
                </Pressable>
              </View>
            </View>
            <View style={styles.featuredBottom}>
              <Text style={styles.featuredTitle} numberOfLines={1}>{vehicle.title}</Text><Text style={{ color: Colors.textSecondary, fontSize: 12, marginTop: 4 }}>Uploaded {new Date(vehicle.postedDate).toLocaleDateString('en-NG')}</Text>
              <Text style={styles.featuredPrice}>{formatPrice(vehicle.price, priceDisplayMode)}</Text>
              <View style={styles.featuredMeta}>
                <MapPin size={12} color={Colors.textSecondary} />
                <Text style={styles.metaText}>{vehicle.city}, {vehicle.state}</Text>
              </View>
            </View>
          </View>
        </Pressable>
      </Animated.View>
    );
  }

  if (variant === 'compact') {
    return (
      <Animated.View style={[styles.compactCard, { transform: [{ scale: scaleAnim }] }]}>
        <Pressable onPress={onPress} onPressIn={handlePressIn} onPressOut={handlePressOut} style={styles.compactInner}>
          <VehiclePhoto uri={vehicle.images[0]} style={styles.compactImage} />
          <View style={styles.compactInfo}>
            <Text style={styles.compactTitle} numberOfLines={2}>{vehicle.title}</Text><Text style={{ color: Colors.textSecondary, fontSize: 12, marginTop: 4 }}>Uploaded {new Date(vehicle.postedDate).toLocaleDateString('en-NG')}</Text>
            <Text style={styles.compactPrice}>{formatPrice(vehicle.price, priceDisplayMode)}</Text>
            <View style={styles.compactMeta}>
              <MapPin size={11} color={Colors.textSecondary} />
              <Text style={styles.compactMetaText}>{vehicle.city}, {vehicle.state}</Text>
            </View>
          </View>
          <Pressable onPress={openActions} style={styles.compactMoreBtn} hitSlop={12}>
            <MoreVertical size={18} color={Colors.textMuted} />
          </Pressable>
          <Pressable onPress={handleFavorite} style={styles.compactHeart} hitSlop={12}>
            <Animated.View style={{ transform: [{ scale: heartScale }] }}>
              <Heart size={18} color={liked ? '#E74C3C' : Colors.textMuted} fill={liked ? '#E74C3C' : 'transparent'} />
            </Animated.View>
          </Pressable>
        </Pressable>
      </Animated.View>
    );
  }

  return (
    <Animated.View style={[styles.card, { transform: [{ scale: scaleAnim }] }]}>
      <Pressable onPress={onPress} onPressIn={handlePressIn} onPressOut={handlePressOut}>
        <View style={styles.imageContainer}>
          <VehiclePhoto uri={vehicle.images[0]} style={styles.image} />
          <View pointerEvents="box-none" style={styles.imageOverlay}>
            <View style={[styles.conditionBadge, { backgroundColor: getConditionColor(vehicle.condition) }]}>
              <Text style={styles.conditionText}>{getConditionLabel(vehicle.condition)}</Text>
            </View>
            <View style={styles.actionRow}>
              <Pressable onPress={openActions} style={styles.moreBtn} hitSlop={12}>
                <MoreVertical size={18} color={Colors.white} />
              </Pressable>
              <Pressable onPress={handleFavorite} style={styles.heartBtn} hitSlop={12}>
                <Animated.View style={{ transform: [{ scale: heartScale }] }}>
                  <Heart size={20} color={liked ? '#E74C3C' : Colors.white} fill={liked ? '#E74C3C' : 'transparent'} />
                </Animated.View>
              </Pressable>
            </View>
          </View>
        </View>
        <View style={styles.info}>
          <Text style={styles.title} numberOfLines={1}>{vehicle.title}</Text><Text style={{ color: Colors.textSecondary, fontSize: 12, marginTop: 4 }}>Uploaded {new Date(vehicle.postedDate).toLocaleDateString('en-NG')}</Text>
          <Text style={styles.price}>{formatPrice(vehicle.price, priceDisplayMode)}</Text>
          <View style={styles.specs}>
            <View style={styles.specItem}>
              <Calendar size={12} color={Colors.textSecondary} />
              <Text style={styles.specText}>{vehicle.year}</Text>
            </View>
            <View style={styles.specItem}>
              <Gauge size={12} color={Colors.textSecondary} />
              <Text style={styles.specText}>{(vehicle.mileage / 1000).toFixed(0)}k km</Text>
            </View>
            <View style={styles.specItem}>
              <Fuel size={12} color={Colors.textSecondary} />
              <Text style={styles.specText}>{vehicle.fuelType}</Text>
            </View>
          </View>
          <View style={styles.locationRow}>
            <MapPin size={12} color={Colors.accent} />
            <Text style={styles.locationText}>{vehicle.city}, {vehicle.state}</Text>
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  imageContainer: {
    position: 'relative',
  },
  image: {
    width: '100%',
    height: 180,
  },
  imageOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 12,
  },
  conditionBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  conditionText: {
    color: Colors.white,
    fontSize: 11,
    fontWeight: '600' as const,
  },
  heartBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(0,0,0,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  moreBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(0,0,0,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: {
    padding: 14,
  },
  title: {
    color: Colors.text,
    fontSize: 16,
    fontWeight: '700' as const,
    marginBottom: 4,
  },
  price: {
    color: Colors.accent,
    fontSize: 20,
    fontWeight: '800' as const,
    marginBottom: 10,
  },
  specs: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 8,
  },
  specItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  specText: {
    color: Colors.textSecondary,
    fontSize: 12,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  locationText: {
    color: Colors.textSecondary,
    fontSize: 12,
  },
  featuredCard: {
    width: 280,
    height: 220,
    borderRadius: 16,
    overflow: 'hidden',
    marginRight: 14,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  featuredImage: {
    width: '100%',
    height: '100%',
  },
  featuredOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'space-between',
  },
  featuredTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 12,
  },
  featuredBottom: {
    marginBottom: 62,
    padding: 12,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  featuredTitle: {
    color: Colors.white,
    fontSize: 14,
    fontWeight: '700' as const,
  },
  featuredPrice: {
    color: Colors.accent,
    fontSize: 18,
    fontWeight: '800' as const,
    marginTop: 2,
  },
  featuredMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  metaText: {
    color: Colors.textSecondary,
    fontSize: 11,
  },
  compactCard: {
    backgroundColor: Colors.card,
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 10,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  compactInner: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  compactImage: {
    width: 100,
    height: 170,
  },
  compactInfo: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  compactMoreBtn: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactTitle: {
    color: Colors.text,
    fontSize: 13,
    fontWeight: '600' as const,
  },
  compactPrice: {
    color: Colors.accent,
    fontSize: 15,
    fontWeight: '700' as const,
    marginTop: 2,
  },
  compactMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginTop: 3,
  },
  compactMetaText: {
    color: Colors.textSecondary,
    fontSize: 11,
  },
  compactHeart: {
    padding: 12,
  },
});
