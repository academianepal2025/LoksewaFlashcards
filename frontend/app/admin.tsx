import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Alert,
  ActivityIndicator,
  RefreshControl,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { COLORS, SIZES, SHADOWS } from '../src/constants/theme';
import { useAuth } from '../src/context/AuthContext';
import { adminApi } from '../src/services/api';

interface PaymentReceipt {
  id: string;
  user_id: string;
  email: string;
  user_name?: string;
  user_picture?: string;
  receipt_image: string;
  remarks: string;
  status: string;
  submitted_at: string;
  reviewed_at?: string;
  reviewed_by?: string;
  rejection_reason?: string;
}

export default function AdminScreen() {
  const router = useRouter();
  const { user } = useAuth();
  
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [receipts, setReceipts] = useState<PaymentReceipt[]>([]);
  const [filter, setFilter] = useState<'pending' | 'approved' | 'rejected' | 'all'>('pending');
  const [selectedReceipt, setSelectedReceipt] = useState<PaymentReceipt | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    checkAdminAccess();
  }, []);

  useEffect(() => {
    if (isAdmin) {
      fetchReceipts();
    }
  }, [isAdmin, filter]);

  const checkAdminAccess = async () => {
    try {
      const response = await adminApi.checkAccess();
      setIsAdmin(response.data.is_admin);
    } catch (error) {
      setIsAdmin(false);
    } finally {
      setLoading(false);
    }
  };

  const fetchReceipts = async () => {
    try {
      const response = filter === 'all' 
        ? await adminApi.getAllPayments()
        : await adminApi.getAllPayments(filter);
      setReceipts(response.data);
    } catch (error) {
      console.error('Error fetching receipts:', error);
      Alert.alert('Error', 'Failed to fetch payment receipts');
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchReceipts();
    setRefreshing(false);
  };

  const handleApprove = async (receipt: PaymentReceipt) => {
    Alert.alert(
      'Approve Payment',
      `Are you sure you want to activate premium for ${receipt.email}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Approve',
          style: 'default',
          onPress: async () => {
            setActionLoading(true);
            try {
              await adminApi.approvePayment(receipt.id);
              Alert.alert('Success', `Premium activated for ${receipt.email}`);
              setSelectedReceipt(null);
              fetchReceipts();
            } catch (error) {
              Alert.alert('Error', 'Failed to approve payment');
            } finally {
              setActionLoading(false);
            }
          },
        },
      ]
    );
  };

  const handleReject = async (receipt: PaymentReceipt) => {
    Alert.alert(
      'Reject Payment',
      `Are you sure you want to reject payment from ${receipt.email}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reject',
          style: 'destructive',
          onPress: async () => {
            setActionLoading(true);
            try {
              await adminApi.rejectPayment(receipt.id, 'Invalid or unclear receipt');
              Alert.alert('Success', `Payment rejected for ${receipt.email}`);
              setSelectedReceipt(null);
              fetchReceipts();
            } catch (error) {
              Alert.alert('Error', 'Failed to reject payment');
            } finally {
              setActionLoading(false);
            }
          },
        },
      ]
    );
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending':
        return COLORS.warning;
      case 'approved':
        return COLORS.success;
      case 'rejected':
        return COLORS.error;
      default:
        return COLORS.textSecondary;
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (!isAdmin) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()}>
            <Feather name="arrow-left" size={24} color={COLORS.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Admin Panel</Text>
          <View style={{ width: 24 }} />
        </View>
        <View style={styles.accessDeniedContainer}>
          <Feather name="shield-off" size={64} color={COLORS.error} />
          <Text style={styles.accessDeniedTitle}>Access Denied</Text>
          <Text style={styles.accessDeniedText}>
            You don't have permission to access the admin panel.
          </Text>
          <Text style={styles.accessDeniedEmail}>
            Logged in as: {user?.email}
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Feather name="arrow-left" size={24} color={COLORS.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Payment Receipts</Text>
        <TouchableOpacity onPress={onRefresh}>
          <Feather name="refresh-cw" size={24} color={COLORS.primary} />
        </TouchableOpacity>
      </View>

      {/* Filter Tabs */}
      <View style={styles.filterContainer}>
        {(['pending', 'approved', 'rejected', 'all'] as const).map((f) => (
          <TouchableOpacity
            key={f}
            style={[styles.filterTab, filter === f && styles.filterTabActive]}
            onPress={() => setFilter(f)}
          >
            <Text style={[styles.filterText, filter === f && styles.filterTextActive]}>
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />
        }
      >
        {receipts.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Feather name="inbox" size={48} color={COLORS.textSecondary} />
            <Text style={styles.emptyText}>No {filter} receipts</Text>
          </View>
        ) : (
          receipts.map((receipt) => (
            <TouchableOpacity
              key={receipt.id}
              style={styles.receiptCard}
              onPress={() => setSelectedReceipt(receipt)}
            >
              <View style={styles.receiptHeader}>
                {receipt.user_picture ? (
                  <Image source={{ uri: receipt.user_picture }} style={styles.userAvatar} />
                ) : (
                  <View style={styles.userAvatarPlaceholder}>
                    <Feather name="user" size={20} color={COLORS.white} />
                  </View>
                )}
                <View style={styles.receiptInfo}>
                  <Text style={styles.userName}>{receipt.user_name || 'Unknown User'}</Text>
                  <Text style={styles.userEmail}>{receipt.email}</Text>
                </View>
                <View style={[styles.statusBadge, { backgroundColor: getStatusColor(receipt.status) + '20' }]}>
                  <Text style={[styles.statusText, { color: getStatusColor(receipt.status) }]}>
                    {receipt.status}
                  </Text>
                </View>
              </View>
              <View style={styles.receiptFooter}>
                <Text style={styles.dateText}>
                  <Feather name="clock" size={12} color={COLORS.textSecondary} />{' '}
                  {formatDate(receipt.submitted_at)}
                </Text>
                <Feather name="chevron-right" size={20} color={COLORS.textSecondary} />
              </View>
            </TouchableOpacity>
          ))
        )}
        <View style={{ height: 20 }} />
      </ScrollView>

      {/* Receipt Detail Modal */}
      <Modal
        visible={selectedReceipt !== null}
        animationType="slide"
        transparent
        onRequestClose={() => setSelectedReceipt(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Receipt Details</Text>
              <TouchableOpacity onPress={() => setSelectedReceipt(null)}>
                <Feather name="x" size={24} color={COLORS.text} />
              </TouchableOpacity>
            </View>

            {selectedReceipt && (
              <ScrollView style={styles.modalScroll}>
                {/* User Info */}
                <View style={styles.userSection}>
                  {selectedReceipt.user_picture ? (
                    <Image source={{ uri: selectedReceipt.user_picture }} style={styles.modalAvatar} />
                  ) : (
                    <View style={[styles.userAvatarPlaceholder, { width: 60, height: 60, borderRadius: 30 }]}>
                      <Feather name="user" size={30} color={COLORS.white} />
                    </View>
                  )}
                  <Text style={styles.modalUserName}>{selectedReceipt.user_name || 'Unknown'}</Text>
                  <Text style={styles.modalUserEmail}>{selectedReceipt.email}</Text>
                </View>

                {/* Receipt Image */}
                <View style={styles.imageSection}>
                  <Text style={styles.sectionTitle}>Payment Receipt</Text>
                  <Image
                    source={{ uri: selectedReceipt.receipt_image }}
                    style={styles.receiptImage}
                    resizeMode="contain"
                  />
                </View>

                {/* Details */}
                <View style={styles.detailsSection}>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Status</Text>
                    <View style={[styles.statusBadge, { backgroundColor: getStatusColor(selectedReceipt.status) + '20' }]}>
                      <Text style={[styles.statusText, { color: getStatusColor(selectedReceipt.status) }]}>
                        {selectedReceipt.status}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Submitted</Text>
                    <Text style={styles.detailValue}>{formatDate(selectedReceipt.submitted_at)}</Text>
                  </View>
                  {selectedReceipt.remarks && (
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Remarks</Text>
                      <Text style={styles.detailValue}>{selectedReceipt.remarks}</Text>
                    </View>
                  )}
                  {selectedReceipt.reviewed_at && (
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Reviewed</Text>
                      <Text style={styles.detailValue}>{formatDate(selectedReceipt.reviewed_at)}</Text>
                    </View>
                  )}
                  {selectedReceipt.reviewed_by && (
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Reviewed By</Text>
                      <Text style={styles.detailValue}>{selectedReceipt.reviewed_by}</Text>
                    </View>
                  )}
                  {selectedReceipt.rejection_reason && (
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Reason</Text>
                      <Text style={[styles.detailValue, { color: COLORS.error }]}>
                        {selectedReceipt.rejection_reason}
                      </Text>
                    </View>
                  )}
                </View>

                {/* Action Buttons */}
                {selectedReceipt.status === 'pending' && (
                  <View style={styles.actionButtons}>
                    <TouchableOpacity
                      style={[styles.actionButton, styles.rejectButton]}
                      onPress={() => handleReject(selectedReceipt)}
                      disabled={actionLoading}
                    >
                      {actionLoading ? (
                        <ActivityIndicator color={COLORS.white} size="small" />
                      ) : (
                        <>
                          <Feather name="x-circle" size={20} color={COLORS.white} />
                          <Text style={styles.actionButtonText}>Reject</Text>
                        </>
                      )}
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.actionButton, styles.approveButton]}
                      onPress={() => handleApprove(selectedReceipt)}
                      disabled={actionLoading}
                    >
                      {actionLoading ? (
                        <ActivityIndicator color={COLORS.white} size="small" />
                      ) : (
                        <>
                          <Feather name="check-circle" size={20} color={COLORS.white} />
                          <Text style={styles.actionButtonText}>Approve</Text>
                        </>
                      )}
                    </TouchableOpacity>
                  </View>
                )}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SIZES.lg,
    paddingVertical: SIZES.md,
  },
  headerTitle: {
    fontSize: SIZES.lg,
    fontWeight: '700',
    color: COLORS.text,
  },
  accessDeniedContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SIZES.xl,
  },
  accessDeniedTitle: {
    fontSize: SIZES.xl,
    fontWeight: '700',
    color: COLORS.error,
    marginTop: SIZES.lg,
    marginBottom: SIZES.sm,
  },
  accessDeniedText: {
    fontSize: SIZES.md,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  accessDeniedEmail: {
    fontSize: SIZES.sm,
    color: COLORS.textLight,
    marginTop: SIZES.md,
  },
  filterContainer: {
    flexDirection: 'row',
    paddingHorizontal: SIZES.lg,
    marginBottom: SIZES.md,
    gap: SIZES.sm,
  },
  filterTab: {
    flex: 1,
    paddingVertical: SIZES.sm,
    borderRadius: SIZES.radius,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    ...SHADOWS.small,
  },
  filterTabActive: {
    backgroundColor: COLORS.primary,
  },
  filterText: {
    fontSize: SIZES.sm,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  filterTextActive: {
    color: COLORS.white,
  },
  scrollView: {
    flex: 1,
    paddingHorizontal: SIZES.lg,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: SIZES.xxl * 2,
  },
  emptyText: {
    fontSize: SIZES.md,
    color: COLORS.textSecondary,
    marginTop: SIZES.md,
  },
  receiptCard: {
    backgroundColor: COLORS.white,
    borderRadius: SIZES.radius,
    padding: SIZES.md,
    marginBottom: SIZES.md,
    ...SHADOWS.small,
  },
  receiptHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  userAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  userAvatarPlaceholder: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.secondary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  receiptInfo: {
    flex: 1,
    marginLeft: SIZES.md,
  },
  userName: {
    fontSize: SIZES.md,
    fontWeight: '600',
    color: COLORS.text,
  },
  userEmail: {
    fontSize: SIZES.sm,
    color: COLORS.textSecondary,
  },
  statusBadge: {
    paddingHorizontal: SIZES.sm,
    paddingVertical: SIZES.xs,
    borderRadius: SIZES.radius,
  },
  statusText: {
    fontSize: SIZES.xs,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  receiptFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: SIZES.sm,
    paddingTop: SIZES.sm,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  dateText: {
    fontSize: SIZES.sm,
    color: COLORS.textSecondary,
  },
  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: SIZES.radiusLg,
    borderTopRightRadius: SIZES.radiusLg,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: SIZES.lg,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  modalTitle: {
    fontSize: SIZES.lg,
    fontWeight: '700',
    color: COLORS.text,
  },
  modalScroll: {
    padding: SIZES.lg,
  },
  userSection: {
    alignItems: 'center',
    marginBottom: SIZES.lg,
  },
  modalAvatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
  },
  modalUserName: {
    fontSize: SIZES.lg,
    fontWeight: '600',
    color: COLORS.text,
    marginTop: SIZES.sm,
  },
  modalUserEmail: {
    fontSize: SIZES.sm,
    color: COLORS.textSecondary,
  },
  imageSection: {
    marginBottom: SIZES.lg,
  },
  sectionTitle: {
    fontSize: SIZES.md,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: SIZES.sm,
  },
  receiptImage: {
    width: '100%',
    height: 300,
    borderRadius: SIZES.radius,
    backgroundColor: COLORS.border,
  },
  detailsSection: {
    marginBottom: SIZES.lg,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: SIZES.sm,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  detailLabel: {
    fontSize: SIZES.md,
    color: COLORS.textSecondary,
  },
  detailValue: {
    fontSize: SIZES.md,
    fontWeight: '500',
    color: COLORS.text,
  },
  actionButtons: {
    flexDirection: 'row',
    gap: SIZES.md,
    marginBottom: SIZES.xl,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SIZES.md,
    borderRadius: SIZES.radius,
    gap: SIZES.sm,
  },
  approveButton: {
    backgroundColor: COLORS.success,
  },
  rejectButton: {
    backgroundColor: COLORS.error,
  },
  actionButtonText: {
    fontSize: SIZES.md,
    fontWeight: '700',
    color: COLORS.white,
  },
});
