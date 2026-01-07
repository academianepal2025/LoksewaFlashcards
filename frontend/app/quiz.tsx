import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { COLORS, SIZES, SHADOWS } from '../src/constants/theme';
import { useAppStore } from '../src/store/appStore';
import { quizApi } from '../src/services/api';

interface Question {
  id: string;
  subject_id: string;
  subtopic: string;
  question_text: string;
  options: string[];
  correct_answer: number;
  explanation: string;
}

export default function QuizScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const quizNumber = parseInt(params.quizNumber as string) || 1;
  const { userId } = useAppStore();

  const [quizId, setQuizId] = useState<string | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [showFeedback, setShowFeedback] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [loading, setLoading] = useState(true);
  const [correctCount, setCorrectCount] = useState(0);
  const [feedbackAnim] = useState(new Animated.Value(0));

  useEffect(() => {
    startQuiz();
  }, []);

  const startQuiz = async () => {
    if (!userId) return;
    try {
      const res = await quizApi.start(userId, quizNumber);
      setQuizId(res.data.quiz_id);
      setQuestions(res.data.questions);
    } catch (error) {
      console.error('Error starting quiz:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAnswer = async (answerIndex: number) => {
    if (showFeedback || !quizId) return;
    setSelectedAnswer(answerIndex);

    try {
      const res = await quizApi.answer(quizId, questions[currentIndex].id, answerIndex);
      setIsCorrect(res.data.is_correct);
      if (res.data.is_correct) {
        setCorrectCount((prev) => prev + 1);
      }
      setShowFeedback(true);

      Animated.spring(feedbackAnim, {
        toValue: 1,
        useNativeDriver: true,
        friction: 8,
      }).start();
    } catch (error) {
      console.error('Error submitting answer:', error);
    }
  };

  const handleNext = async () => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex((prev) => prev + 1);
      setSelectedAnswer(null);
      setShowFeedback(false);
      feedbackAnim.setValue(0);
    } else {
      // Quiz complete
      try {
        await quizApi.complete(quizId!);
      } catch (error) {
        console.error('Error completing quiz:', error);
      }
      setCurrentIndex(questions.length);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Preparing quiz...</Text>
        </View>
      </SafeAreaView>
    );
  }

  // Quiz complete
  if (currentIndex >= questions.length) {
    const percentage = Math.round((correctCount / questions.length) * 100);
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <View style={{ width: 40 }} />
          <Text style={styles.headerTitle}>Quiz Complete</Text>
          <TouchableOpacity onPress={() => router.back()}>
            <Feather name="x" size={24} color={COLORS.text} />
          </TouchableOpacity>
        </View>

        <View style={styles.completeContainer}>
          <View style={styles.completeIcon}>
            <Feather
              name={percentage >= 60 ? 'award' : 'target'}
              size={80}
              color={percentage >= 60 ? COLORS.success : COLORS.primary}
            />
          </View>
          <Text style={styles.completeTitle}>
            {percentage >= 80 ? 'Excellent!' : percentage >= 60 ? 'Good Job!' : 'Keep Practicing!'}
          </Text>
          <View style={styles.scoreDisplay}>
            <Text style={styles.scoreBig}>{correctCount}</Text>
            <Text style={styles.scoreSmall}>/{questions.length}</Text>
          </View>
          <Text style={styles.percentageText}>{percentage}% accuracy</Text>

          <View style={styles.statsGrid}>
            <View style={[styles.statItem, { backgroundColor: COLORS.success + '15' }]}>
              <Feather name="check-circle" size={24} color={COLORS.success} />
              <Text style={[styles.statNumber, { color: COLORS.success }]}>{correctCount}</Text>
              <Text style={styles.statLabel}>Correct</Text>
            </View>
            <View style={[styles.statItem, { backgroundColor: COLORS.error + '15' }]}>
              <Feather name="x-circle" size={24} color={COLORS.error} />
              <Text style={[styles.statNumber, { color: COLORS.error }]}>
                {questions.length - correctCount}
              </Text>
              <Text style={styles.statLabel}>Wrong</Text>
            </View>
          </View>

          <TouchableOpacity style={styles.doneButton} onPress={() => router.back()}>
            <Text style={styles.doneButtonText}>Done</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const currentQuestion = questions[currentIndex];

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Feather name="x" size={24} color={COLORS.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Quick Quiz #{quizNumber}</Text>
        <View style={styles.scoreBadge}>
          <Text style={styles.scoreText}>{correctCount}/{questions.length}</Text>
        </View>
      </View>

      {/* Progress */}
      <View style={styles.progressContainer}>
        <View style={styles.progressBar}>
          <View
            style={[styles.progressFill, { width: `${((currentIndex + 1) / questions.length) * 100}%` }]}
          />
        </View>
        <Text style={styles.progressText}>{currentIndex + 1}/{questions.length}</Text>
      </View>

      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Question */}
        <View style={styles.questionCard}>
          <View style={styles.subtopicBadge}>
            <Text style={styles.subtopicText}>{currentQuestion.subtopic}</Text>
          </View>
          <Text style={styles.questionText}>{currentQuestion.question_text}</Text>
        </View>

        {/* Options */}
        <View style={styles.optionsContainer}>
          {currentQuestion.options.map((option, index) => {
            let optionStyle = styles.optionButton;
            let circleStyle = styles.optionCircle;
            let textStyle = styles.optionText;

            if (showFeedback) {
              if (index === currentQuestion.correct_answer) {
                optionStyle = { ...styles.optionButton, ...styles.correctOption };
                circleStyle = { ...styles.optionCircle, ...styles.correctCircle };
                textStyle = { ...styles.optionText, ...styles.correctText };
              } else if (index === selectedAnswer && !isCorrect) {
                optionStyle = { ...styles.optionButton, ...styles.wrongOption };
                circleStyle = { ...styles.optionCircle, ...styles.wrongCircle };
                textStyle = { ...styles.optionText, ...styles.wrongText };
              }
            } else if (selectedAnswer === index) {
              optionStyle = { ...styles.optionButton, ...styles.selectedOption };
              circleStyle = { ...styles.optionCircle, ...styles.selectedCircle };
              textStyle = { ...styles.optionText, ...styles.selectedText };
            }

            return (
              <TouchableOpacity
                key={index}
                style={optionStyle}
                onPress={() => handleAnswer(index)}
                disabled={showFeedback}
              >
                <View style={circleStyle}>
                  {showFeedback && index === currentQuestion.correct_answer ? (
                    <Feather name="check" size={16} color={COLORS.white} />
                  ) : showFeedback && index === selectedAnswer && !isCorrect ? (
                    <Feather name="x" size={16} color={COLORS.white} />
                  ) : (
                    <Text style={styles.optionLetter}>{String.fromCharCode(65 + index)}</Text>
                  )}
                </View>
                <Text style={textStyle}>{option}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Feedback */}
        {showFeedback && (
          <Animated.View
            style={[
              styles.feedbackContainer,
              {
                opacity: feedbackAnim,
                transform: [
                  {
                    translateY: feedbackAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [20, 0],
                    }),
                  },
                ],
              },
            ]}
          >
            <View style={[styles.feedbackBanner, isCorrect ? styles.correctBanner : styles.wrongBanner]}>
              <Feather
                name={isCorrect ? 'check-circle' : 'x-circle'}
                size={24}
                color={COLORS.white}
              />
              <Text style={styles.feedbackText}>
                {isCorrect ? 'Correct!' : 'Incorrect'}
              </Text>
            </View>
            <View style={styles.explanationCard}>
              <Text style={styles.explanationLabel}>Explanation</Text>
              <Text style={styles.explanationText}>{currentQuestion.explanation}</Text>
            </View>
          </Animated.View>
        )}
      </ScrollView>

      {/* Next Button */}
      {showFeedback && (
        <View style={styles.bottomContainer}>
          <TouchableOpacity style={styles.nextButton} onPress={handleNext}>
            <Text style={styles.nextButtonText}>
              {currentIndex < questions.length - 1 ? 'Next Question' : 'See Results'}
            </Text>
            <Feather name="arrow-right" size={20} color={COLORS.white} />
          </TouchableOpacity>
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
  headerTitle: {
    fontSize: SIZES.lg,
    fontWeight: '700',
    color: COLORS.text,
  },
  scoreBadge: {
    backgroundColor: COLORS.success + '20',
    paddingHorizontal: SIZES.md,
    paddingVertical: SIZES.xs,
    borderRadius: SIZES.radius,
  },
  scoreText: {
    fontSize: SIZES.sm,
    fontWeight: '700',
    color: COLORS.success,
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SIZES.lg,
    marginBottom: SIZES.md,
  },
  progressBar: {
    flex: 1,
    height: 6,
    backgroundColor: COLORS.border,
    borderRadius: 3,
    marginRight: SIZES.sm,
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.primary,
    borderRadius: 3,
  },
  progressText: {
    fontSize: SIZES.sm,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  scrollView: {
    flex: 1,
  },
  questionCard: {
    backgroundColor: COLORS.white,
    marginHorizontal: SIZES.lg,
    padding: SIZES.xl,
    borderRadius: SIZES.radiusLg,
    ...SHADOWS.medium,
  },
  subtopicBadge: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.primary + '20',
    paddingHorizontal: SIZES.sm,
    paddingVertical: 4,
    borderRadius: SIZES.radius,
    marginBottom: SIZES.md,
  },
  subtopicText: {
    fontSize: SIZES.xs,
    fontWeight: '600',
    color: COLORS.primary,
  },
  questionText: {
    fontSize: SIZES.lg,
    fontWeight: '600',
    color: COLORS.text,
    lineHeight: 28,
  },
  optionsContainer: {
    paddingHorizontal: SIZES.lg,
    paddingTop: SIZES.lg,
  },
  optionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    padding: SIZES.md,
    borderRadius: SIZES.radius,
    marginBottom: SIZES.sm,
    borderWidth: 2,
    borderColor: COLORS.border,
  },
  selectedOption: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primary + '10',
  },
  correctOption: {
    borderColor: COLORS.success,
    backgroundColor: COLORS.success + '15',
  },
  wrongOption: {
    borderColor: COLORS.error,
    backgroundColor: COLORS.error + '15',
  },
  optionCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.border,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SIZES.md,
  },
  selectedCircle: {
    backgroundColor: COLORS.primary,
  },
  correctCircle: {
    backgroundColor: COLORS.success,
  },
  wrongCircle: {
    backgroundColor: COLORS.error,
  },
  optionLetter: {
    fontSize: SIZES.md,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  optionText: {
    flex: 1,
    fontSize: SIZES.md,
    color: COLORS.text,
  },
  selectedText: {
    color: COLORS.primary,
    fontWeight: '600',
  },
  correctText: {
    color: COLORS.success,
    fontWeight: '600',
  },
  wrongText: {
    color: COLORS.error,
  },
  feedbackContainer: {
    paddingHorizontal: SIZES.lg,
    marginTop: SIZES.md,
  },
  feedbackBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: SIZES.md,
    borderRadius: SIZES.radius,
    marginBottom: SIZES.md,
  },
  correctBanner: {
    backgroundColor: COLORS.success,
  },
  wrongBanner: {
    backgroundColor: COLORS.error,
  },
  feedbackText: {
    fontSize: SIZES.lg,
    fontWeight: '700',
    color: COLORS.white,
    marginLeft: SIZES.sm,
  },
  explanationCard: {
    backgroundColor: COLORS.white,
    padding: SIZES.md,
    borderRadius: SIZES.radius,
    ...SHADOWS.small,
  },
  explanationLabel: {
    fontSize: SIZES.sm,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginBottom: SIZES.xs,
  },
  explanationText: {
    fontSize: SIZES.md,
    color: COLORS.text,
    lineHeight: 22,
  },
  bottomContainer: {
    padding: SIZES.lg,
    backgroundColor: COLORS.white,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  nextButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    paddingVertical: SIZES.md,
    borderRadius: SIZES.radius,
  },
  nextButtonText: {
    fontSize: SIZES.md,
    fontWeight: '700',
    color: COLORS.white,
    marginRight: SIZES.sm,
  },
  // Complete screen styles
  completeContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SIZES.xl,
  },
  completeIcon: {
    marginBottom: SIZES.lg,
  },
  completeTitle: {
    fontSize: SIZES.xxl,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: SIZES.md,
  },
  scoreDisplay: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  scoreBig: {
    fontSize: 72,
    fontWeight: '700',
    color: COLORS.primary,
  },
  scoreSmall: {
    fontSize: SIZES.xxl,
    color: COLORS.textSecondary,
  },
  percentageText: {
    fontSize: SIZES.lg,
    color: COLORS.textSecondary,
    marginTop: SIZES.xs,
  },
  statsGrid: {
    flexDirection: 'row',
    marginTop: SIZES.xl,
    gap: SIZES.md,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
    padding: SIZES.lg,
    borderRadius: SIZES.radius,
  },
  statNumber: {
    fontSize: SIZES.xxl,
    fontWeight: '700',
    marginTop: SIZES.xs,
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
    marginTop: SIZES.xl,
  },
  doneButtonText: {
    fontSize: SIZES.lg,
    fontWeight: '700',
    color: COLORS.white,
  },
});
