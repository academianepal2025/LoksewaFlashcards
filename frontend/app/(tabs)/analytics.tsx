import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { COLORS, SIZES, SHADOWS } from '../../src/constants/theme';
import { useAppStore } from '../../src/store/appStore';
import { statsApi, subjectApi } from '../../src/services/api';

interface Subject {
  id: string;
  name: string;
  color: string;
}

export default function AnalyticsScreen() {
  const { userId, userStats, setUserStats, subjects, setSubjects } = useAppStore();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [detailedStats, setDetailedStats] = useState<any>(null);

  const fetchData = async () => {
    if (!userId) return;
    try {
      const [statsRes, subjectsRes] = await Promise.all([
        statsApi.getDetailed(userId),
        subjectApi.getAll(),
      ]);
      setUserStats(statsRes.data);
      setDetailedStats(statsRes.data);
      setSubjects(subjectsRes.data);
    } catch (error) {
      console.error('Error fetching stats:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [userId]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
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

  const totalProgress = subjects.reduce((acc, subj: Subject) => {
    const progress = userStats?.subject_progress?.[subj.id]?.progress || 0;
    return acc + progress;
  }, 0) / (subjects.length || 1);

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
          <Text style={styles.title}>Analytics</Text>
          <Text style={styles.subtitle}>Track your progress</Text>
        </View>

        {/* Overview Stats */}
        <View style={styles.overviewGrid}>
          <View style={[styles.overviewCard, { backgroundColor: COLORS.primary }]}>
            <Feather name="zap" size={24} color={COLORS.white} />
            <Text style={styles.overviewNumber}>{userStats?.current_streak || 0}</Text>
            <Text style={styles.overviewLabel}>Day Streak</Text>
          </View>
          <View style={[styles.overviewCard, { backgroundColor: COLORS.success }]}>
            <Feather name="award" size={24} color={COLORS.white} />
            <Text style={styles.overviewNumber}>{userStats?.longest_streak || 0}</Text>
            <Text style={styles.overviewLabel}>Best Streak</Text>
          </View>
          <View style={[styles.overviewCard, { backgroundColor: COLORS.secondary }]}>
            <Feather name="layers" size={24} color={COLORS.white} />
            <Text style={styles.overviewNumber}>{userStats?.total_cards_reviewed || 0}</Text>
            <Text style={styles.overviewLabel}>Cards Reviewed</Text>
          </View>
          <View style={[styles.overviewCard, { backgroundColor: COLORS.accent }]}>
            <Feather name="check-circle" size={24} color={COLORS.white} />
            <Text style={styles.overviewNumber}>{userStats?.cards_mastered || 0}</Text>
            <Text style={styles.overviewLabel}>Mastered</Text>
          </View>
        </View>

        {/* Overall Progress */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Overall Progress</Text>
          <View style={styles.progressCard}>
            <View style={styles.progressHeader}>
              <Text style={styles.progressPercent}>{Math.round(totalProgress)}%</Text>
              <Text style={styles.progressLabel}>Complete</Text>
            </View>
            <View style={styles.progressBarLarge}>
              <View style={[styles.progressFillLarge, { width: `${totalProgress}%` }]} />
            </View>
          </View>
        </View>

        {/* Test Performance */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Test Performance</Text>
          <View style={styles.performanceRow}>
            <View style={styles.performanceCard}>
              <Feather name="file-text" size={24} color={COLORS.primary} />
              <Text style={styles.performanceNumber}>
                {detailedStats?.total_mock_tests || 0}
              </Text>
              <Text style={styles.performanceLabel}>Mock Tests</Text>
              <Text style={styles.performanceSubtext}>
                Avg: {detailedStats?.mock_test_avg_score || 0}/100
              </Text>
            </View>
            <View style={styles.performanceCard}>
              <Feather name="zap" size={24} color={COLORS.success} />
              <Text style={styles.performanceNumber}>
                {detailedStats?.total_quizzes || 0}
              </Text>
              <Text style={styles.performanceLabel}>Quizzes</Text>
              <Text style={styles.performanceSubtext}>
                Accuracy: {detailedStats?.quiz_accuracy || 0}%
              </Text>
            </View>
          </View>
        </View>

        {/* Subject Progress */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Subject Progress</Text>
          {subjects.map((subject: Subject) => {
            const progress = userStats?.subject_progress?.[subject.id];
            return (
              <View key={subject.id} style={styles.subjectRow}>
                <View style={styles.subjectInfo}>
                  <Text style={styles.subjectName} numberOfLines={1}>
                    {subject.name}
                  </Text>
                  <Text style={styles.subjectStats}>
                    {progress?.reviewed || 0}/{progress?.total || 0} reviewed | {progress?.mastered || 0} mastered
                  </Text>
                </View>
                <View style={styles.subjectProgress}>
                  <View style={styles.progressBarSmall}>
                    <View
                      style={[
                        styles.progressFillSmall,
                        { width: `${progress?.progress || 0}%`, backgroundColor: subject.color },
                      ]}
                    />
                  </View>
                  <Text style={[styles.progressTextSmall, { color: subject.color }]}>
                    {Math.round(progress?.progress || 0)}%
                  </Text>
                </View>
              </View>
            );
          })}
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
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
  subtitle: {
    fontSize: SIZES.sm,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  overviewGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: SIZES.lg,
    gap: SIZES.sm,
  },
  overviewCard: {
    width: '48%',
    padding: SIZES.lg,
    borderRadius: SIZES.radius,
    alignItems: 'center',
  },
  overviewNumber: {
    fontSize: SIZES.xxl,
    fontWeight: '700',
    color: COLORS.white,
    marginTop: SIZES.xs,
  },
  overviewLabel: {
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
  progressCard: {
    backgroundColor: COLORS.white,
    padding: SIZES.lg,
    borderRadius: SIZES.radius,
    ...SHADOWS.small,
  },
  progressHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginBottom: SIZES.md,
  },
  progressPercent: {
    fontSize: SIZES.xxxl,
    fontWeight: '700',
    color: COLORS.primary,
  },
  progressLabel: {
    fontSize: SIZES.md,
    color: COLORS.textSecondary,
    marginLeft: SIZES.xs,
  },
  progressBarLarge: {
    height: 12,
    backgroundColor: COLORS.border,
    borderRadius: 6,
    overflow: 'hidden',
  },
  progressFillLarge: {
    height: '100%',
    backgroundColor: COLORS.primary,
    borderRadius: 6,
  },
  performanceRow: {
    flexDirection: 'row',
    gap: SIZES.md,
  },
  performanceCard: {
    flex: 1,
    backgroundColor: COLORS.white,
    padding: SIZES.lg,
    borderRadius: SIZES.radius,
    alignItems: 'center',
    ...SHADOWS.small,
  },
  performanceNumber: {
    fontSize: SIZES.xxl,
    fontWeight: '700',
    color: COLORS.text,
    marginTop: SIZES.xs,
  },
  performanceLabel: {
    fontSize: SIZES.sm,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  performanceSubtext: {
    fontSize: SIZES.xs,
    color: COLORS.primary,
    marginTop: SIZES.xs,
  },
  subjectRow: {
    backgroundColor: COLORS.white,
    padding: SIZES.md,
    borderRadius: SIZES.radius,
    marginBottom: SIZES.sm,
    ...SHADOWS.small,
  },
  subjectInfo: {
    marginBottom: SIZES.xs,
  },
  subjectName: {
    fontSize: SIZES.md,
    fontWeight: '600',
    color: COLORS.text,
  },
  subjectStats: {
    fontSize: SIZES.sm,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  subjectProgress: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  progressBarSmall: {
    flex: 1,
    height: 6,
    backgroundColor: COLORS.border,
    borderRadius: 3,
    overflow: 'hidden',
    marginRight: SIZES.sm,
  },
  progressFillSmall: {
    height: '100%',
    borderRadius: 3,
  },
  progressTextSmall: {
    fontSize: SIZES.sm,
    fontWeight: '700',
    width: 40,
    textAlign: 'right',
  },
});
