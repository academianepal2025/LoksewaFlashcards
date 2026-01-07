import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { COLORS, SIZES, SHADOWS } from '../../src/constants/theme';
import { useAppStore } from '../../src/store/appStore';
import { mockTestApi } from '../../src/services/api';

export default function TestsScreen() {
  const router = useRouter();
  const { userId, userStats } = useAppStore();
  const [mockTestHistory, setMockTestHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchHistory();
  }, [userId]);

  const fetchHistory = async () => {
    if (!userId) return;
    try {
      const res = await mockTestApi.getHistory(userId);
      setMockTestHistory(res.data);
    } catch (error) {
      console.error('Error fetching history:', error);
    } finally {
      setLoading(false);
    }
  };

  const getNextMockTest = () => {
    const completed = mockTestHistory.map((t) => t.test_number);
    for (let i = 1; i <= 25; i++) {
      if (!completed.includes(i)) return i;
    }
    return 1;
  };

  const getNextQuiz = () => {
    return (userStats?.quizzes_completed || 0) + 1;
  };

  const startMockTest = () => {
    const testNumber = getNextMockTest();
    router.push({ pathname: '/mock-test', params: { testNumber: testNumber.toString() } });
  };

  const startQuiz = () => {
    const quizNumber = getNextQuiz();
    router.push({ pathname: '/quiz', params: { quizNumber: quizNumber.toString() } });
  };

  const avgScore = mockTestHistory.length > 0
    ? Math.round(mockTestHistory.reduce((a, t) => a + t.score, 0) / mockTestHistory.length)
    : 0;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Tests & Quizzes</Text>
          <Text style={styles.subtitle}>Practice makes perfect</Text>
        </View>

        {/* Mock Test Card */}
        <TouchableOpacity style={styles.testCard} onPress={startMockTest}>
          <View style={styles.testIconContainer}>
            <Feather name="file-text" size={32} color={COLORS.white} />
          </View>
          <View style={styles.testInfo}>
            <Text style={styles.testTitle}>Mock Test</Text>
            <Text style={styles.testDescription}>
              50 questions | 2 marks each | 45 minutes
            </Text>
            <View style={styles.testMeta}>
              <View style={styles.metaItem}>
                <Feather name="check-circle" size={14} color={COLORS.success} />
                <Text style={styles.metaText}>
                  {mockTestHistory.length}/25 completed
                </Text>
              </View>
              <View style={styles.metaItem}>
                <Feather name="bar-chart" size={14} color={COLORS.primary} />
                <Text style={styles.metaText}>Avg: {avgScore}/100</Text>
              </View>
            </View>
          </View>
          <Feather name="chevron-right" size={24} color={COLORS.textSecondary} />
        </TouchableOpacity>

        {/* Quick Quiz Card */}
        <TouchableOpacity style={styles.testCard} onPress={startQuiz}>
          <View style={[styles.testIconContainer, { backgroundColor: COLORS.success }]}>
            <Feather name="zap" size={32} color={COLORS.white} />
          </View>
          <View style={styles.testInfo}>
            <Text style={styles.testTitle}>Quick Quiz</Text>
            <Text style={styles.testDescription}>
              20 random questions | Instant feedback
            </Text>
            <View style={styles.testMeta}>
              <View style={styles.metaItem}>
                <Feather name="check-circle" size={14} color={COLORS.success} />
                <Text style={styles.metaText}>
                  {userStats?.quizzes_completed || 0}/25 completed
                </Text>
              </View>
            </View>
          </View>
          <Feather name="chevron-right" size={24} color={COLORS.textSecondary} />
        </TouchableOpacity>

        {/* Test Format Info */}
        <View style={styles.infoSection}>
          <Text style={styles.sectionTitle}>Test Format</Text>
          <View style={styles.infoCard}>
            <View style={styles.infoRow}>
              <View style={styles.infoBullet}>
                <Feather name="circle" size={8} color={COLORS.primary} />
              </View>
              <Text style={styles.infoText}>
                Mock Test: 50 MCQs proportional to subject marks (45 min timer)
              </Text>
            </View>
            <View style={styles.infoRow}>
              <View style={styles.infoBullet}>
                <Feather name="circle" size={8} color={COLORS.success} />
              </View>
              <Text style={styles.infoText}>
                Quick Quiz: 20 random MCQs with instant answer feedback
              </Text>
            </View>
            <View style={styles.infoRow}>
              <View style={styles.infoBullet}>
                <Feather name="circle" size={8} color={COLORS.secondary} />
              </View>
              <Text style={styles.infoText}>
                Each question carries 2 marks, total 100 marks
              </Text>
            </View>
          </View>
        </View>

        {/* Recent History */}
        {mockTestHistory.length > 0 && (
          <View style={styles.historySection}>
            <Text style={styles.sectionTitle}>Recent Mock Tests</Text>
            {mockTestHistory.slice(0, 5).map((test, index) => (
              <View key={index} style={styles.historyItem}>
                <View style={styles.historyLeft}>
                  <Text style={styles.historyTitle}>Mock Test #{test.test_number}</Text>
                  <Text style={styles.historyDate}>
                    {new Date(test.completed_at).toLocaleDateString()}
                  </Text>
                </View>
                <View style={styles.historyScore}>
                  <Text style={[
                    styles.scoreText,
                    { color: test.score >= 60 ? COLORS.success : COLORS.error }
                  ]}>
                    {test.score}/100
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}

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
  subtitle: {
    fontSize: SIZES.sm,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  testCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    marginHorizontal: SIZES.lg,
    marginBottom: SIZES.md,
    padding: SIZES.lg,
    borderRadius: SIZES.radiusLg,
    ...SHADOWS.medium,
  },
  testIconContainer: {
    width: 60,
    height: 60,
    borderRadius: SIZES.radius,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  testInfo: {
    flex: 1,
    marginLeft: SIZES.md,
  },
  testTitle: {
    fontSize: SIZES.lg,
    fontWeight: '700',
    color: COLORS.text,
  },
  testDescription: {
    fontSize: SIZES.sm,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  testMeta: {
    flexDirection: 'row',
    marginTop: SIZES.xs,
    gap: SIZES.md,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metaText: {
    fontSize: SIZES.sm,
    color: COLORS.textSecondary,
    marginLeft: 4,
  },
  infoSection: {
    paddingHorizontal: SIZES.lg,
    marginTop: SIZES.lg,
  },
  sectionTitle: {
    fontSize: SIZES.lg,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: SIZES.md,
  },
  infoCard: {
    backgroundColor: COLORS.white,
    padding: SIZES.lg,
    borderRadius: SIZES.radius,
    ...SHADOWS.small,
  },
  infoRow: {
    flexDirection: 'row',
    marginBottom: SIZES.sm,
  },
  infoBullet: {
    width: 20,
    paddingTop: 6,
  },
  infoText: {
    flex: 1,
    fontSize: SIZES.sm,
    color: COLORS.textSecondary,
    lineHeight: 20,
  },
  historySection: {
    paddingHorizontal: SIZES.lg,
    marginTop: SIZES.xl,
  },
  historyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.white,
    padding: SIZES.md,
    borderRadius: SIZES.radius,
    marginBottom: SIZES.sm,
    ...SHADOWS.small,
  },
  historyLeft: {
    flex: 1,
  },
  historyTitle: {
    fontSize: SIZES.md,
    fontWeight: '600',
    color: COLORS.text,
  },
  historyDate: {
    fontSize: SIZES.sm,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  historyScore: {
    paddingHorizontal: SIZES.md,
    paddingVertical: SIZES.xs,
    borderRadius: SIZES.radius,
    backgroundColor: COLORS.background,
  },
  scoreText: {
    fontSize: SIZES.md,
    fontWeight: '700',
  },
});
