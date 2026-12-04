import { View, Text, StyleSheet, SafeAreaView, TouchableOpacity, Switch } from 'react-native';
import { useState } from 'react';
import { useRouter } from 'expo-router';
import AntDesign from '@expo/vector-icons/AntDesign';
import Colors from '@/constants/colors';
import { useAuth } from '@/contexts/AuthContext';

interface SettingItem {
  id: string;
  title: string;
  subtitle?: string;
  icon: string;
  route?: string;
  toggle?: boolean;
}

export default function SettingsScreen() {
  const router = useRouter();
  const { signOut, user } = useAuth();
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [darkModeEnabled, setDarkModeEnabled] = useState(false);
  const isDealer = user?.user_metadata?.account_type === 'dealer' || user?.user_metadata?.is_dealer === true;

  const accountSettings: SettingItem[] = [
    ...(user?.app_metadata?.role === 'admin' ? [{
      id: 'duplicate-review', title: 'Duplicate Listing Review', subtitle: 'Review photo and vehicle matches',
      icon: 'Safety', route: '/settings/duplicate-review',
    }] : []),
    {
      id: '1',
      title: 'Profile Information',
      subtitle: 'Edit your profile details',
      icon: 'user',
      route: '/settings/profile-information',
    },
    {
      id: '2',
      title: 'Saved Vehicles',
      subtitle: 'Manage your favorite vehicles',
      icon: 'heart',
      route: '/(tabs)/favorites',
    },
    ...(isDealer ? [{
      id: '3',
      title: 'Dealer Verification',
      subtitle: 'Verify NIN, BVN, passport, or driver\'s license',
      icon: 'Safety',
      route: '/settings/dealer-verification',
    }] : []),
  ];

  const preferencesSettings: SettingItem[] = [
    {
      id: '4',
      title: 'Notifications',
      toggle: notificationsEnabled,
      icon: 'bells',
    },
    {
      id: '5',
      title: 'Dark Mode',
      toggle: darkModeEnabled,
      icon: 'bulb1',
    },
  ];

  const handleNavigate = (route?: string) => {
    if (route) {
      router.push(route as any);
    }
  };

  const renderSettingItem = (item: SettingItem) => (
    <TouchableOpacity
      key={item.id}
      style={styles.settingItem}
      onPress={() => handleNavigate(item.route)}
      disabled={item.toggle !== undefined}
    >
      <View style={styles.settingContent}>
        <AntDesign name={item.icon as any} size={20} color={Colors.accent} style={styles.icon} />
        <View style={styles.textContent}>
          <Text style={styles.title}>{item.title}</Text>
          {item.subtitle && <Text style={styles.subtitle}>{item.subtitle}</Text>}
        </View>
      </View>
      {item.toggle !== undefined ? (
        <Switch
          value={item.toggle}
          onValueChange={(value) => {
            if (item.id === '4') setNotificationsEnabled(value);
            if (item.id === '5') setDarkModeEnabled(value);
          }}
        />
      ) : (
        <AntDesign name="right" size={16} color="#ccc" />
      )}
    </TouchableOpacity>
  );

  const renderSection = (title: string, items: SettingItem[]) => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.sectionContent}>
        {items.map((item, index) => (
          <View key={item.id}>
            {renderSettingItem(item)}
            {index < items.length - 1 && <View style={styles.divider} />}
          </View>
        ))}
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <AntDesign name="left" size={24} color={Colors.accent} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Settings</Text>
        <View style={{ width: 24 }} />
      </View>
      <View style={styles.content}>
        {renderSection('Account', accountSettings)}
        {renderSection('Preferences', preferencesSettings)}
        {renderSection('About', [{ id: 'vehicle-data', title: 'Vehicle data credits', icon: 'info-circle', route: '/settings/vehicle-data-credits' }])}

        <TouchableOpacity style={styles.logoutButton} onPress={signOut}>
          <Text style={styles.logoutText}>Log Out</Text>
        </TouchableOpacity>
      </View>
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
    fontSize: 24,
    fontWeight: 'bold',
    color: Colors.text,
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
  settingContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  icon: {
    marginRight: 12,
  },
  textContent: {
    flex: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: '500',
    color: Colors.text,
    marginBottom: 2,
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
  logoutButton: {
    marginHorizontal: 16,
    marginTop: 24,
    paddingVertical: 12,
    backgroundColor: Colors.card,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.danger,
  },
  logoutText: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.danger,
  },
});
