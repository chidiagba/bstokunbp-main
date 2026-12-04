import { Plus } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import Colors from '@/constants/colors';

export default function SellTabIcon() {
  return <View style={styles.icon}><Plus size={23} color={Colors.white} strokeWidth={3} /></View>;
}

const styles = StyleSheet.create({
  icon: {
    width: 44, height: 30, borderRadius: 15, backgroundColor: Colors.accent,
    alignItems: 'center', justifyContent: 'center',
  },
});
