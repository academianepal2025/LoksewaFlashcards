import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { COLORS, SIZES, SHADOWS } from '../src/constants/theme';
import { useAppStore } from '../src/store/appStore';
import { mockTestApi } from '../src/services/api';

interface Question {
  id: string;
  subject_id: string;
  subtopic: string;
  question_text: string;
  options: string[];
  correct_answer: number;
  explanation: string;
}

interface Result {
  question_id: string;
  selected: number;
  correct: number;
  is_correct: boolean;
  explanation: string;
}

export default function MockTestScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const testNumber = parseInt(params.testNumber as string) || 1;
  const { userId } = useAppStore();

  const [testId, setTestId] = useState<string | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [results, setResults] = useState<{ score: number; results: Result[] } | null>(null);
  const [timeLeft, setTimeLeft] = useState(45 * 60); // 45 minutes in seconds
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    startTest();
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!showResults && testId && timeLeft > 0) {
      timerRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            handleSubmit();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => {
        if (timerRef.current) clearInterval(timerRef.current);
      };
    }
  }, [testId, showResults]);

  const startTest = async () => {
    if (!userId) return;
    try {
      const res = await mockTestApi.start(userId, testNumber);
      setTestId(res.data.test_id);
      setQuestions(res.data.questions);
    } catch (error) {
      console.error('Error starting test:', error);
      Alert.alert('Error', 'Failed to start test. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleAnswer = (questionId: string, answerIndex: number) => {
    setAnswers((prev) => ({ ...prev, [questionId]: answerIndex }));
  };

  const handleSubmit = async () => {
    if (!testId || submitting) return;
    
    if (timerRef.current) clearInterval(timerRef.current);
    
    const unanswered = questions.length - Object.keys(answers).length;
    if (unanswered > 0 && timeLeft > 0) {
      Alert.alert(
        'Confirm Submit',
        `You have ${unanswered} unanswered questions. Are you sure you want to submit?`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Submit', onPress: submitTest },
        ]
      );
    } else {
      submitTest();
    }
  };

  const submitTest = async () => {
    setSubmitting(true);
    try {
      const timeTaken = 45 * 60 - timeLeft;
      const res = await mockTestApi.submit(testId!, answers, timeTaken);
      setResults(res.data);
      setShowResults(true);
    } catch (error) {
      console.error('Error submitting test:', error);
      Alert.alert('Error', 'Failed to submit test. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const goToQuestion = (index: number) => {
    setCurrentIndex(index);
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Preparing your test...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (showResults && results) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Test Results</Text>
        </View>

        <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
          {/* Score Card */}
          <View style={styles.scoreCard}>
            <View style={styles.scoreCircle}>
              <Text style={styles.scoreNumber}>{results.score}</Text>
              <Text style={styles.scoreTotal}>/100</Text>
            </View>
            <Text style={styles.scoreLabel}>
              {results.score >= 60 ? 'Passed!' : 'Keep Practicing'}
            </Text>
            <View style={styles.scoreStats}>
              <View style={styles.scoreStat}>
                <Text style={[styles.scoreStatNum, { color: COLORS.success }]}>
                  {results.results.filter((r) => r.is_correct).length}
                </Text>
                <Text style={styles.scoreStatLabel}>Correct</Text>
              </View>
              <View style={styles.scoreStat}>
                <Text style={[styles.scoreStatNum, { color: COLORS.error }]}>
                  {results.results.filter((r) => !r.is_correct).length}
                </Text>
                <Text style={styles.scoreStatLabel}>Wrong</Text>
              </View>
              <View style={styles.scoreStat}>
                <Text style={styles.scoreStatNum}>
                  {questions.length - results.results.length}
                </Text>
                <Text style={styles.scoreStatLabel}>Skipped</Text>
              </View>
            </View>
          </View>

          {/* Review Questions */}
          <View style={styles.reviewSection}>
            <Text style={styles.sectionTitle}>Review Answers</Text>
            {questions.map((q, idx) => {
              const result = results.results.find((r) => r.question_id === q.id);
              const userAnswer = answers[q.id];
              return (
                <View key={q.id} style={styles.reviewCard}>
                  <View style={styles.reviewHeader}>
                    <Text style={styles.reviewNumber}>Q{idx + 1}</Text>
                    {result ? (
                      <Feather
                        name={result.is_correct ? 'check-circle' : 'x-circle'}
                        size={20}
                        color={result.is_correct ? COLORS.success : COLORS.error}
                      />
                    ) : (
                      <Text style={styles.skippedText}>Skipped</Text>
                    )}
                  </View>
                  <Text style={styles.reviewQuestion}>{q.question_text}</Text>
                  {q.options.map((opt, optIdx) => (
                    <View
                      key={optIdx}
                      style={[
                        styles.reviewOption,
                        optIdx === q.correct_answer && styles.correctOption,
                        userAnswer === optIdx && userAnswer !== q.correct_answer && styles.wrongOption,
                      ]}
                    >
                      <Text
                        style={[
                          styles.reviewOptionText,
                          optIdx === q.correct_answer && styles.correctOptionText,
                          userAnswer === optIdx && userAnswer !== q.correct_answer && styles.wrongOptionText,
                        ]}
                      >
                        {String.fromCharCode(65 + optIdx)}. {opt}
                      </Text>
                    </View>
                  ))}
                  <View style={styles.explanationBox}>
                    <Text style={styles.explanationText}>{q.explanation}</Text>
                  </View>
                </View>
              );
            })}
          </View>

          <TouchableOpacity style={styles.doneButton} onPress={() => router.back()}>
            <Text style={styles.doneButtonText}>Done</Text>
          </TouchableOpacity>

          <View style={{ height: 40 }} />
        </ScrollView>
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
        <Text style={styles.headerTitle}>Mock Test #{testNumber}</Text>
        <View style={[styles.timerBadge, timeLeft < 300 && styles.timerWarning]}>
          <Feather name="clock" size={14} color={timeLeft < 300 ? COLORS.error : COLORS.secondary} />
          <Text style={[styles.timerText, timeLeft < 300 && styles.timerTextWarning]}>
            {formatTime(timeLeft)}
          </Text>
        </View>
      </View>

      {/* Progress */}
      <View style={styles.progressRow}>
        <View style={styles.progressBar}>
          <View
            style={[styles.progressFill, { width: `${(Object.keys(answers).length / questions.length) * 100}%` }]}
          />
        </View>
        <Text style={styles.progressText}>
          {Object.keys(answers).length}/{questions.length}
        </Text>
      </View>

      {/* Question */}
      <ScrollView style={styles.questionContainer} showsVerticalScrollIndicator={false}>
        <View style={styles.questionHeader}>
          <Text style={styles.questionNumber}>Question {currentIndex + 1}</Text>
          <Text style={styles.marks}>2 marks</Text>
        </View>
        <Text style={styles.questionText}>{currentQuestion?.question_text}</Text>

        {/* Options */}
        <View style={styles.optionsContainer}>
          {currentQuestion?.options.map((option, index) => (
            <TouchableOpacity
              key={index}
              style={[
                styles.optionButton,
                answers[currentQuestion.id] === index && styles.selectedOption,
              ]}
              onPress={() => handleAnswer(currentQuestion.id, index)}
            >
              <View
                style={[
                  styles.optionCircle,
                  answers[currentQuestion.id] === index && styles.selectedCircle,
                ]}
              >
                <Text
                  style={[
                    styles.optionLetter,
                    answers[currentQuestion.id] === index && styles.selectedLetter,
                  ]}
                >
                  {String.fromCharCode(65 + index)}
                </Text>
              </View>
              <Text
                style={[
                  styles.optionText,
                  answers[currentQuestion.id] === index && styles.selectedText,
                ]}
              >
                {option}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>

      {/* Question Navigator */}
      <View style={styles.navigatorContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.navigatorRow}>
            {questions.map((q, idx) => (
              <TouchableOpacity
                key={idx}
                style={[
                  styles.navButton,
                  idx === currentIndex && styles.navButtonActive,
                  answers[q.id] !== undefined && styles.navButtonAnswered,
                ]}
                onPress={() => goToQuestion(idx)}
              >
                <Text
                  style={[
                    styles.navButtonText,
                    idx === currentIndex && styles.navButtonTextActive,
                    answers[q.id] !== undefined && styles.navButtonTextAnswered,
                  ]}
                >
                  {idx + 1}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>
      </View>

      {/* Navigation Buttons */}
      <View style={styles.buttonRow}>
        <TouchableOpacity
          style={[styles.navArrow, currentIndex === 0 && styles.navArrowDisabled]}
          onPress={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
          disabled={currentIndex === 0}
        >
          <Feather name="chevron-left" size={24} color={currentIndex === 0 ? COLORS.textLight : COLORS.text} />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.submitButton}
          onPress={handleSubmit}
          disabled={submitting}
        >
          {submitting ? (
            <ActivityIndicator color={COLORS.white} />
          ) : (
            <Text style={styles.submitButtonText}>Submit Test</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.navArrow, currentIndex === questions.length - 1 && styles.navArrowDisabled]}
          onPress={() => setCurrentIndex((prev) => Math.min(questions.length - 1, prev + 1))}
          disabled={currentIndex === questions.length - 1}
        >
          <Feather name="chevron-right" size={24} color={currentIndex === questions.length - 1 ? COLORS.textLight : COLORS.text} />
        </TouchableOpacity>
      </View>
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
  scrollView: {
    flex: 1,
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
  timerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    paddingHorizontal: SIZES.md,
    paddingVertical: SIZES.xs,
    borderRadius: SIZES.radius,
    ...SHADOWS.small,
  },
  timerWarning: {
    backgroundColor: COLORS.error + '15',
  },
  timerText: {
    marginLeft: 6,
    fontSize: SIZES.md,
    fontWeight: '700',
    color: COLORS.secondary,
  },
  timerTextWarning: {
    color: COLORS.error,
  },
  progressRow: {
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
    backgroundColor: COLORS.success,
    borderRadius: 3,
  },
  progressText: {
    fontSize: SIZES.sm,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  questionContainer: {
    flex: 1,
    paddingHorizontal: SIZES.lg,
  },
  questionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SIZES.md,
  },
  questionNumber: {
    fontSize: SIZES.md,
    fontWeight: '600',
    color: COLORS.primary,
  },
  marks: {
    fontSize: SIZES.sm,
    color: COLORS.textSecondary,
  },
  questionText: {
    fontSize: SIZES.lg,
    fontWeight: '600',
    color: COLORS.text,
    lineHeight: 28,
    marginBottom: SIZES.lg,
  },
  optionsContainer: {
    marginBottom: SIZES.lg,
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
  optionLetter: {
    fontSize: SIZES.md,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  selectedLetter: {
    color: COLORS.white,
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
  navigatorContainer: {
    backgroundColor: COLORS.white,
    paddingVertical: SIZES.sm,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  navigatorRow: {
    flexDirection: 'row',
    paddingHorizontal: SIZES.lg,
    gap: SIZES.xs,
  },
  navButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  navButtonActive: {
    backgroundColor: COLORS.primary,
  },
  navButtonAnswered: {
    backgroundColor: COLORS.success + '30',
  },
  navButtonText: {
    fontSize: SIZES.sm,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  navButtonTextActive: {
    color: COLORS.white,
  },
  navButtonTextAnswered: {
    color: COLORS.success,
  },
  buttonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SIZES.lg,
    paddingVertical: SIZES.md,
    backgroundColor: COLORS.white,
  },
  navArrow: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  navArrowDisabled: {
    opacity: 0.5,
  },
  submitButton: {
    flex: 1,
    backgroundColor: COLORS.primary,
    paddingVertical: SIZES.md,
    borderRadius: SIZES.radius,
    marginHorizontal: SIZES.md,
    alignItems: 'center',
  },
  submitButtonText: {
    fontSize: SIZES.md,
    fontWeight: '700',
    color: COLORS.white,
  },
  // Results styles
  scoreCard: {
    backgroundColor: COLORS.white,
    marginHorizontal: SIZES.lg,
    marginTop: SIZES.lg,
    padding: SIZES.xl,
    borderRadius: SIZES.radiusLg,
    alignItems: 'center',
    ...SHADOWS.medium,
  },
  scoreCircle: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  scoreNumber: {
    fontSize: 64,
    fontWeight: '700',
    color: COLORS.primary,
  },
  scoreTotal: {
    fontSize: SIZES.xl,
    color: COLORS.textSecondary,
  },
  scoreLabel: {
    fontSize: SIZES.lg,
    fontWeight: '600',
    color: COLORS.text,
    marginTop: SIZES.xs,
  },
  scoreStats: {
    flexDirection: 'row',
    marginTop: SIZES.xl,
    width: '100%',
  },
  scoreStat: {
    flex: 1,
    alignItems: 'center',
  },
  scoreStatNum: {
    fontSize: SIZES.xxl,
    fontWeight: '700',
    color: COLORS.text,
  },
  scoreStatLabel: {
    fontSize: SIZES.sm,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  reviewSection: {
    paddingHorizontal: SIZES.lg,
    marginTop: SIZES.xl,
  },
  sectionTitle: {
    fontSize: SIZES.lg,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: SIZES.md,
  },
  reviewCard: {
    backgroundColor: COLORS.white,
    padding: SIZES.md,
    borderRadius: SIZES.radius,
    marginBottom: SIZES.md,
    ...SHADOWS.small,
  },
  reviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SIZES.sm,
  },
  reviewNumber: {
    fontSize: SIZES.md,
    fontWeight: '700',
    color: COLORS.primary,
  },
  skippedText: {
    fontSize: SIZES.sm,
    color: COLORS.textSecondary,
  },
  reviewQuestion: {
    fontSize: SIZES.md,
    color: COLORS.text,
    marginBottom: SIZES.md,
    lineHeight: 22,
  },
  reviewOption: {
    padding: SIZES.sm,
    borderRadius: SIZES.radius,
    marginBottom: 4,
  },
  correctOption: {
    backgroundColor: COLORS.success + '20',
  },
  wrongOption: {
    backgroundColor: COLORS.error + '20',
  },
  reviewOptionText: {
    fontSize: SIZES.sm,
    color: COLORS.text,
  },
  correctOptionText: {
    color: COLORS.success,
    fontWeight: '600',
  },
  wrongOptionText: {
    color: COLORS.error,
  },
  explanationBox: {
    backgroundColor: COLORS.background,
    padding: SIZES.sm,
    borderRadius: SIZES.radius,
    marginTop: SIZES.sm,
  },
  explanationText: {
    fontSize: SIZES.sm,
    color: COLORS.textSecondary,
    lineHeight: 18,
  },
  doneButton: {
    backgroundColor: COLORS.primary,
    marginHorizontal: SIZES.lg,
    marginTop: SIZES.xl,
    paddingVertical: SIZES.md,
    borderRadius: SIZES.radius,
    alignItems: 'center',
  },
  doneButtonText: {
    fontSize: SIZES.lg,
    fontWeight: '700',
    color: COLORS.white,
  },
});
