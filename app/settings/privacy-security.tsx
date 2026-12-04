import { View, Text, StyleSheet, SafeAreaView, TouchableOpacity, Switch, ScrollView, Alert, ActivityIndicator } from 'react-native';
import { useState } from 'react';
import { useRouter } from 'expo-router';
import AntDesign from '@expo/vector-icons/AntDesign';
import Colors from '@/constants/colors';
import { useAuth } from '@/contexts/AuthContext';

export default function PrivacySecurityScreen() {
  const router = useRouter();
  const { deleteAccount } = useAuth();
  const [profilePrivate, setProfilePrivate] = useState(false);
  const [showEmail, setShowEmail] = useState(true);
  const [showPhone, setShowPhone] = useState(false);
  const [twoFactorAuth, setTwoFactorAuth] = useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete account',
      'This permanently removes your profile, listings, reviews, and related app data. Continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setIsDeletingAccount(true);
            const result = await deleteAccount();
            setIsDeletingAccount(false);

            if (!result.success) {
              Alert.alert('Delete account status', result.message ?? 'We could not fully delete the account.');
              return;
            }

            Alert.alert('Account deleted', 'Your account and related content were deleted.');
            router.replace('/auth');
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <AntDesign name="left" size={24} color={Colors.accent} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Privacy & Security</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Privacy Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Privacy</Text>
          <View style={styles.sectionContent}>
            <View style={styles.settingItem}>
              <View style={styles.settingTextContent}>
                <Text style={styles.title}>Private Profile</Text>
                <Text style={styles.subtitle}>Make your profile private and control who can see your listings</Text>
              </View>
              <Switch value={profilePrivate} onValueChange={setProfilePrivate} />
            </View>
            <View style={styles.divider} />
            <View style={styles.settingItem}>
              <View style={styles.settingTextContent}>
                <Text style={styles.title}>Show Email Address</Text>
                <Text style={styles.subtitle}>Allow others to see your email</Text>
              </View>
              <Switch value={showEmail} onValueChange={setShowEmail} />
            </View>
            <View style={styles.divider} />
            <View style={styles.settingItem}>
              <View style={styles.settingTextContent}>
                <Text style={styles.title}>Show Phone Number</Text>
                <Text style={styles.subtitle}>Allow others to see your phone number</Text>
              </View>
              <Switch value={showPhone} onValueChange={setShowPhone} />
            </View>
          </View>
        </View>

        {/* Security Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Security</Text>
          <View style={styles.sectionContent}>
            <TouchableOpacity style={styles.settingItem}>
              <View style={styles.settingTextContent}>
                <Text style={styles.title}>Change Password</Text>
                <Text style={styles.subtitle}>Update your password regularly for security</Text>
              </View>
              <AntDesign name="right" size={16} color="#ccc" />
            </TouchableOpacity>
            <View style={styles.divider} />
            <View style={styles.settingItem}>
              <View style={styles.settingTextContent}>
                <Text style={styles.title}>Two-Factor Authentication</Text>
                <Text style={styles.subtitle}>Add an extra layer of security to your account</Text>
              </View>
              <Switch value={twoFactorAuth} onValueChange={setTwoFactorAuth} />
            </View>
            <View style={styles.divider} />
            <TouchableOpacity style={styles.settingItem}>
              <View style={styles.settingTextContent}>
                <Text style={styles.title}>Active Sessions</Text>
                <Text style={styles.subtitle}>Manage your active login sessions</Text>
              </View>
              <AntDesign name="right" size={16} color="#ccc" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Data & Storage Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Data & Storage</Text>
          <View style={styles.sectionContent}>
            <TouchableOpacity style={styles.settingItem}>
              <View style={styles.settingTextContent}>
                <Text style={styles.title}>Download Your Data</Text>
                <Text style={styles.subtitle}>Get a copy of all your account data</Text>
              </View>
              <AntDesign name="right" size={16} color="#ccc" />
            </TouchableOpacity>
            <View style={styles.divider} />
            <TouchableOpacity style={styles.settingItem} onPress={handleDeleteAccount} disabled={isDeletingAccount}>
              <View style={styles.settingTextContent}>
                <Text style={styles.title}>Delete Account</Text>
                <Text style={styles.subtitle}>Permanently delete your account and all associated data</Text>
              </View>
              {isDeletingAccount ? <ActivityIndicator color={Colors.danger} /> : <AntDesign name="right" size={16} color="#ccc" />}
            </TouchableOpacity>
          </View>
        </View>

        {/* Blocked Users Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Blocked Users</Text>
          <View style={styles.sectionContent}>
            <TouchableOpacity style={styles.settingItem} onPress={() => router.push('/settings/blocked-users')}>
              <View style={styles.settingTextContent}>
                <Text style={styles.title}>Manage Blocked Users</Text>
                <Text style={styles.subtitle}>View and unblock users</Text>
              </View>
              <AntDesign name="right" size={16} color="#ccc" />
            </TouchableOpacity>
          </View>
        </View>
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
    backgroundColor: Colors.primary,
    borderBottomWidth: 1,
    borderBottomColor: Colors.cardBorder,
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: Colors.text,
    flex: 1,
    textAlign: 'center',
  },
  content: {
    flex: 1,
    paddingVertical: 16,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textMuted,
    paddingHorizontal: 16,
    marginBottom: 8,
    textTransform: 'uppercase',
  },
  sectionContent: {
    backgroundColor: Colors.card,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: Colors.cardBorder,
  },
  settingItem: {
    flexDirection: 'row',
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  settingTextContent: {
    flex: 1,
    marginRight: 12,
  },
  title: {
    fontSize: 16,
    fontWeight: '500',
    color: Colors.text,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 13,
    color: Colors.textSecondary,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.cardBorder,
    marginHorizontal: 16,
  },
});
