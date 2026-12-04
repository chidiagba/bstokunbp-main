import VehiclePhoto from '@/components/VehiclePhoto';
import { useState } from 'react';
import { View, Text, StyleSheet, FlatList, SafeAreaView, TouchableOpacity, Alert, Modal, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import AntDesign from '@expo/vector-icons/AntDesign';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Colors from '@/constants/colors';
import { duplicateLabel } from '@/lib/duplicateDetection';
import { useListings, type Listing } from '../../contexts/ListingsContext';

export default function MyListingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { listings, deleteListing, isSaving } = useListings();
  const [selectedListing, setSelectedListing] = useState<Listing | null>(null);

  const getStatusColor = (status: Listing['status']) => {
    switch (status) {
      case 'active':
        return Colors.success;
      case 'sold':
        return Colors.textMuted;
      case 'pending':
        return Colors.accent;
      default:
        return Colors.badge;
    }
  };

  const handleDelete = async (listing: Listing) => {
    try {
      await deleteListing(listing.id);
      setSelectedListing(null);
      Alert.alert('Deleted', 'Listing deleted successfully.');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to delete listing right now.';
      Alert.alert('Delete failed', message);
    }
  };

  const handleDeletePress = (listing: Listing) => {
    Alert.alert('Delete listing', 'Are you sure you want to delete this listing?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          void handleDelete(listing);
        },
      },
    ]);
  };

  const renderListing = ({ item }: { item: Listing }) => (
    <TouchableOpacity style={styles.listingCard}>
      <View style={styles.imageContainer}>
        {item.imageUrls[0] ? <VehiclePhoto uri={item.imageUrls[0]} style={{ width: '100%', height: '100%' }} /> : <Text style={styles.carEmoji}>{item.image}</Text>}
        <View style={[styles.statusBadge, { backgroundColor: getStatusColor(item.status) }]}>
          <Text style={styles.statusText}>{duplicateLabel(item.duplicateStatus ?? 'unchecked')}</Text>
        </View>
      </View>

      <View style={styles.listingInfo}>
        <Text style={styles.title}>{item.title}</Text>
        <Text style={styles.price}>{item.price}</Text>
        <View style={styles.statsContainer}>
          <View style={styles.stat}>
            <AntDesign name="eye" size={14} color={Colors.textSecondary} />
            <Text style={styles.statText}>{item.views === null ? '-' : `${item.views} views`}</Text>
          </View>
          <Text style={styles.date}>{item.date}</Text>
        </View>
      </View>

      <TouchableOpacity style={styles.actionButton} onPress={() => setSelectedListing(item)}>
        <AntDesign name="ellipsis" size={20} color={Colors.accent} />
      </TouchableOpacity>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <AntDesign name="left" size={24} color={Colors.accent} />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>My Listings</Text>

        <View style={styles.headerSpacer} />
      </View>

      <FlatList
        data={listings}
        renderItem={renderListing}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: Math.max(insets.bottom, 16) + 20 },
        ]}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={styles.emptyText}>No listings yet</Text>
            <Text style={styles.emptySubtext}>Create your first listing to get started</Text>
          </View>
        }
      />



      <Modal visible={!!selectedListing} transparent animationType="fade" onRequestClose={() => setSelectedListing(null)}>
        <Pressable style={styles.modalOverlay} onPress={() => setSelectedListing(null)}>
          <Pressable style={styles.modalCard}>
            <Text style={styles.modalTitle}>Listing Actions</Text>

            <TouchableOpacity
              style={styles.modalAction}
              onPress={() => {
                if (!selectedListing) return;
                setSelectedListing(null);
                router.push({ pathname: '/my-listings/vehivleListing', params: { id: selectedListing.id } });
              }}
              disabled={isSaving}
            >
              <AntDesign name="edit" size={18} color="#111827" />
              <Text style={styles.modalActionText}>Edit Listing</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.modalAction}
              onPress={() => selectedListing && handleDeletePress(selectedListing)}
              disabled={isSaving}
            >
              <AntDesign name="delete" size={18} color="#b42318" />
              <Text style={[styles.modalActionText, styles.deleteText]}>
                {isSaving ? 'Deleting...' : 'Delete Listing'}
              </Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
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
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: Colors.background,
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
  headerSpacer: {
    width: 32,
  },
  listContent: {
    padding: 16,
  },
  listingCard: {
    flexDirection: 'row',
    backgroundColor: Colors.card,
    marginBottom: 12,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 1.41,
  },
  imageContainer: {
    width: 100,
    height: 190,
    backgroundColor: Colors.secondary,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  carEmoji: {
    fontSize: 40,
  },
  statusBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  statusText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
  },
  listingInfo: {
    flex: 1,
    padding: 12,
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text,
    marginBottom: 4,
  },
  price: {
    fontSize: 16,
    fontWeight: 'bold',
    color: Colors.accent,
    marginBottom: 8,
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  stat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statText: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  date: {
    fontSize: 12,
    color: Colors.textMuted,
  },
  actionButton: {
    padding: 12,
    justifyContent: 'center',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: Colors.text,
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    color: Colors.textMuted,
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.3)',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  modalCard: {
    backgroundColor: Colors.primary,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    padding: 16,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 10,
  },
  modalAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
  },
  modalActionText: {
    fontSize: 16,
    color: Colors.text,
    fontWeight: '600',
  },
  deleteText: {
    color: '#b42318',
  },
});
