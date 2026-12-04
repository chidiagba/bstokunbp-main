import { Text } from 'react-native';

export default function FraudWarning() {
  return <Text style={{ backgroundColor: '#151515', color: '#FFD166', padding: 8, fontSize: 11, lineHeight: 15 }}>
    ‼️ Beware of Fraud, do not make payments before physical inspection of the vehicle
  </Text>;
}
