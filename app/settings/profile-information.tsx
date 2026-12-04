import { SafeAreaView, View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput, Alert, ActivityIndicator } from 'react-native';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'expo-router';
import AntDesign from '@expo/vector-icons/AntDesign';
import Colors from '@/constants/colors';
import { useAuth } from '@/contexts/AuthContext';

type EditableFieldProps = {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  keyboardType?: 'default' | 'phone-pad';
  multiline?: boolean;
};

function EditableField({ label, value, onChangeText, placeholder, keyboardType = 'default', multiline = false }: EditableFieldProps) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <TextInput
        style={[styles.rowInput, multiline && styles.rowInputMultiline]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={Colors.textMuted}
        keyboardType={keyboardType}
        multiline={multiline}
        numberOfLines={multiline ? 3 : 1}
      />
    </View>
  );
}

export default function ProfileInformationScreen() {
  const router = useRouter();
  const { user, profile, updateProfile } = useAuth();
  const [isSaving, setIsSaving] = useState(false);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [state, setState] = useState('');
  const [city, setCity] = useState('');
  const [bio, setBio] = useState('');

  const displayName = useMemo(() => {
    if (profile?.fullName) return profile.fullName;
    if (typeof user?.user_metadata?.full_name === 'string' && user.user_metadata.full_name.trim().length > 0) {
      return user.user_metadata.full_name;
    }
    if (user?.email) return user.email.split('@')[0];
    return 'User';
  }, [profile?.fullName, user?.email, user?.user_metadata]);

  useEffect(() => {
    setFullName(profile?.fullName ?? displayName);
    setPhone(profile?.phone ?? '');
    setState(profile?.state ?? '');
    setCity(profile?.city ?? '');
    setBio(profile?.bio ?? '');
  }, [profile, displayName]);

  const avatarLetter = displayName.trim().charAt(0).toUpperCase() || 'U';

  const handleSave = async () => {
    if (!fullName.trim()) {
      Alert.alert('Full name required', 'Please enter your full name.');
      return;
    }

    setIsSaving(true);
    const result = await updateProfile({ fullName, phone, state, city, bio });
    setIsSaving(false);

    if (!result.success) {
      Alert.alert('Save failed', result.message ?? 'Unable to update your profile right now.');
      return;
    }

    Alert.alert('Profile updated', 'Your profile information has been saved.');
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <AntDesign name="left" size={24} color={Colors.accent} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Profile Information</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.profileCard}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarText}>{avatarLetter}</Text>
          </View>
          <View style={styles.profileTextWrap}>
            <Text style={styles.name}>{displayName}</Text>
            <Text style={styles.email}>{user?.email || 'No email'}</Text>
          </View>
        </View>

        <View style={styles.infoCard}>
          <EditableField label="Full Name" value={fullName} onChangeText={setFullName} placeholder="Enter your full name" />
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Email</Text>
            <Text style={styles.readOnlyValue}>{user?.email || 'Not set'}</Text>
          </View>
          <EditableField
            label="Phone"
            value={phone}
            onChangeText={setPhone}
            placeholder="Enter your phone number"
            keyboardType="phone-pad"
          />
          <EditableField label="State" value={state} onChangeText={setState} placeholder="Enter your state" />
          <EditableField label="City" value={city} onChangeText={setCity} placeholder="Enter your city" />
          <EditableField label="Bio" value={bio} onChangeText={setBio} placeholder="Tell us about yourself" multiline />
        </View>

        <TouchableOpacity style={[styles.saveButton, isSaving && styles.saveButtonDisabled]} onPress={handleSave} disabled={isSaving}>
          {isSaving ? <ActivityIndicator size="small" color="#ffffff" /> : <Text style={styles.saveButtonText}>Save Changes</Text>}
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.cardBorder,
    backgroundColor: Colors.primary,
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    color: Colors.text,
    fontSize: 20,
    fontWeight: '700',
  },
  headerSpacer: {
    width: 24,
  },
  content: {
    padding: 16,
    paddingBottom: 28,
  },
  profileCard: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: 14,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  avatarCircle: {
    width: 62,
    height: 62,
    borderRadius: 31,
    borderWidth: 2,
    borderColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.secondary,
  },
  avatarText: {
    color: Colors.accent,
    fontSize: 28,
    fontWeight: '800',
  },
  profileTextWrap: {
    marginLeft: 12,
    flex: 1,
  },
  name: {
    color: Colors.text,
    fontSize: 19,
    fontWeight: '700',
  },
  email: {
    color: Colors.textSecondary,
    marginTop: 2,
    fontSize: 14,
  },
  infoCard: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: 14,
    overflow: 'hidden',
  },
  row: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.cardBorder,
  },
  rowLabel: {
    color: Colors.textMuted,
    fontSize: 12,
    marginBottom: 6,
    textTransform: 'uppercase',
    fontWeight: '600',
  },
  rowInput: {
    color: Colors.text,
    fontSize: 16,
    fontWeight: '500',
    padding: 0,
  },
  rowInputMultiline: {
    minHeight: 60,
    textAlignVertical: 'top',
  },
  readOnlyValue: {
    color: Colors.textSecondary,
    fontSize: 16,
    fontWeight: '500',
  },
  saveButton: {
    marginTop: 20,
    backgroundColor: Colors.accent,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
});
