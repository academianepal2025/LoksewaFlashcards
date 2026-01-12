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

interface User {
  user_id: string;
  email: string;
  name: string;
  picture?: string;
  subscription_status: string;
  created_at: string;
  flashcards_studied?: number;
  mock_tests_completed?: number;
  quizzes_completed?: number;
}

interface DashboardStats {
  users: {
    total: number;
    premium: number;
    trial: number;
    expired: number;
  };
  content: {
    total_questions: number;
    total_flashcard_reviews: number;
    total_mock_tests_taken: number;
    total_quizzes_taken: number;
  };
  pending_payments: number;
}

export default function AdminUsersScreen() {
  const router = useRouter();
  const { user } = useAuth();
  
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [users, setUsers] = useState<User[]>([]);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    checkAdminAccess();
  }, []);

  useEffect(() => {
    if (isAdmin) {
      fetchData();
    }
  }, [isAdmin]);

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

  const fetchData = async () => {
    try {
      const [usersRes, statsRes] = await Promise.all([
        adminApi.getAllUsers(),
        adminApi.getDashboardStats()
      ]);
      setUsers(usersRes.data);
      setStats(statsRes.data);
    } catch (error) {
      console.error('Error fetching data:', error);
      Alert.alert('Error', 'Failed to fetch data');
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  };

  const handleSetPremium = async (targetUser: User) => {
    Alert.alert(
      'Set Premium',
      `Grant premium access to ${targetUser.email}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          onPress: async () => {
            setActionLoading(true);
            try {
              await adminApi.setUserPremium(targetUser.user_id);
              Alert.alert('Success', `${targetUser.email} is now premium`);
              setSelectedUser(null);
              await fetchData();
            } catch (error) {
              Alert.alert('Error', 'Failed to set premium');
            } finally {
              setActionLoading(false);
            }
          },
        },
      ]
    );
  };

  const handleRevokePremium = async (targetUser: User) => {
    Alert.alert(
      'Revoke Premium',
      `Remove premium access from ${targetUser.email}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Revoke',
          style: 'destructive',
          onPress: async () => {
            setActionLoading(true);
            try {
              await adminApi.revokeUserPremium(targetUser.user_id);
              Alert.alert('Success', `Premium revoked for ${targetUser.email}`);
              setSelectedUser(null);
              await fetchData();
            } catch (error) {
              Alert.alert('Error', 'Failed to revoke premium');
            } finally {
              setActionLoading(false);
            }
          },
        },
      ]
    );
  };

  const handleDeleteUser = async (targetUser: User) => {
    Alert.alert(
      'Delete User',
      `Permanently delete ${targetUser.email} and all their data? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setActionLoading(true);
            try {
              await adminApi.deleteUser(targetUser.user_id);
              Alert.alert('Success', `User ${targetUser.email} deleted`);
              setSelectedUser(null);
              await fetchData();
            } catch (error) {
              Alert.alert('Error', 'Failed to delete user');
            } finally {
              setActionLoading(false);
            }
          },
        },
      ]
    );
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'premium': return COLORS.success;
      case 'free_trial': return COLORS.primary;
      case 'payment_pending': return COLORS.warning;
      case 'trial_expired': return COLORS.error;
      default: return COLORS.textSecondary;
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'premium': return 'Premium';
      case 'free_trial': return 'Trial';
      case 'payment_pending': return 'Pending';
      case 'trial_expired': return 'Expired';
      default: return status;
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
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
          <Text style={styles.headerTitle}>User Management</Text>
          <View style={{ width: 24 }} />
        </View>
        <View style={styles.accessDeniedContainer}>
          <Feather name="shield-off" size={64} color={COLORS.error} />
          <Text style={styles.accessDeniedTitle}>Access Denied</Text>
          <Text style={styles.accessDeniedText}>
            You don't have permission to access user management.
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
        <Text style={styles.headerTitle}>User Management</Text>
        <TouchableOpacity onPress={onRefresh}>
          <Feather name="refresh-cw" size={24} color={COLORS.primary} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />
        }
      >
        {/* Stats Overview */}
        {stats && (
          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{stats.users.total}</Text>
              <Text style={styles.statLabel}>Total Users</Text>
            </View>
            <View style={[styles.statCard, { backgroundColor: COLORS.success + '15' }]}>
              <Text style={[styles.statValue, { color: COLORS.success }]}>{stats.users.premium}</Text>
              <Text style={styles.statLabel}>Premium</Text>
            </View>
            <View style={[styles.statCard, { backgroundColor: COLORS.primary + '15' }]}>
              <Text style={[styles.statValue, { color: COLORS.primary }]}>{stats.users.trial}</Text>
              <Text style={styles.statLabel}>Trial</Text>
            </View>
            <View style={[styles.statCard, { backgroundColor: COLORS.warning + '15' }]}>
              <Text style={[styles.statValue, { color: COLORS.warning }]}>{stats.pending_payments}</Text>
              <Text style={styles.statLabel}>Pending</Text>
            </View>
          </View>
        )}

        {/* Content Stats */}
        {stats && (
          <View style={styles.contentStatsCard}>
            <Text style={styles.sectionTitle}>Platform Activity</Text>
            <View style={styles.contentStatsRow}>
              <View style={styles.contentStatItem}>
                <Feather name="layers" size={20} color={COLORS.primary} />
                <Text style={styles.contentStatValue}>{stats.content.total_questions}</Text>
                <Text style={styles.contentStatLabel}>Questions</Text>
              </View>
              <View style={styles.contentStatItem}>
                <Feather name="rotate-cw" size={20} color={COLORS.secondary} />
                <Text style={styles.contentStatValue}>{stats.content.total_flashcard_reviews}</Text>
                <Text style={styles.contentStatLabel}>Reviews</Text>
              </View>
              <View style={styles.contentStatItem}>
                <Feather name="file-text" size={20} color={COLORS.success} />
                <Text style={styles.contentStatValue}>{stats.content.total_mock_tests_taken}</Text>
                <Text style={styles.contentStatLabel}>Tests</Text>
              </View>
              <View style={styles.contentStatItem}>
                <Feather name="zap" size={20} color={COLORS.warning} />
                <Text style={styles.contentStatValue}>{stats.content.total_quizzes_taken}</Text>
                <Text style={styles.contentStatLabel}>Quizzes</Text>
              </View>
            </View>
          </View>
        )}

        {/* Users List */}
        <Text style={styles.sectionTitle}>All Users ({users.length})</Text>
        {users.map((u) => (
          <TouchableOpacity
            key={u.user_id}
            style={styles.userCard}
            onPress={() => setSelectedUser(u)}
          >
            <View style={styles.userHeader}>
              {u.picture ? (
                <Image source={{ uri: u.picture }} style={styles.userAvatar} />
              ) : (
                <View style={styles.userAvatarPlaceholder}>
                  <Feather name="user" size={20} color={COLORS.white} />
                </View>
              )}
              <View style={styles.userInfo}>
                <Text style={styles.userName}>{u.name}</Text>
                <Text style={styles.userEmail}>{u.email}</Text>
              </View>
              <View style={[styles.statusBadge, { backgroundColor: getStatusColor(u.subscription_status) + '20' }]}>
                <Text style={[styles.statusText, { color: getStatusColor(u.subscription_status) }]}>
                  {getStatusLabel(u.subscription_status)}
                </Text>
              </View>
            </View>
            <View style={styles.userStats}>
              <View style={styles.userStatItem}>
                <Feather name="layers" size={14} color={COLORS.textSecondary} />
                <Text style={styles.userStatText}>{u.flashcards_studied || 0}</Text>
              </View>
              <View style={styles.userStatItem}>
                <Feather name="file-text" size={14} color={COLORS.textSecondary} />
                <Text style={styles.userStatText}>{u.mock_tests_completed || 0}</Text>
              </View>
              <View style={styles.userStatItem}>
                <Feather name="zap" size={14} color={COLORS.textSecondary} />
                <Text style={styles.userStatText}>{u.quizzes_completed || 0}</Text>
              </View>
              <Text style={styles.joinedText}>Joined {formatDate(u.created_at)}</Text>
            </View>
          </TouchableOpacity>
        ))}

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* User Detail Modal */}
      <Modal
        visible={selectedUser !== null}
        animationType="slide"
        transparent
        onRequestClose={() => setSelectedUser(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>User Details</Text>
              <TouchableOpacity onPress={() => setSelectedUser(null)}>
                <Feather name="x" size={24} color={COLORS.text} />
              </TouchableOpacity>
            </View>

            {selectedUser && (
              <ScrollView style={styles.modalScroll}>
                <View style={styles.modalUserSection}>
                  {selectedUser.picture ? (
                    <Image source={{ uri: selectedUser.picture }} style={styles.modalAvatar} />
                  ) : (
                    <View style={[styles.userAvatarPlaceholder, { width: 60, height: 60, borderRadius: 30 }]}>
                      <Feather name="user" size={30} color={COLORS.white} />
                    </View>
                  )}
                  <Text style={styles.modalUserName}>{selectedUser.name}</Text>
                  <Text style={styles.modalUserEmail}>{selectedUser.email}</Text>
                  <View style={[styles.statusBadge, { backgroundColor: getStatusColor(selectedUser.subscription_status) + '20', marginTop: SIZES.sm }]}>
                    <Text style={[styles.statusText, { color: getStatusColor(selectedUser.subscription_status) }]}>
                      {getStatusLabel(selectedUser.subscription_status)}
                    </Text>
                  </View>
                </View>

                <View style={styles.modalStatsSection}>
                  <View style={styles.modalStatRow}>
                    <Text style={styles.modalStatLabel}>User ID</Text>
                    <Text style={styles.modalStatValue}>{selectedUser.user_id}</Text>
                  </View>
                  <View style={styles.modalStatRow}>
                    <Text style={styles.modalStatLabel}>Joined</Text>
                    <Text style={styles.modalStatValue}>{formatDate(selectedUser.created_at)}</Text>
                  </View>
                  <View style={styles.modalStatRow}>
                    <Text style={styles.modalStatLabel}>Flashcards Studied</Text>
                    <Text style={styles.modalStatValue}>{selectedUser.flashcards_studied || 0}</Text>
                  </View>
                  <View style={styles.modalStatRow}>
                    <Text style={styles.modalStatLabel}>Mock Tests</Text>
                    <Text style={styles.modalStatValue}>{selectedUser.mock_tests_completed || 0}</Text>
                  </View>
                  <View style={styles.modalStatRow}>
                    <Text style={styles.modalStatLabel}>Quizzes</Text>
                    <Text style={styles.modalStatValue}>{selectedUser.quizzes_completed || 0}</Text>
                  </View>
                </View>

                <View style={styles.actionButtons}>
                  {selectedUser.subscription_status !== 'premium' ? (
                    <TouchableOpacity
                      style={[styles.actionButton, styles.premiumButton]}
                      onPress={() => handleSetPremium(selectedUser)}
                      disabled={actionLoading}
                    >
                      {actionLoading ? (
                        <ActivityIndicator color={COLORS.white} size="small" />
                      ) : (
                        <>
                          <Feather name="award" size={18} color={COLORS.white} />
                          <Text style={styles.actionButtonText}>Grant Premium</Text>
                        </>
                      )}
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity
                      style={[styles.actionButton, styles.revokeButton]}
                      onPress={() => handleRevokePremium(selectedUser)}
                      disabled={actionLoading}
                    >
                      {actionLoading ? (
                        <ActivityIndicator color={COLORS.white} size="small" />
                      ) : (
                        <>
                          <Feather name="x-circle" size={18} color={COLORS.white} />
                          <Text style={styles.actionButtonText}>Revoke Premium</Text>
                        </>
                      )}
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity
                    style={[styles.actionButton, styles.deleteButton]}
                    onPress={() => handleDeleteUser(selectedUser)}
                    disabled={actionLoading}
                  >
                    <Feather name="trash-2" size={18} color={COLORS.white} />
                    <Text style={styles.actionButtonText}>Delete User</Text>
                  </TouchableOpacity>
                </View>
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
  scrollView: {
    flex: 1,
    paddingHorizontal: SIZES.lg,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SIZES.sm,
    marginBottom: SIZES.lg,
  },
  statCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: COLORS.white,
    borderRadius: SIZES.radius,
    padding: SIZES.md,
    alignItems: 'center',
    ...SHADOWS.small,
  },
  statValue: {
    fontSize: SIZES.xxl,
    fontWeight: '700',
    color: COLORS.text,
  },
  statLabel: {
    fontSize: SIZES.sm,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  contentStatsCard: {
    backgroundColor: COLORS.white,
    borderRadius: SIZES.radius,
    padding: SIZES.md,
    marginBottom: SIZES.lg,
    ...SHADOWS.small,
  },
  contentStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: SIZES.sm,
  },
  contentStatItem: {
    alignItems: 'center',
  },
  contentStatValue: {
    fontSize: SIZES.lg,
    fontWeight: '700',
    color: COLORS.text,
    marginTop: SIZES.xs,
  },
  contentStatLabel: {
    fontSize: SIZES.xs,
    color: COLORS.textSecondary,
  },
  sectionTitle: {
    fontSize: SIZES.md,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: SIZES.md,
  },
  userCard: {
    backgroundColor: COLORS.white,
    borderRadius: SIZES.radius,
    padding: SIZES.md,
    marginBottom: SIZES.sm,
    ...SHADOWS.small,
  },
  userHeader: {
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
  userInfo: {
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
  userStats: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: SIZES.sm,
    paddingTop: SIZES.sm,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  userStatItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: SIZES.md,
  },
  userStatText: {
    fontSize: SIZES.sm,
    color: COLORS.textSecondary,
    marginLeft: 4,
  },
  joinedText: {
    fontSize: SIZES.xs,
    color: COLORS.textLight,
    marginLeft: 'auto',
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: SIZES.radiusLg,
    borderTopRightRadius: SIZES.radiusLg,
    maxHeight: '80%',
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
  modalUserSection: {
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
  modalStatsSection: {
    backgroundColor: COLORS.background,
    borderRadius: SIZES.radius,
    padding: SIZES.md,
    marginBottom: SIZES.lg,
  },
  modalStatRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: SIZES.xs,
  },
  modalStatLabel: {
    fontSize: SIZES.sm,
    color: COLORS.textSecondary,
  },
  modalStatValue: {
    fontSize: SIZES.sm,
    fontWeight: '600',
    color: COLORS.text,
  },
  actionButtons: {
    gap: SIZES.sm,
    marginBottom: SIZES.xl,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SIZES.md,
    borderRadius: SIZES.radius,
    gap: SIZES.sm,
  },
  premiumButton: {
    backgroundColor: COLORS.success,
  },
  revokeButton: {
    backgroundColor: COLORS.warning,
  },
  deleteButton: {
    backgroundColor: COLORS.error,
  },
  actionButtonText: {
    fontSize: SIZES.md,
    fontWeight: '600',
    color: COLORS.white,
  },
});
