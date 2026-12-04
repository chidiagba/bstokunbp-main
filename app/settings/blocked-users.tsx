import { Alert, SafeAreaView, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import AntDesign from '@expo/vector-icons/AntDesign';
import Colors from '@/constants/colors';
import { useModeration } from '@/contexts/ModerationContext';

export default function BlockedUsersScreen() {
  const router = useRouter();
  const { blockedUsers, unblockUser } = useModeration();

  const handleUnblock = (userId: string, name: string) => {
    Alert.alert('Unblock user', `Allow ${name} back into your feed?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Unblock',
        onPress: () => {
          void unblockUser(userId);
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <AntDesign name="left" size={24} color={Colors.accent} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Blocked Users</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {blockedUsers.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>No blocked users</Text>
            <Text style={styles.emptyText}>Blocked sellers will appear here so you can review or unblock them later.</Text>
          </View>
        ) : (
          blockedUsers.map((entry) => (
            <View key={entry.userId} style={styles.card}>
              <View style={styles.cardContent}>
                <Text style={styles.name}>{entry.name}</Text>
                <Text style={styles.meta}>Blocked on {new Date(entry.blockedAt).toLocaleDateString('en-NG')}</Text>
              </View>
              <TouchableOpacity style={styles.unblockButton} onPress={() => handleUnblock(entry.userId, entry.name)}>
                <Text style={styles.unblockText}>Unblock</Text>
              </TouchableOpacity>
            </View>
          ))
        )}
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
  },
  headerSpacer: {
    width: 32,
  },
  content: {
    padding: 16,
    gap: 12,
  },
  emptyState: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  emptyTitle: {
    color: Colors.text,
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 6,
  },
  emptyText: {
    color: Colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  cardContent: {
    flex: 1,
    marginRight: 16,
  },
  name: {
    color: Colors.text,
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 4,
  },
  meta: {
    color: Colors.textSecondary,
    fontSize: 13,
  },
  unblockButton: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: Colors.secondary,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  unblockText: {
    color: Colors.accent,
    fontWeight: '700',
  },
});