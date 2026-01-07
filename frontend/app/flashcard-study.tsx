import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Animated,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { COLORS, SIZES, SHADOWS } from '../src/constants/theme';
import { useAppStore } from '../src/store/appStore';
import { flashcardApi } from '../src/services/api';

interface Question {
  id: string;
  subject_id: string;
  subtopic: string;
  question_text: string;
  options: string[];
  correct_answer: number;
  explanation: string;
  difficulty: string;
}

interface FlashcardData {
  id: string;
  user_id: string;
  question_id: string;
  subject_id: string;
  ease_factor: number;
  interval: number;
  repetitions: number;
  next_review: string;
  question: Question;
}

const { width } = Dimensions.get('window');

export default function FlashcardStudyScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const subjectId = params.subjectId as string | undefined;
  const { userId } = useAppStore();

  const [cards, setCards] = useState<FlashcardData[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [loading, setLoading] = useState(true);
  const [completing, setCompleting] = useState(false);
  const [flipAnim] = useState(new Animated.Value(0));
  const [stats, setStats] = useState({ reviewed: 0, correct: 0 });

  useEffect(() => {
    fetchCards();
  }, [userId, subjectId]);

  const fetchCards = async () => {
    if (!userId) return;
    try {
      setLoading(true);
      const res = await flashcardApi.getDue(userId, subjectId || undefined, 20);
      setCards(res.data);
    } catch (error) {
      console.error('Error fetching flashcards:', error);
    } finally {
      setLoading(false);
    }
  };

  const flipCard = () => {
    setShowAnswer(!showAnswer);
    Animated.spring(flipAnim, {
      toValue: showAnswer ? 0 : 1,
      useNativeDriver: true,
      friction: 8,
      tension: 10,
    }).start();
  };

  const handleRating = async (quality: number) => {
    if (!userId || completing) return;
    setCompleting(true);

    const currentCard = cards[currentIndex];
    try {
      await flashcardApi.review(userId, currentCard.question.id, quality);
      setStats((prev) => ({
        reviewed: prev.reviewed + 1,
        correct: prev.correct + (quality >= 3 ? 1 : 0),
      }));

      // Reset and move to next card
      setShowAnswer(false);
      flipAnim.setValue(0);

      if (currentIndex < cards.length - 1) {
        setCurrentIndex(currentIndex + 1);
      } else {
        // Session complete
        setCurrentIndex(cards.length);
      }
    } catch (error) {
      console.error('Error submitting review:', error);
    } finally {
      setCompleting(false);
    }
  };

  const frontInterpolate = flipAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  });

  const backInterpolate = flipAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['180deg', '360deg'],
  });

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Loading flashcards...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (cards.length === 0 || currentIndex >= cards.length) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.closeButton} onPress={() => router.back()}>
            <Feather name="x" size={24} color={COLORS.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Study Complete</Text>
          <View style={{ width: 40 }} />
        </View>

        <View style={styles.completeContainer}>
          <View style={styles.completeIcon}>
            <Feather name="check-circle" size={80} color={COLORS.success} />
          </View>
          <Text style={styles.completeTitle}>
            {cards.length === 0 ? 'No Cards Due' : 'Session Complete!'}
          </Text>
          <Text style={styles.completeSubtitle}>
            {cards.length === 0
              ? 'All caught up! Come back later for more review.'
              : `You reviewed ${stats.reviewed} cards with ${stats.correct} correct!`}
          </Text>

          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statNumber}>{stats.reviewed}</Text>
              <Text style={styles.statLabel}>Reviewed</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={[styles.statNumber, { color: COLORS.success }]}>{stats.correct}</Text>
              <Text style={styles.statLabel}>Correct</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={[styles.statNumber, { color: COLORS.error }]}>
                {stats.reviewed - stats.correct}
              </Text>
              <Text style={styles.statLabel}>To Review</Text>
            </View>
          </View>

          <TouchableOpacity style={styles.doneButton} onPress={() => router.back()}>
            <Text style={styles.doneButtonText}>Done</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const currentCard = cards[currentIndex];
  const question = currentCard.question;

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.closeButton} onPress={() => router.back()}>
          <Feather name="x" size={24} color={COLORS.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Flashcard Study</Text>
        <Text style={styles.progress}>
          {currentIndex + 1}/{cards.length}
        </Text>
      </View>

      {/* Progress Bar */}
      <View style={styles.progressBar}>
        <View
          style={[
            styles.progressFill,
            { width: `${((currentIndex + 1) / cards.length) * 100}%` },
          ]}
        />
      </View>

      {/* Card */}
      <View style={styles.cardContainer}>
        <TouchableOpacity activeOpacity={0.9} onPress={flipCard} style={styles.cardWrapper}>
          {/* Front of Card */}
          <Animated.View
            style={[
              styles.card,
              styles.cardFront,
              { transform: [{ rotateY: frontInterpolate }] },
            ]}
          >
            <View style={styles.cardBadge}>
              <Text style={styles.badgeText}>{question.subtopic}</Text>
            </View>
            <Text style={styles.questionText}>{question.question_text}</Text>
            <View style={styles.tapHint}>
              <Feather name="refresh-cw" size={16} color={COLORS.textSecondary} />
              <Text style={styles.tapHintText}>Tap to reveal answer</Text>
            </View>
          </Animated.View>

          {/* Back of Card */}
          <Animated.View
            style={[
              styles.card,
              styles.cardBack,
              { transform: [{ rotateY: backInterpolate }] },
            ]}
          >
            <Text style={styles.answerLabel}>Correct Answer</Text>
            <Text style={styles.answerText}>
              {question.options[question.correct_answer]}
            </Text>
            <View style={styles.explanationBox}>
              <Text style={styles.explanationLabel}>Explanation</Text>
              <Text style={styles.explanationText}>{question.explanation}</Text>
            </View>
          </Animated.View>
        </TouchableOpacity>
      </View>

      {/* Rating Buttons */}
      {showAnswer && (
        <View style={styles.ratingContainer}>
          <Text style={styles.ratingLabel}>How well did you know this?</Text>
          <View style={styles.ratingButtons}>
            <TouchableOpacity
              style={[styles.ratingButton, { backgroundColor: COLORS.error }]}
              onPress={() => handleRating(1)}
              disabled={completing}
            >
              <Text style={styles.ratingButtonText}>Again</Text>
              <Text style={styles.ratingSubtext}>1 day</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.ratingButton, { backgroundColor: COLORS.warning }]}
              onPress={() => handleRating(2)}
              disabled={completing}
            >
              <Text style={styles.ratingButtonText}>Hard</Text>
              <Text style={styles.ratingSubtext}>3 days</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.ratingButton, { backgroundColor: COLORS.success }]}
              onPress={() => handleRating(4)}
              disabled={completing}
            >
              <Text style={styles.ratingButtonText}>Good</Text>
              <Text style={styles.ratingSubtext}>7 days</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.ratingButton, { backgroundColor: COLORS.secondary }]}
              onPress={() => handleRating(5)}
              disabled={completing}
            >
              <Text style={styles.ratingButtonText}>Easy</Text>
              <Text style={styles.ratingSubtext}>14+ days</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {!showAnswer && (
        <View style={styles.optionsContainer}>
          {question.options.map((option, index) => (
            <TouchableOpacity key={index} style={styles.optionButton} onPress={flipCard}>
              <View style={styles.optionLetter}>
                <Text style={styles.optionLetterText}>
                  {String.fromCharCode(65 + index)}
                </Text>
              </View>
              <Text style={styles.optionText}>{option}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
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
  loadingText: {
    marginTop: SIZES.md,
    color: COLORS.textSecondary,
    fontSize: SIZES.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SIZES.lg,
    paddingVertical: SIZES.md,
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.white,
    justifyContent: 'center',
    alignItems: 'center',
    ...SHADOWS.small,
  },
  headerTitle: {
    fontSize: SIZES.lg,
    fontWeight: '700',
    color: COLORS.text,
  },
  progress: {
    fontSize: SIZES.md,
    fontWeight: '600',
    color: COLORS.primary,
  },
  progressBar: {
    height: 4,
    backgroundColor: COLORS.border,
    marginHorizontal: SIZES.lg,
    borderRadius: 2,
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.primary,
    borderRadius: 2,
  },
  cardContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SIZES.lg,
  },
  cardWrapper: {
    width: width - 48,
    height: 300,
  },
  card: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    backgroundColor: COLORS.white,
    borderRadius: SIZES.radiusXl,
    padding: SIZES.xl,
    backfaceVisibility: 'hidden',
    ...SHADOWS.medium,
  },
  cardFront: {
    justifyContent: 'center',
  },
  cardBack: {
    justifyContent: 'center',
  },
  cardBadge: {
    position: 'absolute',
    top: SIZES.md,
    left: SIZES.md,
    backgroundColor: COLORS.primary + '20',
    paddingHorizontal: SIZES.sm,
    paddingVertical: 4,
    borderRadius: SIZES.radius,
  },
  badgeText: {
    fontSize: SIZES.xs,
    fontWeight: '600',
    color: COLORS.primary,
  },
  questionText: {
    fontSize: SIZES.lg,
    fontWeight: '600',
    color: COLORS.text,
    textAlign: 'center',
    lineHeight: 28,
  },
  tapHint: {
    position: 'absolute',
    bottom: SIZES.md,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
  },
  tapHintText: {
    fontSize: SIZES.sm,
    color: COLORS.textSecondary,
    marginLeft: 6,
  },
  answerLabel: {
    fontSize: SIZES.sm,
    color: COLORS.success,
    fontWeight: '600',
    marginBottom: SIZES.xs,
    textAlign: 'center',
  },
  answerText: {
    fontSize: SIZES.lg,
    fontWeight: '700',
    color: COLORS.success,
    textAlign: 'center',
    marginBottom: SIZES.lg,
  },
  explanationBox: {
    backgroundColor: COLORS.background,
    padding: SIZES.md,
    borderRadius: SIZES.radius,
  },
  explanationLabel: {
    fontSize: SIZES.sm,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginBottom: 4,
  },
  explanationText: {
    fontSize: SIZES.sm,
    color: COLORS.text,
    lineHeight: 20,
  },
  optionsContainer: {
    paddingHorizontal: SIZES.lg,
    paddingBottom: SIZES.xl,
  },
  optionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    padding: SIZES.md,
    borderRadius: SIZES.radius,
    marginBottom: SIZES.sm,
    ...SHADOWS.small,
  },
  optionLetter: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.secondary + '15',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SIZES.md,
  },
  optionLetterText: {
    fontSize: SIZES.md,
    fontWeight: '700',
    color: COLORS.secondary,
  },
  optionText: {
    flex: 1,
    fontSize: SIZES.md,
    color: COLORS.text,
  },
  ratingContainer: {
    paddingHorizontal: SIZES.lg,
    paddingBottom: SIZES.xl,
  },
  ratingLabel: {
    fontSize: SIZES.md,
    fontWeight: '600',
    color: COLORS.text,
    textAlign: 'center',
    marginBottom: SIZES.md,
  },
  ratingButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: SIZES.sm,
  },
  ratingButton: {
    flex: 1,
    paddingVertical: SIZES.md,
    borderRadius: SIZES.radius,
    alignItems: 'center',
  },
  ratingButtonText: {
    fontSize: SIZES.md,
    fontWeight: '700',
    color: COLORS.white,
  },
  ratingSubtext: {
    fontSize: SIZES.xs,
    color: COLORS.white,
    opacity: 0.8,
    marginTop: 2,
  },
  completeContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SIZES.xl,
  },
  completeIcon: {
    marginBottom: SIZES.xl,
  },
  completeTitle: {
    fontSize: SIZES.xxl,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: SIZES.sm,
  },
  completeSubtitle: {
    fontSize: SIZES.md,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: SIZES.xl,
  },
  statsRow: {
    flexDirection: 'row',
    marginBottom: SIZES.xl,
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: SIZES.md,
  },
  statNumber: {
    fontSize: SIZES.xxl,
    fontWeight: '700',
    color: COLORS.primary,
  },
  statLabel: {
    fontSize: SIZES.sm,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  doneButton: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: SIZES.xxl,
    paddingVertical: SIZES.md,
    borderRadius: SIZES.radius,
  },
  doneButtonText: {
    fontSize: SIZES.lg,
    fontWeight: '700',
    color: COLORS.white,
  },
});
