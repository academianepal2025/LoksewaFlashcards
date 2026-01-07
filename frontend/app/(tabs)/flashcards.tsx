import React, { useEffect, useState } from 'react';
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
import { useRouter, useLocalSearchParams } from 'expo-router';
import { COLORS, SIZES, SHADOWS } from '../../src/constants/theme';
import { useAppStore } from '../../src/store/appStore';
import { subjectApi, flashcardApi } from '../../src/services/api';

interface Subject {
  id: string;
  name: string;
  nepali_name: string;
  marks: number;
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

export default function FlashcardsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { userId, subjects, setSubjects, userStats } = useAppStore();
  const [loading, setLoading] = useState(true);
  const [dueCount, setDueCount] = useState<Record<string, number>>({});

  useEffect(() => {
    fetchData();
  }, [userId]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const subjectsRes = await subjectApi.getAll();
      setSubjects(subjectsRes.data);

      // Get due count for each subject
      if (userId) {
        const counts: Record<string, number> = {};
        for (const subject of subjectsRes.data) {
          try {
            const dueRes = await flashcardApi.getDue(userId, subject.id, 100);
            counts[subject.id] = dueRes.data.length;
          } catch {
            counts[subject.id] = 0;
          }
        }
        setDueCount(counts);
      }
    } catch (error) {
      console.error('Error fetching subjects:', error);
    } finally {
      setLoading(false);
    }
  };

  const startStudy = (subjectId?: string) => {
    router.push({ pathname: '/flashcard-study', params: { subjectId: subjectId || '' } });
  };

  const getIconName = (icon: string): keyof typeof Feather.glyphMap => {
    return ICON_MAP[icon] || 'book';
  };

  const totalDue = Object.values(dueCount).reduce((a, b) => a + b, 0);

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Flashcard Study</Text>
          <Text style={styles.subtitle}>SRS-based spaced repetition</Text>
        </View>

        {/* Study All Card */}
        <TouchableOpacity style={styles.studyAllCard} onPress={() => startStudy()}>
          <View style={styles.studyAllLeft}>
            <Feather name="play-circle" size={40} color={COLORS.white} />
            <View style={styles.studyAllText}>
              <Text style={styles.studyAllTitle}>Study All Subjects</Text>
              <Text style={styles.studyAllSubtitle}>{totalDue} cards due for review</Text>
            </View>
          </View>
          <Feather name="chevron-right" size={24} color={COLORS.white} />
        </TouchableOpacity>

        {/* SRS Info */}
        <View style={styles.infoCard}>
          <Feather name="info" size={20} color={COLORS.secondary} />
          <Text style={styles.infoText}>
            Cards are scheduled using SM-2 algorithm. Rate each card to optimize your learning!
          </Text>
        </View>

        {/* Subject List */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Study by Subject</Text>
          {subjects.map((subject: Subject) => (
            <TouchableOpacity
              key={subject.id}
              style={styles.subjectRow}
              onPress={() => startStudy(subject.id)}
            >
              <View style={styles.subjectLeft}>
                <View style={[styles.subjectIcon, { backgroundColor: subject.color + '20' }]}>
                  <Feather name={getIconName(subject.icon)} size={22} color={subject.color} />
                </View>
                <View style={styles.subjectInfo}>
                  <Text style={styles.subjectName}>{subject.name}</Text>
                  <Text style={styles.subjectStats}>
                    {dueCount[subject.id] || 0} cards due | {subject.marks} marks
                  </Text>
                </View>
              </View>
              <View style={styles.subjectRight}>
                {userStats?.subject_progress?.[subject.id] && (
                  <View style={styles.progressCircle}>
                    <Text style={styles.progressText}>
                      {Math.round(userStats.subject_progress[subject.id].progress)}%
                    </Text>
                  </View>
                )}
                <Feather name="chevron-right" size={20} color={COLORS.textSecondary} />
              </View>
            </TouchableOpacity>
          ))}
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
  studyAllCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.primary,
    marginHorizontal: SIZES.lg,
    padding: SIZES.lg,
    borderRadius: SIZES.radiusLg,
    ...SHADOWS.medium,
  },
  studyAllLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  studyAllText: {
    marginLeft: SIZES.md,
  },
  studyAllTitle: {
    fontSize: SIZES.lg,
    fontWeight: '700',
    color: COLORS.white,
  },
  studyAllSubtitle: {
    fontSize: SIZES.sm,
    color: COLORS.white,
    opacity: 0.9,
    marginTop: 2,
  },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.secondaryLight + '15',
    marginHorizontal: SIZES.lg,
    marginTop: SIZES.md,
    padding: SIZES.md,
    borderRadius: SIZES.radius,
  },
  infoText: {
    flex: 1,
    fontSize: SIZES.sm,
    color: COLORS.secondary,
    marginLeft: SIZES.sm,
    lineHeight: 20,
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
  subjectRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.white,
    padding: SIZES.md,
    borderRadius: SIZES.radius,
    marginBottom: SIZES.sm,
    ...SHADOWS.small,
  },
  subjectLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  subjectIcon: {
    width: 44,
    height: 44,
    borderRadius: SIZES.radius,
    justifyContent: 'center',
    alignItems: 'center',
  },
  subjectInfo: {
    marginLeft: SIZES.md,
    flex: 1,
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
  subjectRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  progressCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.success + '20',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SIZES.sm,
  },
  progressText: {
    fontSize: SIZES.xs,
    fontWeight: '700',
    color: COLORS.success,
  },
});
