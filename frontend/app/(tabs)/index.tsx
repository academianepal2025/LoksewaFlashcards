import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { COLORS, SIZES, SHADOWS } from '../../src/constants/theme';
import { useAppStore } from '../../src/store/appStore';
import { subjectApi, statsApi } from '../../src/services/api';
import { useSubscription } from '../../src/context/SubscriptionContext';
import { PaywallModal, usePaywall } from '../../src/components/PaywallModal';

interface Subject {
  id: string;
  name: string;
  nepali_name: string;
  marks: number;
  subtopics: string[];
  icon: string;
  color: string;
}

const ICON_MAP: Record<string, keyof typeof Feather.glyphMap> = {
  globe: 'globe',
  'globe-2': 'globe',
  book: 'book',
  'trending-up': 'trending-up',
  shield: 'shield',
  cpu: 'cpu',
  briefcase: 'briefcase',
  calculator: 'hash',
  building: 'home',
};

export default function HomeScreen() {
  const router = useRouter();
  const { userId, subjects, setSubjects, userStats, setUserStats } = useAppStore();
  const { isPremium, daysRemaining, isTrialExpired, isPaymentPending } = useSubscription();
  const { showPaywall, setShowPaywall, checkAccess } = usePaywall();
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    console.log('Starting fetchData...');
    setLoading(true);
    try {
      // Fetch subjects first - this is critical (doesn't depend on userId)
      console.log('Fetching subjects...');
      const subjectsRes = await subjectApi.getAll();
      console.log('Subjects fetched:', subjectsRes.data?.length, subjectsRes.data);
      if (subjectsRes.data && Array.isArray(subjectsRes.data)) {
        setSubjects(subjectsRes.data);
      }
    } catch (error) {
      console.error('Error fetching subjects:', error);
    }
    
    // Try to fetch stats separately (don't block if it fails)
    if (userId) {
      try {
        console.log('Fetching stats for user:', userId);
        const statsRes = await statsApi.get(userId);
        if (statsRes.data) {
          setUserStats(statsRes.data);
        }
      } catch (statsError) {
        console.log('Stats fetch failed, continuing without stats');
      }
    }
    
    setLoading(false);
  };

  useEffect(() => {
    // Always fetch subjects on mount
    fetchData();
  }, []);

  // Fetch stats when userId becomes available
  useEffect(() => {
    if (userId) {
      statsApi.get(userId).then(res => {
        if (res.data) {
          setUserStats(res.data);
        }
      }).catch(() => {});
    }
  }, [userId]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  };

  const getIconName = (icon: string): keyof typeof Feather.glyphMap => {
    return ICON_MAP[icon] || 'book';
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>LokSewa Flashcards</Text>
            <Text style={styles.subtitle}>Master GK for LokSewa</Text>
          </View>
          <View style={styles.streakBadge}>
            <Feather name="zap" size={18} color={COLORS.primary} />
            <Text style={styles.streakText}>{userStats?.current_streak || 0}</Text>
          </View>
        </View>

        {/* Subscription Banner */}
        {!isPremium && (
          <TouchableOpacity 
            style={[
              styles.subscriptionBanner,
              isTrialExpired && styles.subscriptionBannerExpired,
              isPaymentPending && styles.subscriptionBannerPending,
            ]}
            onPress={() => router.push('/payment')}
          >
            <View style={styles.bannerContent}>
              <Feather 
                name={isTrialExpired ? 'alert-circle' : isPaymentPending ? 'clock' : 'gift'} 
                size={20} 
                color={isTrialExpired ? COLORS.error : isPaymentPending ? COLORS.warning : COLORS.primary} 
              />
              <Text style={[
                styles.bannerText,
                isTrialExpired && styles.bannerTextExpired
              ]}>
                {isPaymentPending 
                  ? 'Payment under review' 
                  : isTrialExpired 
                    ? 'Trial expired - Upgrade now!' 
                    : `${daysRemaining} days left in free trial`}
              </Text>
            </View>
            <Feather name="chevron-right" size={20} color={COLORS.textSecondary} />
          </TouchableOpacity>
        )}

        {/* Quick Stats */}
        <View style={styles.statsRow}>
          <View style={[styles.statCard, { backgroundColor: COLORS.primary }]}>
            <Feather name="layers" size={24} color={COLORS.white} />
            <Text style={styles.statNumber}>{userStats?.total_cards_reviewed || 0}</Text>
            <Text style={styles.statLabel}>Cards Reviewed</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: COLORS.secondary }]}>
            <Feather name="award" size={24} color={COLORS.white} />
            <Text style={styles.statNumber}>{userStats?.cards_mastered || 0}</Text>
            <Text style={styles.statLabel}>Mastered</Text>
          </View>
        </View>

        {/* Quick Actions */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          <View style={styles.actionRow}>
            <TouchableOpacity
              style={[styles.actionCard, { backgroundColor: '#E8F5E9' }]}
              onPress={() => router.push('/flashcards')}
            >
              <Feather name="play-circle" size={28} color="#4CAF50" />
              <Text style={styles.actionText}>Study Now</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionCard, { backgroundColor: '#E3F2FD' }]}
              onPress={() => router.push('/tests')}
            >
              <Feather name="edit-3" size={28} color="#2196F3" />
              <Text style={styles.actionText}>Mock Test</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionCard, { backgroundColor: '#FFF3E0' }]}
              onPress={() => router.push('/tests')}
            >
              <Feather name="zap" size={28} color="#FF9800" />
              <Text style={styles.actionText}>Quick Quiz</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Subjects */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Subjects (9 Areas)</Text>
          <View style={styles.subjectsGrid}>
            {subjects.map((subject: Subject) => (
              <TouchableOpacity
                key={subject.id}
                style={styles.subjectCard}
                onPress={() => router.push({ pathname: '/flashcards', params: { subjectId: subject.id } })}
              >
                <View style={[styles.subjectIcon, { backgroundColor: subject.color + '20' }]}>
                  <Feather name={getIconName(subject.icon)} size={24} color={subject.color} />
                </View>
                <Text style={styles.subjectName} numberOfLines={2}>
                  {subject.name}
                </Text>
                <Text style={styles.subjectMarks}>{subject.marks} marks</Text>
                {userStats?.subject_progress?.[subject.id] && (
                  <View style={styles.progressBar}>
                    <View
                      style={[
                        styles.progressFill,
                        {
                          width: `${userStats.subject_progress[subject.id].progress}%`,
                          backgroundColor: subject.color,
                        },
                      ]}
                    />
                  </View>
                )}
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={{ height: 20 }} />
      </ScrollView>

      {/* Paywall Modal */}
      <PaywallModal 
        visible={showPaywall} 
        onClose={() => setShowPaywall(false)} 
        featureName="premium features"
      />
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: SIZES.md,
    color: COLORS.textSecondary,
    fontSize: SIZES.md,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SIZES.lg,
    paddingTop: SIZES.md,
    paddingBottom: SIZES.lg,
  },
  greeting: {
    fontSize: SIZES.xl,
    fontWeight: '700',
    color: COLORS.secondary,
  },
  subtitle: {
    fontSize: SIZES.sm,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    paddingHorizontal: SIZES.md,
    paddingVertical: SIZES.xs,
    borderRadius: SIZES.radiusLg,
    ...SHADOWS.small,
  },
  streakText: {
    fontSize: SIZES.md,
    fontWeight: '700',
    color: COLORS.primary,
    marginLeft: 4,
  },
  statsRow: {
    flexDirection: 'row',
    paddingHorizontal: SIZES.lg,
    gap: SIZES.md,
  },
  statCard: {
    flex: 1,
    padding: SIZES.lg,
    borderRadius: SIZES.radiusLg,
    alignItems: 'center',
  },
  statNumber: {
    fontSize: SIZES.xxl,
    fontWeight: '700',
    color: COLORS.white,
    marginTop: SIZES.xs,
  },
  statLabel: {
    fontSize: SIZES.sm,
    color: COLORS.white,
    opacity: 0.9,
    marginTop: 2,
  },
  section: {
    marginTop: SIZES.xl,
    paddingHorizontal: SIZES.lg,
  },
  sectionTitle: {
    fontSize: SIZES.lg,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: SIZES.md,
  },
  actionRow: {
    flexDirection: 'row',
    gap: SIZES.md,
  },
  actionCard: {
    flex: 1,
    padding: SIZES.lg,
    borderRadius: SIZES.radius,
    alignItems: 'center',
  },
  actionText: {
    fontSize: SIZES.sm,
    fontWeight: '600',
    color: COLORS.text,
    marginTop: SIZES.xs,
  },
  subjectsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SIZES.md,
  },
  subjectCard: {
    width: '47%',
    backgroundColor: COLORS.white,
    padding: SIZES.md,
    borderRadius: SIZES.radius,
    ...SHADOWS.small,
  },
  subjectIcon: {
    width: 48,
    height: 48,
    borderRadius: SIZES.radius,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SIZES.xs,
  },
  subjectName: {
    fontSize: SIZES.sm,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 4,
  },
  subjectMarks: {
    fontSize: SIZES.xs,
    color: COLORS.textSecondary,
  },
  progressBar: {
    height: 4,
    backgroundColor: COLORS.border,
    borderRadius: 2,
    marginTop: SIZES.xs,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
  },
  // Subscription banner styles
  subscriptionBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: SIZES.lg,
    marginBottom: SIZES.md,
    padding: SIZES.md,
    backgroundColor: COLORS.primary + '10',
    borderRadius: SIZES.radius,
    borderWidth: 1,
    borderColor: COLORS.primary + '30',
  },
  subscriptionBannerExpired: {
    backgroundColor: COLORS.error + '10',
    borderColor: COLORS.error + '30',
  },
  subscriptionBannerPending: {
    backgroundColor: COLORS.warning + '10',
    borderColor: COLORS.warning + '30',
  },
  bannerContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  bannerText: {
    fontSize: SIZES.sm,
    color: COLORS.text,
    marginLeft: SIZES.sm,
    fontWeight: '500',
  },
  bannerTextExpired: {
    color: COLORS.error,
    fontWeight: '600',
  },
});
