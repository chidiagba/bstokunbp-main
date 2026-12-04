import React, { useState } from 'react';
import { View, Text, Pressable, StyleSheet, Linking, Alert } from 'react-native';
import { Image } from 'expo-image';
import { Heart, Phone, Check, ShieldCheck, MoreHorizontal } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { Vehicle } from '@/types/vehicle';
import { useFavorites } from '@/contexts/FavoritesContext';
import { useModeration } from '@/contexts/ModerationContext';
import { normalizePhone } from '@/lib/phone';
import Colors from '@/constants/colors';
import VehicleGallery from './VehicleGallery';
export default function OfferCard({ vehicle, onPress, grid = false }: { vehicle: Vehicle; onPress: () => void; grid?: boolean }) {
  const [gallery, setGallery] = useState(false);
  const { isFavorite, toggleFavorite } = useFavorites();
  const { hideListing, blockUser, reportListing } = useModeration();
  const router = useRouter();
  const parked = isFavorite(vehicle.id);
  const call = () => { const phone = normalizePhone(vehicle.sellerPhone); if (!phone) return Alert.alert('Contact seller', 'Open the vehicle details for available contact information.'); void Linking.openURL(`tel:${phone}`).catch(() => Alert.alert('Unable to call', 'Please use a device that supports calls.')); };
  const message = () => { const phone = normalizePhone(vehicle.sellerPhone).replace('+', ''); if (!phone) return onPress(); void Linking.openURL(`https://wa.me/${phone}?text=${encodeURIComponent(`Hello, I am interested in ${vehicle.title}.`)}`).catch(() => Alert.alert('Unable to open messages', 'Please try again.')); };
  const more = () => Alert.alert('Listing options', vehicle.title, [
    { text: 'Hide listing', onPress: () => void hideListing(vehicle.id) },
    { text: 'Report listing', onPress: () => void reportListing({ listingId: vehicle.id, listingTitle: vehicle.title, listingOwnerId: vehicle.sellerId, reason: 'other' }) },
    { text: 'Block seller', style: 'destructive', onPress: () => Alert.alert('Block seller?', `Hide listings from ${vehicle.sellerName}?`, [{ text: 'Cancel' }, { text: 'Block', style: 'destructive', onPress: () => void blockUser({ blockedUserId: vehicle.sellerId, blockedUserName: vehicle.sellerName, listingId: vehicle.id, listingTitle: vehicle.title }) }]) },
    { text: 'Cancel', style: 'cancel' },
  ]);
  return <View style={styles.card}>
    <View style={[styles.top, grid && { flexDirection: 'column' }]}><Pressable accessibilityRole="button" accessibilityLabel={`View photos of ${vehicle.title}`} onPress={() => setGallery(true)} style={[styles.photo, grid && { width: '100%', height: 130 }]}><Image source={{ uri: vehicle.images[0] }} contentFit="cover" style={{ width: '100%', height: '100%', borderRadius: 5 }} /></Pressable><Pressable onPress={onPress} style={styles.headline}><Text style={styles.title} numberOfLines={2}>{vehicle.title}</Text><Text style={[styles.price, grid && { fontSize: 19 }]}>₦{vehicle.price.toLocaleString('en-NG')}</Text><Text style={styles.condition}>{vehicle.condition === 'foreign-used' ? 'Foreign Used' : vehicle.condition === 'new' ? 'Brand New' : 'Nigerian Used'}</Text><Text style={styles.location}>Uploaded {new Date(vehicle.postedDate).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })}</Text><Text style={styles.type}>{vehicle.transmission} · {vehicle.type}</Text></Pressable></View>
    <Pressable onPress={onPress}><Text style={styles.specs}>FR {vehicle.year} · {vehicle.mileage.toLocaleString()} km · {vehicle.fuelType}</Text>{vehicle.features.slice(0, 3).map((feature, i) => <View key={`${feature}-${i}`} style={styles.feature}><Check size={13} color={Colors.textSecondary} /><Text style={styles.featureText}>{feature}</Text></View>)}</Pressable>
    <View style={styles.sellerRow}><Pressable onPress={() => router.push(`/dealer/${encodeURIComponent(vehicle.sellerName)}`)} style={{ flex: 1 }}><Text style={styles.seller}>{vehicle.sellerName} {vehicle.sellerVerified ? '✓' : ''}</Text><Text style={styles.location}>{vehicle.city}, {vehicle.state}</Text></Pressable>{vehicle.sellerVerified && <ShieldCheck size={15} color={Colors.success} />}<Pressable accessibilityRole="button" accessibilityLabel="Listing options" onPress={more} hitSlop={10}><MoreHorizontal size={20} color={Colors.textMuted} /></Pressable></View>
    <View style={styles.actions}><Pressable accessibilityRole="button" onPress={call} style={styles.button}><Phone size={16} color={Colors.purple} /><Text style={styles.buttonText}>Contact</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel={parked ? 'Remove from Car Park' : 'Park vehicle'} accessibilityState={{ selected: parked }} onPress={() => toggleFavorite(vehicle.id)} style={styles.button}><Heart size={17} color={Colors.purple} fill={parked ? Colors.purple : 'transparent'} /><Text style={styles.buttonText}>{parked ? 'Parked' : 'Park'}</Text></Pressable></View>
    <VehicleGallery images={vehicle.images} visible={gallery} onClose={() => setGallery(false)} onCall={call} onMessage={message} />
  </View>;
}
const styles = StyleSheet.create({ card: { backgroundColor: Colors.card, borderRadius: 13, padding: 15, borderWidth: 1, borderColor: '#242429', marginBottom: 5 }, top: { flexDirection: 'row', gap: 16, minHeight: 174 }, photo: { width: '39%', height: 104 }, headline: { flex: 1 }, title: { fontSize: 15, lineHeight: 23, color: Colors.text, fontWeight: '700' }, price: { color: Colors.text, fontSize: 23, fontWeight: '800', marginTop: 12 }, condition: { color: Colors.success, fontSize: 11, marginTop: 5 }, type: { color: Colors.textSecondary, fontSize: 12, marginTop: 19, textTransform: 'capitalize' }, specs: { color: Colors.text, fontSize: 13, fontWeight: '600', lineHeight: 22, marginTop: 18, marginBottom: 8, textTransform: 'capitalize' }, feature: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 5 }, featureText: { color: Colors.textSecondary, fontSize: 12, flex: 1 }, sellerRow: { flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 10 }, seller: { color: Colors.text, fontSize: 13, fontWeight: '600', lineHeight: 21 }, location: { color: Colors.text, fontSize: 12, lineHeight: 21 }, actions: { flexDirection: 'row', gap: 9, marginTop: 18 }, button: { flex: 1, flexDirection: 'row', gap: 5, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Colors.purpleBorder, borderRadius: 6 }, buttonText: { color: Colors.purple, fontSize: 13, fontWeight: '600' } });
