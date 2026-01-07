import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface Subject {
  id: string;
  name: string;
  nepali_name: string;
  marks: number;
  subtopics: string[];
  icon: string;
  color: string;
  total_questions?: number;
}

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

interface FlashcardProgress {
  id: string;
  user_id: string;
  question_id: string;
  subject_id: string;
  ease_factor: number;
  interval: number;
  repetitions: number;
  next_review: string;
  last_reviewed?: string;
  times_reviewed: number;
  correct_count: number;
  question?: Question;
}

interface UserStats {
  user_id: string;
  total_cards_reviewed: number;
  cards_mastered: number;
  current_streak: number;
  longest_streak: number;
  last_study_date?: string;
  mock_tests_completed: number;
  quizzes_completed: number;
  total_study_time: number;
  subject_progress: Record<string, {
    total: number;
    reviewed: number;
    mastered: number;
    progress: number;
  }>;
}

interface AppState {
  userId: string;
  subjects: Subject[];
  dueFlashcards: FlashcardProgress[];
  currentQuiz: { id: string; questions: Question[] } | null;
  currentMockTest: { id: string; questions: Question[] } | null;
  userStats: UserStats | null;
  isLoading: boolean;
  
  setUserId: (id: string) => void;
  setSubjects: (subjects: Subject[]) => void;
  setDueFlashcards: (cards: FlashcardProgress[]) => void;
  setCurrentQuiz: (quiz: { id: string; questions: Question[] } | null) => void;
  setCurrentMockTest: (test: { id: string; questions: Question[] } | null) => void;
  setUserStats: (stats: UserStats) => void;
  setLoading: (loading: boolean) => void;
  initializeUser: () => Promise<void>;
}

export const useAppStore = create<AppState>((set, get) => ({
  userId: '',
  subjects: [],
  dueFlashcards: [],
  currentQuiz: null,
  currentMockTest: null,
  userStats: null,
  isLoading: false,

  setUserId: (id) => set({ userId: id }),
  setSubjects: (subjects) => set({ subjects }),
  setDueFlashcards: (cards) => set({ dueFlashcards: cards }),
  setCurrentQuiz: (quiz) => set({ currentQuiz: quiz }),
  setCurrentMockTest: (test) => set({ currentMockTest: test }),
  setUserStats: (stats) => set({ userStats: stats }),
  setLoading: (loading) => set({ isLoading: loading }),

  initializeUser: async () => {
    try {
      let userId = await AsyncStorage.getItem('userId');
      if (!userId) {
        userId = 'user_' + Math.random().toString(36).substr(2, 9);
        await AsyncStorage.setItem('userId', userId);
      }
      set({ userId });
    } catch (error) {
      const userId = 'user_' + Math.random().toString(36).substr(2, 9);
      set({ userId });
    }
  },
}));
