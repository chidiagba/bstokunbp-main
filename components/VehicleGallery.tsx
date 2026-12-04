import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Modal, Pressable, FlatList, ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { X, ChevronLeft, ChevronRight, Images } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Colors from '@/constants/colors';
import FraudWarning from './FraudWarning';
export default function VehicleGallery({ images, visible, onClose, initialIndex = 0, onCall, onMessage }: { images: string[]; visible: boolean; onClose: () => void; initialIndex?: number; onCall?: () => void; onMessage?: () => void }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [index, setIndex] = useState(initialIndex);
  const [grid, setGrid] = useState(false);
  const list = useRef<FlatList<string>>(null);
  const count = images.length;
  useEffect(() => { if (visible) { setIndex(Math.max(0, Math.min(initialIndex, count - 1))); setGrid(false); } }, [visible, initialIndex, count]);
  const move = (next: number) => { const value = Math.max(0, Math.min(next, count - 1)); setIndex(value); list.current?.scrollToOffset({ offset: value * width, animated: true }); };
  return <Modal visible={visible} onRequestClose={() => grid ? setGrid(false) : onClose()} animationType="fade" presentationStyle="fullScreen"><View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
    <View style={styles.header}><Pressable accessibilityRole="button" accessibilityLabel={grid ? 'Back to photo' : 'Close gallery'} hitSlop={12} onPress={() => grid ? setGrid(false) : onClose()}>{grid ? <ChevronLeft size={27} color={Colors.text} /> : <X size={28} color={Colors.text} />}</Pressable>{grid && <Text style={styles.title}>{count} images</Text>}<View style={{ width: 28 }} /></View>
    {grid ? <FlatList data={images} key="grid" numColumns={2} keyExtractor={(uri, i) => `${uri}-${i}`} contentContainerStyle={{ padding: 8 }} renderItem={({ item, index: photo }) => <Pressable accessibilityRole="button" accessibilityLabel={`Open photo ${photo + 1}`} onPress={() => { setIndex(photo); setGrid(false); }} style={{ width: '50%', padding: 4 }}><Image source={{ uri: item }} contentFit="cover" style={{ width: '100%', aspectRatio: 1.05, borderRadius: 6 }} /></Pressable>} /> : count ? <FlatList key={`photos-${width}`} ref={list} data={images} horizontal pagingEnabled initialScrollIndex={index} getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })} keyExtractor={(uri, i) => `${uri}-${i}`} showsHorizontalScrollIndicator={false} onMomentumScrollEnd={e => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))} renderItem={({ item }) => <ScrollView maximumZoomScale={4} minimumZoomScale={1} centerContent style={{ width }} contentContainerStyle={{ flex: 1, justifyContent: 'center' }}><Image source={{ uri: item }} contentFit="contain" accessibilityLabel={`Vehicle photo ${index + 1}`} style={{ width, height: '100%' }} /></ScrollView>} /> : <View style={{ flex: 1, justifyContent: 'center' }}><Text style={styles.title}>No photos available</Text></View>}
    {!grid && <View style={styles.controls}><Pressable accessibilityRole="button" accessibilityLabel="Previous photo" disabled={index === 0} style={{ opacity: index === 0 ? 0.3 : 1 }} onPress={() => move(index - 1)}><ChevronLeft size={27} color={Colors.text} /></Pressable><Pressable accessibilityRole="button" accessibilityLabel="View all images" onPress={() => setGrid(true)} style={styles.counter}><Images size={17} color={Colors.text} /><Text style={styles.title}>{count ? index + 1 : 0}/{count}</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel="Next photo" disabled={index >= count - 1} style={{ opacity: index >= count - 1 ? 0.3 : 1 }} onPress={() => move(index + 1)}><ChevronRight size={27} color={Colors.text} /></Pressable></View>}
    {grid && onCall && onMessage && <View style={styles.contact}><Pressable style={styles.action} onPress={onCall}><Text style={styles.title}>Call</Text></Pressable><Pressable style={styles.action} onPress={onMessage}><Text style={styles.title}>Message</Text></Pressable></View>}
    <FraudWarning />
  </View></Modal>;
}
const styles = StyleSheet.create({ screen: { flex: 1, backgroundColor: '#080B0C' }, header: { height: 60, paddingHorizontal: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, title: { color: Colors.text, fontWeight: '600', fontSize: 14, textAlign: 'center' }, controls: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 45, paddingVertical: 25 }, counter: { flexDirection: 'row', gap: 8, alignItems: 'center', padding: 10 }, contact: { flexDirection: 'row', gap: 9, padding: 12 }, action: { flex: 1, backgroundColor: Colors.accent, borderRadius: 6, padding: 13 } });
