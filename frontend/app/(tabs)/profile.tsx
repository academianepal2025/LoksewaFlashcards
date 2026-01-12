import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { COLORS, SIZES, SHADOWS } from '../../src/constants/theme';
import { useAppStore } from '../../src/store/appStore';
import { useAuth } from '../../src/context/AuthContext';
import { useSubscription } from '../../src/context/SubscriptionContext';
import { adminApi } from '../../src/services/api';

// Admin email for quick check (same as backend)
const ADMIN_EMAILS = ['shahrammy131@gmail.com'];

export default function ProfileScreen() {
  const router = useRouter();
  const { userId, userStats } = useAppStore();
  const { user, logout } = useAuth();
  const { isPremium, isTrialExpired, isPaymentPending, daysRemaining, hasAccess } = useSubscription();
  const [studyDays, setStudyDays] = useState(0);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    calculateStudyDays();
    // Check if user is admin
    if (user?.email && ADMIN_EMAILS.includes(user.email)) {
      setIsAdmin(true);
    }
  }, [userStats, user]);

  const calculateStudyDays = () => {
    if (userStats?.last_study_date) {
      const lastStudy = new Date(userStats.last_study_date);
      const now = new Date();
      const diff = Math.floor((now.getTime() - lastStudy.getTime()) / (1000 * 60 * 60 * 24));
      setStudyDays(diff);
    }
  };

  const handleResetProgress = () => {
    Alert.alert(
      'Reset Progress',
      'Are you sure you want to reset all your progress? This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: async () => {
            await AsyncStorage.clear();
            Alert.alert('Progress Reset', 'Please restart the app to continue.');
          },
        },
      ]
    );
  };

  const handleLogout = () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            await logout();
            // Force navigation to login for mobile
            router.replace('/login');
          },
        },
      ]
    );
  };

  const MenuItem = ({ icon, title, subtitle, onPress, destructive = false }: {
    icon: keyof typeof Feather.glyphMap;
    title: string;
    subtitle?: string;
    onPress?: () => void;
    destructive?: boolean;
  }) => (
    <TouchableOpacity
      style={styles.menuItem}
      onPress={onPress}
      disabled={!onPress}
    >
      <View style={[styles.menuIcon, destructive && { backgroundColor: COLORS.error + '20' }]}>
        <Feather name={icon} size={20} color={destructive ? COLORS.error : COLORS.secondary} />
      </View>
      <View style={styles.menuText}>
        <Text style={[styles.menuTitle, destructive && { color: COLORS.error }]}>{title}</Text>
        {subtitle && <Text style={styles.menuSubtitle}>{subtitle}</Text>}
      </View>
      {onPress && <Feather name="chevron-right" size={20} color={COLORS.textSecondary} />}
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Profile</Text>
        </View>

        {/* User Card */}
        <View style={styles.userCard}>
          {user?.picture ? (
            <Image source={{ uri: user.picture }} style={styles.avatarImage} />
          ) : (
            <View style={styles.avatarContainer}>
              <Feather name="user" size={40} color={COLORS.white} />
            </View>
          )}
          <View style={styles.userInfo}>
            <Text style={styles.userName}>{user?.name || 'LokSewa Aspirant'}</Text>
            <Text style={styles.userSubtext}>{user?.email || `ID: ${userId?.slice(0, 12)}...`}</Text>
          </View>
        </View>

        {/* Subscription Status Card */}
        <TouchableOpacity 
          style={[
            styles.subscriptionCard,
            isPremium && styles.subscriptionCardPremium,
            isPaymentPending && styles.subscriptionCardPending,
            isTrialExpired && styles.subscriptionCardExpired,
          ]}
          onPress={() => !isPremium && router.push('/payment')}
          disabled={isPremium}
        >
          <View style={styles.subscriptionIcon}>
            <Feather 
              name={isPremium ? 'award' : isPaymentPending ? 'clock' : isTrialExpired ? 'alert-circle' : 'gift'} 
              size={24} 
              color={isPremium ? COLORS.success : isPaymentPending ? COLORS.warning : isTrialExpired ? COLORS.error : COLORS.primary} 
            />
          </View>
          <View style={styles.subscriptionInfo}>
            <Text style={styles.subscriptionTitle}>
              {isPremium ? 'Premium Member' : 
               isPaymentPending ? 'Payment Pending' : 
               isTrialExpired ? 'Trial Expired' : 
               'Free Trial'}
            </Text>
            <Text style={styles.subscriptionSubtext}>
              {isPremium ? 'Lifetime access activated' : 
               isPaymentPending ? 'Your payment is under review' : 
               isTrialExpired ? 'Upgrade to continue learning' : 
               `${daysRemaining} days remaining`}
            </Text>
          </View>
          {!isPremium && (
            <View style={[
              styles.subscriptionBadge,
              isTrialExpired && styles.subscriptionBadgeExpired
            ]}>
              <Text style={[
                styles.subscriptionBadgeText,
                isTrialExpired && styles.subscriptionBadgeTextExpired
              ]}>
                {isPaymentPending ? 'View Status' : 'Upgrade'}
              </Text>
            </View>
          )}
        </TouchableOpacity>

        {/* Quick Stats */}
        <View style={styles.quickStats}>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{userStats?.current_streak || 0}</Text>
            <Text style={styles.statLabel}>Day Streak</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{userStats?.total_cards_reviewed || 0}</Text>
            <Text style={styles.statLabel}>Cards Reviewed</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{userStats?.mock_tests_completed || 0}</Text>
            <Text style={styles.statLabel}>Tests Taken</Text>
          </View>
        </View>

        {/* Menu Sections */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Study Progress</Text>
          <View style={styles.menuCard}>
            <MenuItem
              icon="layers"
              title="Flashcards Studied"
              subtitle={`${userStats?.total_cards_reviewed || 0} cards reviewed`}
            />
            <MenuItem
              icon="award"
              title="Cards Mastered"
              subtitle={`${userStats?.cards_mastered || 0} cards mastered`}
            />
            <MenuItem
              icon="file-text"
              title="Mock Tests Completed"
              subtitle={`${userStats?.mock_tests_completed || 0} of 25 tests`}
            />
            <MenuItem
              icon="zap"
              title="Quizzes Completed"
              subtitle={`${userStats?.quizzes_completed || 0} of 25 quizzes`}
            />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Exam Info</Text>
          <View style={styles.menuCard}>
            <MenuItem
              icon="info"
              title="Exam Format"
              subtitle="50 MCQs x 2 marks = 100 marks"
            />
            <MenuItem
              icon="clock"
              title="Time Duration"
              subtitle="45 minutes"
            />
            <MenuItem
              icon="book-open"
              title="Subjects"
              subtitle="9 subject areas"
            />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Account</Text>
          <View style={styles.menuCard}>
            <MenuItem
              icon="cloud"
              title="Cloud Sync"
              subtitle="Your data syncs across devices"
            />
            <MenuItem
              icon="log-out"
              title="Logout"
              subtitle="Sign out of your account"
              onPress={handleLogout}
              destructive
            />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Data</Text>
          <View style={styles.menuCard}>
            <MenuItem
              icon="trash-2"
              title="Reset Progress"
              subtitle="Clear all study data"
              onPress={handleResetProgress}
              destructive
            />
          </View>
        </View>

        {/* Admin Section - Only shown to admin users */}
        {isAdmin && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Admin</Text>
            <View style={styles.menuCard}>
              <MenuItem
                icon="users"
                title="User Management"
                subtitle="View and manage all users"
                onPress={() => router.push('/admin-users')}
              />
              <MenuItem
                icon="shield"
                title="Payment Receipts"
                subtitle="Review and approve payments"
                onPress={() => router.push('/admin')}
              />
              <MenuItem
                icon="database"
                title="Content Manager"
                subtitle="Add/edit questions and flashcards"
                onPress={() => router.push('/admin-cms')}
              />
            </View>
          </View>
        )}

        {/* App Info */}
        <View style={styles.appInfo}>
          <Text style={styles.appName}>LokSewa Flashcards</Text>
          <Text style={styles.appVersion}>Version 1.0.0</Text>
          <Text style={styles.appTagline}>Master GK for LokSewa anywhere at anytime</Text>
        </View>

        <View style={{ height: 20 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollView: {
    flex: 1,
  },
  header: {
    paddingHorizontal: SIZES.lg,
    paddingTop: SIZES.md,
    paddingBottom: SIZES.lg,
  },
  title: {
    fontSize: SIZES.xl,
    fontWeight: '700',
    color: COLORS.secondary,
  },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    marginHorizontal: SIZES.lg,
    padding: SIZES.lg,
    borderRadius: SIZES.radiusLg,
    ...SHADOWS.medium,
  },
  avatarContainer: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: COLORS.primaryDark,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarImage: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: COLORS.primaryDark,
  },
  userInfo: {
    marginLeft: SIZES.md,
    flex: 1,
  },
  userName: {
    fontSize: SIZES.lg,
    fontWeight: '700',
    color: COLORS.white,
  },
  userSubtext: {
    fontSize: SIZES.sm,
    color: COLORS.white,
    opacity: 0.8,
    marginTop: 4,
  },
  quickStats: {
    flexDirection: 'row',
    backgroundColor: COLORS.white,
    marginHorizontal: SIZES.lg,
    marginTop: SIZES.md,
    padding: SIZES.lg,
    borderRadius: SIZES.radius,
    ...SHADOWS.small,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statValue: {
    fontSize: SIZES.xl,
    fontWeight: '700',
    color: COLORS.primary,
  },
  statLabel: {
    fontSize: SIZES.xs,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  statDivider: {
    width: 1,
    backgroundColor: COLORS.border,
    marginVertical: SIZES.xs,
  },
  section: {
    marginTop: SIZES.xl,
    paddingHorizontal: SIZES.lg,
  },
  sectionTitle: {
    fontSize: SIZES.md,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: SIZES.sm,
  },
  menuCard: {
    backgroundColor: COLORS.white,
    borderRadius: SIZES.radius,
    ...SHADOWS.small,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SIZES.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  menuIcon: {
    width: 40,
    height: 40,
    borderRadius: SIZES.radius,
    backgroundColor: COLORS.secondary + '10',
    justifyContent: 'center',
    alignItems: 'center',
  },
  menuText: {
    flex: 1,
    marginLeft: SIZES.md,
  },
  menuTitle: {
    fontSize: SIZES.md,
    fontWeight: '600',
    color: COLORS.text,
  },
  menuSubtitle: {
    fontSize: SIZES.sm,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  appInfo: {
    alignItems: 'center',
    marginTop: SIZES.xxl,
    paddingHorizontal: SIZES.lg,
  },
  appName: {
    fontSize: SIZES.lg,
    fontWeight: '700',
    color: COLORS.secondary,
  },
  appVersion: {
    fontSize: SIZES.sm,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  appTagline: {
    fontSize: SIZES.sm,
    color: COLORS.textLight,
    marginTop: 4,
    textAlign: 'center',
  },
  // Subscription card styles
  subscriptionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    marginHorizontal: SIZES.lg,
    marginTop: SIZES.md,
    padding: SIZES.md,
    borderRadius: SIZES.radius,
    borderWidth: 2,
    borderColor: COLORS.primary + '30',
    ...SHADOWS.small,
  },
  subscriptionCardPremium: {
    borderColor: COLORS.success + '40',
    backgroundColor: COLORS.success + '08',
  },
  subscriptionCardPending: {
    borderColor: COLORS.warning + '40',
    backgroundColor: COLORS.warning + '08',
  },
  subscriptionCardExpired: {
    borderColor: COLORS.error + '40',
    backgroundColor: COLORS.error + '08',
  },
  subscriptionIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  subscriptionInfo: {
    flex: 1,
    marginLeft: SIZES.md,
  },
  subscriptionTitle: {
    fontSize: SIZES.md,
    fontWeight: '700',
    color: COLORS.text,
  },
  subscriptionSubtext: {
    fontSize: SIZES.sm,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  subscriptionBadge: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: SIZES.md,
    paddingVertical: SIZES.xs,
    borderRadius: SIZES.radius,
  },
  subscriptionBadgeExpired: {
    backgroundColor: COLORS.error,
  },
  subscriptionBadgeText: {
    fontSize: SIZES.sm,
    fontWeight: '600',
    color: COLORS.white,
  },
  subscriptionBadgeTextExpired: {
    color: COLORS.white,
  },
});
