import React, { useMemo } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, StatusBar, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useQuery } from '@tanstack/react-query';
import {
  User,
  Settings,
  HelpCircle,
  Shield,
  Bell,
  FileText,
  ChevronRight,
  LogOut,
  Star,
} from 'lucide-react-native';
import Colors from '@/constants/colors';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';

interface MenuItem {
  icon: React.ElementType;
  label: string;
  subtitle?: string;
  color?: string;
}

const menuItems: MenuItem[] = [
  { icon: Bell, label: 'Notifications', subtitle: 'Manage alerts' },
  { icon: Star, label: 'My Listings', subtitle: 'Manage your ads' },
  { icon: Settings, label: 'Settings', subtitle: 'App preferences' },
  { icon: Shield, label: 'Privacy & Security', subtitle: 'Account protection' },
  { icon: FileText, label: 'Terms of Service', subtitle: 'Legal information' },
  { icon: HelpCircle, label: 'Help & Support', subtitle: 'Get assistance' },
];

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, profile, isLoading, signOut } = useAuth();

  const statsQuery = useQuery({
    queryKey: ['profile-stats', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      if (!user?.id) {
        return { listings: 0, reviews: 0, dealer: false };
      }

      const metadataDealer = user.user_metadata?.account_type === 'dealer' || user.user_metadata?.is_dealer === true;

      const [{ count: listingsCount }, { count: reviewsCount }, { data: dealer }] = await Promise.all([
        supabase.from('listings').select('*', { count: 'exact', head: true }).eq('user_id', user.id),
        supabase.from('reviews').select('*', { count: 'exact', head: true }).eq('reviewer_id', user.id),
        supabase.from('dealers').select('id').eq('user_id', user.id).maybeSingle(),
      ]);

      return {
        listings: listingsCount ?? 0,
        reviews: reviewsCount ?? 0,
        dealer: Boolean(dealer) || metadataDealer,
      };
    },
  });

  const displayName = useMemo(() => {
    if (profile?.fullName) return profile.fullName;
    if (user?.user_metadata?.full_name) return String(user.user_metadata.full_name);
    if (user?.email) return user.email.split('@')[0];
    return 'Guest User';
  }, [profile?.fullName, user?.email, user?.user_metadata]);

  const subtitle = user?.email ?? 'Sign in to manage listings';
  const stats = statsQuery.data ?? { listings: 0, reviews: 0, dealer: false };
  const initials = displayName.trim().charAt(0).toUpperCase() || 'U';

  const handleAuthPress = () => {
    router.push('/auth');
  };

  const handleSignOut = async () => {
    await signOut();
  };

  const handleMenuPress = (label: string) => {
    switch (label) {
      case 'Notifications':
        router.push('/notifications');
        break;
      case 'My Listings':
        router.push('/my-listings');
        break;
      case 'Settings':
        router.push('/settings');
        break;
      case 'Privacy & Security':
        router.push('/settings/privacy-security');
        break;
      case 'Terms of Service':
        router.push('/settings/terms');
        break;
      case 'Help & Support':
        router.push('/settings/help');
        break;
      default:
        break;
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar barStyle="light-content" />
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.title}>Profile</Text>
        </View>

        <LinearGradient
          colors={[Colors.card, Colors.secondary]}
          style={styles.profileCard}
        >
          <View style={styles.avatar}>
            {isLoading ? (
              <ActivityIndicator color={Colors.accent} />
            ) : (
              <Text style={styles.avatarText}>{initials}</Text>
            )}
          </View>
          <View style={styles.profileInfo}>
            <Text style={styles.profileName}>{displayName}</Text>
            <Text style={styles.profileEmail}>{subtitle}</Text>
          </View>
          {!user ? (
            <Pressable style={styles.signInBtn} onPress={handleAuthPress}>
              <Text style={styles.signInText}>Sign In</Text>
            </Pressable>
          ) : null}
        </LinearGradient>

        <View style={styles.statsGrid}>
          <View style={styles.statBox}>
            <Text style={styles.statValue}>{stats.listings}</Text>
            <Text style={styles.statLabel}>Listings</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statValue}>{stats.reviews}</Text>
            <Text style={styles.statLabel}>Reviews</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statValue}>{stats.dealer ? 'Yes' : 'No'}</Text>
            <Text style={styles.statLabel}>Dealer</Text>
          </View>
        </View>

        <View style={styles.menuSection}>
          {menuItems.map((item, index) => {
            const IconComp = item.icon;
            return (
              <Pressable 
                key={index} 
                style={styles.menuItem}
                onPress={() => handleMenuPress(item.label)}
              >
                <View style={styles.menuIconWrap}>
                  <IconComp size={20} color={Colors.accent} />
                </View>
                <View style={styles.menuContent}>
                  <Text style={styles.menuLabel}>{item.label}</Text>
                  {!!item.subtitle && (
                    <Text style={styles.menuSubtitle}>{item.subtitle}</Text>
                  )}
                </View>
                <ChevronRight size={18} color={Colors.textMuted} />
              </Pressable>
            );
          })}
        </View>

        {user ? (
          <Pressable style={styles.logoutBtn} onPress={handleSignOut}>
            <LogOut size={18} color={Colors.danger} />
            <Text style={styles.logoutText}>Sign Out</Text>
          </Pressable>
        ) : (
          <Pressable style={styles.logoutBtn} onPress={handleAuthPress}>
            <User size={18} color={Colors.accent} />
            <Text style={styles.guestCtaText}>Create Account</Text>
          </Pressable>
        )}

        <Text style={styles.version}>BStokunbo v1.0.0</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: '800' as const,
    color: Colors.text,
  },
  profileCard: {
    marginHorizontal: 20,
    borderRadius: 18,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Colors.accent,
  },
  avatarText: {
    fontSize: 24,
    fontWeight: '800' as const,
    color: Colors.accent,
  },
  profileInfo: {
    flex: 1,
    marginLeft: 14,
  },
  profileName: {
    fontSize: 17,
    fontWeight: '700' as const,
    color: Colors.text,
  },
  profileEmail: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  signInBtn: {
    backgroundColor: Colors.accent,
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 20,
  },
  signInText: {
    color: Colors.primary,
    fontWeight: '700' as const,
    fontSize: 13,
  },
  statsGrid: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginTop: 16,
    gap: 10,
  },
  statBox: {
    flex: 1,
    backgroundColor: Colors.card,
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  statValue: {
    fontSize: 22,
    fontWeight: '800' as const,
    color: Colors.accent,
  },
  statLabel: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 4,
  },
  menuSection: {
    marginTop: 24,
    marginHorizontal: 20,
    backgroundColor: Colors.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    overflow: 'hidden',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.cardBorder,
  },
  menuIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: Colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuContent: {
    flex: 1,
    marginLeft: 12,
  },
  menuLabel: {
    fontSize: 15,
    fontWeight: '600' as const,
    color: Colors.text,
  },
  menuSubtitle: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 24,
    marginHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: Colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  logoutText: {
    fontSize: 15,
    fontWeight: '600' as const,
    color: Colors.danger,
  },
  guestCtaText: {
    fontSize: 15,
    fontWeight: '600' as const,
    color: Colors.accent,
  },
  version: {
    textAlign: 'center',
    color: Colors.textMuted,
    fontSize: 12,
    marginTop: 20,
    marginBottom: 40,
  },
});
