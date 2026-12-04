import { useState } from 'react';
import { Pressable, TextInput, TextInputProps } from 'react-native';
import { Eye, EyeOff } from 'lucide-react-native';
import Colors from '@/constants/colors';

export default function PasswordInput({ iconColor = Colors.textMuted, ...props }: TextInputProps & { iconColor?: string }) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return <>
    <TextInput {...props} secureTextEntry={!visible} autoCorrect={false} />
    <Pressable onPress={() => setVisible(value => !value)} accessibilityRole="button"
      accessibilityLabel={visible ? 'Hide password' : 'Show password'} hitSlop={10} style={{ padding: 10 }}>
      <Icon size={20} color={iconColor} />
    </Pressable>
  </>;
}
