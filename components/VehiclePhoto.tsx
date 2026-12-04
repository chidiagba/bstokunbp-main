import { useState } from 'react';
import { Modal, View, Pressable, Text, ScrollView, StyleProp, ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import FraudWarning from './FraudWarning';

export default function VehiclePhoto({ uri, style }: { uri: string; style: StyleProp<ViewStyle> }) {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const insets = useSafeAreaInsets();
  return <>
    <Pressable accessibilityRole="button" accessibilityLabel="View vehicle photo full screen"
      onPress={event => { event.stopPropagation(); if (uri) setOpen(true); }} style={style}>
      {uri && !failed ? <Image source={{ uri }} style={{ flex: 1, width: '100%' }} contentFit="cover" onError={() => setFailed(true)} />
        : <View style={{ flex: 1, justifyContent: 'center', padding: 8 }}><Text style={{ color: '#fff' }}>Photo unavailable</Text></View>}
      <FraudWarning />
    </Pressable>
    <Modal visible={open} onRequestClose={() => setOpen(false)} animationType="fade" presentationStyle="fullScreen">
      <View style={{ flex: 1, backgroundColor: '#000', paddingTop: insets.top, paddingBottom: insets.bottom }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close full screen photo" onPress={() => setOpen(false)} style={{ padding: 18, alignSelf: 'flex-end' }}>
          <Text style={{ color: '#fff', fontSize: 18 }}>Close ✕</Text>
        </Pressable>
        <ScrollView maximumZoomScale={4} minimumZoomScale={1} centerContent contentContainerStyle={{ flexGrow: 1 }}>
          <Image source={{ uri }} style={{ flex: 1, minHeight: 300, width: '100%' }} contentFit="contain" />
        </ScrollView>
        <FraudWarning />
      </View>
    </Modal>
  </>;
}
