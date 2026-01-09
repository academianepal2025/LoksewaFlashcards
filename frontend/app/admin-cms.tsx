import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  RefreshControl,
  Modal,
  TextInput,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import { COLORS, SIZES, SHADOWS } from '../src/constants/theme';
import { useAuth } from '../src/context/AuthContext';
import { adminApi } from '../src/services/api';

interface Subject {
  id: string;
  name: string;
  nepali_name: string;
  question_count: number;
}

interface Question {
  id: string;
  subject_id: string;
  subtopic: string;
  question: string;
  options: string[];
  correct_answer: number;
  explanation: string;
  difficulty: string;
}

interface MockTestSet {
  id: string;
  name: string;
  subject_id?: string;
  question_count: number;
  created_at: string;
}

type TabType = 'questions' | 'mocktests';

export default function AdminCMSScreen() {
  const router = useRouter();
  const { user } = useAuth();
  
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<TabType>('questions');
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [selectedSubject, setSelectedSubject] = useState<string | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [questionsLoading, setQuestionsLoading] = useState(false);
  
  // Mock test sets
  const [mockTestSets, setMockTestSets] = useState<MockTestSet[]>([]);
  
  // Add question modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [newQuestion, setNewQuestion] = useState({
    subject_id: '',
    subtopic: '',
    question: '',
    options: ['', '', '', ''],
    correct_answer: 0,
    explanation: '',
    difficulty: 'medium',
  });
  const [addingQuestion, setAddingQuestion] = useState(false);
  
  // Import modal
  const [showImportModal, setShowImportModal] = useState(false);
  const [importText, setImportText] = useState('');
  const [importingQuestions, setImportingQuestions] = useState(false);
  
  // Mock test import modal
  const [showMockTestModal, setShowMockTestModal] = useState(false);
  const [mockTestName, setMockTestName] = useState('');
  const [mockTestSubject, setMockTestSubject] = useState('general-knowledge');
  const [mockTestContent, setMockTestContent] = useState('');
  const [importingMockTest, setImportingMockTest] = useState(false);

  useEffect(() => {
    checkAdminAccess();
  }, []);

  useEffect(() => {
    if (isAdmin) {
      fetchSubjects();
      fetchMockTestSets();
    }
  }, [isAdmin]);

  useEffect(() => {
    if (selectedSubject) {
      fetchQuestions(selectedSubject);
    }
  }, [selectedSubject]);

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

  const fetchSubjects = async () => {
    try {
      const response = await adminApi.getSubjects();
      setSubjects(response.data);
    } catch (error) {
      console.error('Error fetching subjects:', error);
      Alert.alert('Error', 'Failed to fetch subjects');
    }
  };

  const fetchQuestions = async (subjectId: string) => {
    setQuestionsLoading(true);
    try {
      const response = await adminApi.getQuestions(subjectId);
      setQuestions(response.data);
    } catch (error) {
      console.error('Error fetching questions:', error);
      Alert.alert('Error', 'Failed to fetch questions');
    } finally {
      setQuestionsLoading(false);
    }
  };

  const fetchMockTestSets = async () => {
    try {
      const response = await adminApi.getMockTestSets();
      setMockTestSets(response.data);
    } catch (error) {
      console.error('Error fetching mock test sets:', error);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchSubjects();
    await fetchMockTestSets();
    if (selectedSubject) {
      await fetchQuestions(selectedSubject);
    }
    setRefreshing(false);
  };

  const handleAddQuestion = async () => {
    if (!newQuestion.question.trim()) {
      Alert.alert('Error', 'Please enter a question');
      return;
    }
    if (!newQuestion.subject_id) {
      Alert.alert('Error', 'Please select a subject');
      return;
    }
    if (newQuestion.options.some(o => !o.trim())) {
      Alert.alert('Error', 'Please fill all options');
      return;
    }

    setAddingQuestion(true);
    try {
      await adminApi.addQuestion({
        subject_id: newQuestion.subject_id,
        subtopic: newQuestion.subtopic || 'General',
        question: newQuestion.question,
        options: newQuestion.options,
        correct_answer: newQuestion.correct_answer,
        explanation: newQuestion.explanation,
        difficulty: newQuestion.difficulty,
      });
      
      Alert.alert('Success', 'Question added successfully');
      setShowAddModal(false);
      setNewQuestion({
        subject_id: selectedSubject || '',
        subtopic: '',
        question: '',
        options: ['', '', '', ''],
        correct_answer: 0,
        explanation: '',
        difficulty: 'medium',
      });
      
      // Refresh
      await fetchSubjects();
      if (selectedSubject) {
        await fetchQuestions(selectedSubject);
      }
    } catch (error: any) {
      const message = error.response?.data?.detail || 'Failed to add question';
      Alert.alert('Error', message);
    } finally {
      setAddingQuestion(false);
    }
  };

  const handleImportQuestions = async () => {
    if (!importText.trim()) {
      Alert.alert('Error', 'Please paste JSON data');
      return;
    }

    setImportingQuestions(true);
    try {
      const questionsData = JSON.parse(importText);
      const questionsArray = Array.isArray(questionsData) ? questionsData : questionsData.questions;
      
      if (!questionsArray || !Array.isArray(questionsArray)) {
        throw new Error('Invalid JSON format. Expected array or object with "questions" array.');
      }

      const response = await adminApi.importQuestionsJson(questionsArray);
      
      Alert.alert(
        'Import Complete',
        `Added: ${response.data.added}/${response.data.total_submitted} questions${response.data.errors?.length ? `\n\nErrors: ${response.data.errors.slice(0, 3).join('\n')}${response.data.errors.length > 3 ? '\n...' : ''}` : ''}`
      );
      
      setShowImportModal(false);
      setImportText('');
      
      // Refresh
      await fetchSubjects();
      if (selectedSubject) {
        await fetchQuestions(selectedSubject);
      }
    } catch (error: any) {
      if (error instanceof SyntaxError) {
        Alert.alert('Error', 'Invalid JSON format. Please check your data.');
      } else {
        const message = error.response?.data?.detail || error.message || 'Failed to import questions';
        Alert.alert('Error', message);
      }
    } finally {
      setImportingQuestions(false);
    }
  };

  const handleDeleteQuestion = (questionId: string, questionText: string) => {
    Alert.alert(
      'Delete Question',
      `Are you sure you want to delete this question?\n\n"${questionText.substring(0, 100)}..."`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await adminApi.deleteQuestion(questionId);
              Alert.alert('Success', 'Question deleted');
              if (selectedSubject) {
                await fetchQuestions(selectedSubject);
              }
              await fetchSubjects();
            } catch (error) {
              Alert.alert('Error', 'Failed to delete question');
            }
          },
        },
      ]
    );
  };

  const handleImportMockTest = async () => {
    if (!mockTestName.trim()) {
      Alert.alert('Error', 'Please enter a test name');
      return;
    }
    if (!mockTestContent.trim()) {
      Alert.alert('Error', 'Please paste the test content');
      return;
    }

    setImportingMockTest(true);
    try {
      const response = await adminApi.importMockTestFromText(
        mockTestContent,
        mockTestName,
        mockTestSubject
      );

      Alert.alert(
        'Import Complete',
        `Test "${mockTestName}" created with ${response.data.questions_added} questions${response.data.errors?.length ? `\n\nErrors: ${response.data.errors.slice(0, 3).join('\n')}` : ''}`
      );

      setShowMockTestModal(false);
      setMockTestName('');
      setMockTestContent('');
      
      // Refresh
      await fetchSubjects();
      await fetchMockTestSets();
    } catch (error: any) {
      const message = error.response?.data?.detail || error.message || 'Failed to import mock test';
      Alert.alert('Error', message);
    } finally {
      setImportingMockTest(false);
    }
  };

  const handleDeleteMockTestSet = (testSet: MockTestSet) => {
    Alert.alert(
      'Delete Mock Test',
      `Are you sure you want to delete "${testSet.name}" and all its ${testSet.question_count} questions?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await adminApi.deleteMockTestSet(testSet.id);
              Alert.alert('Success', 'Mock test deleted');
              await fetchMockTestSets();
              await fetchSubjects();
            } catch (error) {
              Alert.alert('Error', 'Failed to delete mock test');
            }
          },
        },
      ]
    );
  };

  const openAddModal = () => {
    setNewQuestion({
      subject_id: selectedSubject || '',
      subtopic: '',
      question: '',
      options: ['', '', '', ''],
      correct_answer: 0,
      explanation: '',
      difficulty: 'medium',
    });
    setShowAddModal(true);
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
          <Text style={styles.headerTitle}>Content Manager</Text>
          <View style={{ width: 24 }} />
        </View>
        <View style={styles.accessDeniedContainer}>
          <Feather name="shield-off" size={64} color={COLORS.error} />
          <Text style={styles.accessDeniedTitle}>Access Denied</Text>
          <Text style={styles.accessDeniedText}>
            You don't have permission to access the content manager.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  const totalQuestions = subjects.reduce((sum, s) => sum + s.question_count, 0);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Feather name="arrow-left" size={24} color={COLORS.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Content Manager</Text>
        <TouchableOpacity onPress={onRefresh}>
          <Feather name="refresh-cw" size={24} color={COLORS.primary} />
        </TouchableOpacity>
      </View>

      {/* Tab Switcher */}
      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'questions' && styles.tabActive]}
          onPress={() => setActiveTab('questions')}
        >
          <Feather name="help-circle" size={18} color={activeTab === 'questions' ? COLORS.primary : COLORS.textSecondary} />
          <Text style={[styles.tabText, activeTab === 'questions' && styles.tabTextActive]}>
            Questions
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'mocktests' && styles.tabActive]}
          onPress={() => setActiveTab('mocktests')}
        >
          <Feather name="file-text" size={18} color={activeTab === 'mocktests' ? COLORS.primary : COLORS.textSecondary} />
          <Text style={[styles.tabText, activeTab === 'mocktests' && styles.tabTextActive]}>
            Mock Tests
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />
        }
      >
        {/* Stats Summary */}
        <View style={styles.statsCard}>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{totalQuestions}</Text>
            <Text style={styles.statLabel}>Total Questions</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{mockTestSets.length}</Text>
            <Text style={styles.statLabel}>Mock Tests</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{subjects.length}</Text>
            <Text style={styles.statLabel}>Subjects</Text>
          </View>
        </View>

        {activeTab === 'questions' ? (
          <>
            {/* Action Buttons for Questions Tab */}
            <View style={styles.actionButtons}>
              <TouchableOpacity style={styles.actionButton} onPress={openAddModal}>
                <Feather name="plus" size={20} color={COLORS.white} />
                <Text style={styles.actionButtonText}>Add Question</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.actionButton, styles.importButton]} 
                onPress={() => setShowImportModal(true)}
              >
                <Feather name="upload" size={20} color={COLORS.white} />
                <Text style={styles.actionButtonText}>Import JSON</Text>
              </TouchableOpacity>
            </View>

            {/* Subjects List */}
            <Text style={styles.sectionTitle}>Subjects</Text>
            <View style={styles.subjectsGrid}>
              {subjects.map((subject) => (
                <TouchableOpacity
                  key={subject.id}
                  style={[
                    styles.subjectCard,
                    selectedSubject === subject.id && styles.subjectCardSelected,
                  ]}
                  onPress={() => setSelectedSubject(selectedSubject === subject.id ? null : subject.id)}
                >
                  <Text style={[
                    styles.subjectName,
                    selectedSubject === subject.id && styles.subjectNameSelected,
                  ]}>
                    {subject.name}
                  </Text>
                  <Text style={[
                    styles.subjectCount,
                    selectedSubject === subject.id && styles.subjectCountSelected,
                  ]}>
                    {subject.question_count} questions
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Questions List - Only shown when a subject is selected */}
            {selectedSubject && (
              <>
                <Text style={styles.sectionTitle}>
                  Questions ({questions.length})
                </Text>
                {questionsLoading ? (
                  <ActivityIndicator size="small" color={COLORS.primary} style={{ marginVertical: 20 }} />
                ) : questions.length === 0 ? (
                  <View style={styles.emptyContainer}>
                    <Text style={styles.emptyText}>No questions in this subject</Text>
                  </View>
                ) : (
                  questions.map((q, idx) => (
                    <View key={q.id} style={styles.questionCard}>
                      <View style={styles.questionHeader}>
                        <Text style={styles.questionNumber}>Q{idx + 1}</Text>
                        <View style={[styles.difficultyBadge, { backgroundColor: q.difficulty === 'hard' ? COLORS.error + '20' : q.difficulty === 'easy' ? COLORS.success + '20' : COLORS.warning + '20' }]}>
                          <Text style={[styles.difficultyText, { color: q.difficulty === 'hard' ? COLORS.error : q.difficulty === 'easy' ? COLORS.success : COLORS.warning }]}>
                            {q.difficulty}
                          </Text>
                        </View>
                        <TouchableOpacity 
                          style={styles.deleteButton}
                          onPress={() => handleDeleteQuestion(q.id, q.question)}
                        >
                          <Feather name="trash-2" size={16} color={COLORS.error} />
                        </TouchableOpacity>
                      </View>
                      <Text style={styles.questionText} numberOfLines={2}>
                        {q.question}
                      </Text>
                      <Text style={styles.subtopicText}>
                        Subtopic: {q.subtopic}
                      </Text>
                    </View>
                  ))
                )}
              </>
            )}
          </>
        ) : (
          <>
            {/* Mock Tests Tab Content */}
            <View style={styles.actionButtons}>
              <TouchableOpacity 
                style={[styles.actionButton, { backgroundColor: COLORS.secondary }]} 
                onPress={() => setShowMockTestModal(true)}
              >
                <Feather name="upload" size={20} color={COLORS.white} />
                <Text style={styles.actionButtonText}>Import Mock Test</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.sectionTitle}>Mock Test Sets ({mockTestSets.length})</Text>
            
            {mockTestSets.length === 0 ? (
              <View style={styles.emptyContainer}>
                <Feather name="file-text" size={48} color={COLORS.textSecondary} />
                <Text style={styles.emptyText}>No mock tests uploaded yet</Text>
                <Text style={styles.emptySubtext}>
                  Tap "Import Mock Test" to add a new test
                </Text>
              </View>
            ) : (
              mockTestSets.map((testSet) => (
                <View key={testSet.id} style={styles.mockTestCard}>
                  <View style={styles.mockTestHeader}>
                    <Feather name="file-text" size={24} color={COLORS.primary} />
                    <View style={styles.mockTestInfo}>
                      <Text style={styles.mockTestName}>{testSet.name}</Text>
                      <Text style={styles.mockTestMeta}>
                        {testSet.question_count} questions • {new Date(testSet.created_at).toLocaleDateString()}
                      </Text>
                    </View>
                    <TouchableOpacity 
                      style={styles.deleteButton}
                      onPress={() => handleDeleteMockTestSet(testSet)}
                    >
                      <Feather name="trash-2" size={18} color={COLORS.error} />
                    </TouchableOpacity>
                  </View>
                </View>
              ))
            )}
          </>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* Add Question Modal */}
      <Modal
        visible={showAddModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowAddModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Question</Text>
              <TouchableOpacity onPress={() => setShowAddModal(false)}>
                <Feather name="x" size={24} color={COLORS.text} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalScroll}>
              {/* Subject Selector */}
              <Text style={styles.inputLabel}>Subject *</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.subjectPicker}>
                {subjects.map((s) => (
                  <TouchableOpacity
                    key={s.id}
                    style={[
                      styles.subjectPickerItem,
                      newQuestion.subject_id === s.id && styles.subjectPickerItemSelected,
                    ]}
                    onPress={() => setNewQuestion({ ...newQuestion, subject_id: s.id })}
                  >
                    <Text style={[
                      styles.subjectPickerText,
                      newQuestion.subject_id === s.id && styles.subjectPickerTextSelected,
                    ]}>
                      {s.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <Text style={styles.inputLabel}>Subtopic</Text>
              <TextInput
                style={styles.input}
                value={newQuestion.subtopic}
                onChangeText={(text) => setNewQuestion({ ...newQuestion, subtopic: text })}
                placeholder="e.g., Constitution, Geography"
              />

              <Text style={styles.inputLabel}>Question *</Text>
              <TextInput
                style={[styles.input, styles.multilineInput]}
                value={newQuestion.question}
                onChangeText={(text) => setNewQuestion({ ...newQuestion, question: text })}
                placeholder="Enter the question"
                multiline
              />

              <Text style={styles.inputLabel}>Options (tap to mark correct) *</Text>
              {newQuestion.options.map((opt, idx) => (
                <TouchableOpacity
                  key={idx}
                  style={[
                    styles.optionInput,
                    newQuestion.correct_answer === idx && styles.optionInputCorrect,
                  ]}
                  onPress={() => setNewQuestion({ ...newQuestion, correct_answer: idx })}
                >
                  <View style={[
                    styles.optionIndicator,
                    newQuestion.correct_answer === idx && styles.optionIndicatorCorrect,
                  ]}>
                    {newQuestion.correct_answer === idx && (
                      <Feather name="check" size={12} color={COLORS.white} />
                    )}
                  </View>
                  <TextInput
                    style={styles.optionTextInput}
                    value={opt}
                    onChangeText={(text) => {
                      const newOptions = [...newQuestion.options];
                      newOptions[idx] = text;
                      setNewQuestion({ ...newQuestion, options: newOptions });
                    }}
                    placeholder={`Option ${idx + 1}`}
                  />
                </TouchableOpacity>
              ))}

              <Text style={styles.inputLabel}>Explanation</Text>
              <TextInput
                style={[styles.input, styles.multilineInput]}
                value={newQuestion.explanation}
                onChangeText={(text) => setNewQuestion({ ...newQuestion, explanation: text })}
                placeholder="Explain the correct answer"
                multiline
              />

              <Text style={styles.inputLabel}>Difficulty</Text>
              <View style={styles.difficultyPicker}>
                {['easy', 'medium', 'hard'].map((d) => (
                  <TouchableOpacity
                    key={d}
                    style={[
                      styles.difficultyOption,
                      newQuestion.difficulty === d && styles.difficultyOptionSelected,
                    ]}
                    onPress={() => setNewQuestion({ ...newQuestion, difficulty: d })}
                  >
                    <Text style={[
                      styles.difficultyOptionText,
                      newQuestion.difficulty === d && styles.difficultyOptionTextSelected,
                    ]}>
                      {d.charAt(0).toUpperCase() + d.slice(1)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <TouchableOpacity
                style={styles.submitButton}
                onPress={handleAddQuestion}
                disabled={addingQuestion}
              >
                {addingQuestion ? (
                  <ActivityIndicator color={COLORS.white} />
                ) : (
                  <Text style={styles.submitButtonText}>Add Question</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Import Modal */}
      <Modal
        visible={showImportModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowImportModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Import Questions</Text>
              <TouchableOpacity onPress={() => setShowImportModal(false)}>
                <Feather name="x" size={24} color={COLORS.text} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalScroll}>
              <Text style={styles.importHelp}>
                Paste JSON array of questions. Each question should have:{'\n'}
                • subject_id (e.g., "geo-env", "history-culture"){'\n'}
                • question (text){'\n'}
                • options (array of 4 strings){'\n'}
                • correct_answer (0-3 index){'\n'}
                • explanation (text){'\n'}
                • subtopic (optional){'\n'}
                • difficulty (optional: "easy"/"medium"/"hard")
              </Text>

              <Text style={styles.importExample}>
                Example:{'\n'}
                {`[
  {
    "subject_id": "geo-env",
    "question": "What is the capital of Nepal?",
    "options": ["Pokhara", "Kathmandu", "Biratnagar", "Lalitpur"],
    "correct_answer": 1,
    "explanation": "Kathmandu is the capital city.",
    "subtopic": "Geography"
  }
]`}
              </Text>

              <TextInput
                style={[styles.input, styles.importInput]}
                value={importText}
                onChangeText={setImportText}
                placeholder="Paste JSON here..."
                multiline
                textAlignVertical="top"
              />

              <TouchableOpacity
                style={styles.submitButton}
                onPress={handleImportQuestions}
                disabled={importingQuestions}
              >
                {importingQuestions ? (
                  <ActivityIndicator color={COLORS.white} />
                ) : (
                  <Text style={styles.submitButtonText}>Import Questions</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Mock Test Import Modal */}
      <Modal
        visible={showMockTestModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowMockTestModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Import Mock Test</Text>
              <TouchableOpacity onPress={() => setShowMockTestModal(false)}>
                <Feather name="x" size={24} color={COLORS.text} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalScroll}>
              <Text style={styles.importHelp}>
                Paste questions in text format. Each question should have:{'\n'}
                • Question number and text{'\n'}
                • Options A), B), C), D){'\n'}
                • Answer: A/B/C/D{'\n'}
                • Explanation (optional)
              </Text>

              <Text style={styles.importExample}>
                Example format:{'\n'}
{`1. What is the capital of Nepal?
A) Pokhara
B) Kathmandu
C) Biratnagar
D) Lalitpur
Answer: B
Explanation: Kathmandu is the capital city.

2. Who wrote the national anthem?
A) BP Koirala
B) Pradeep Nepal
C) Byakul Maila
D) Laxmi Prasad Devkota
Answer: C`}
              </Text>

              <Text style={styles.inputLabel}>Test Name *</Text>
              <TextInput
                style={styles.input}
                value={mockTestName}
                onChangeText={setMockTestName}
                placeholder="e.g., Loksewa Mock Test 1"
              />

              <Text style={styles.inputLabel}>Subject (Optional)</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.subjectPicker}>
                {subjects.map((s) => (
                  <TouchableOpacity
                    key={s.id}
                    style={[
                      styles.subjectPickerItem,
                      mockTestSubject === s.id && styles.subjectPickerItemSelected,
                    ]}
                    onPress={() => setMockTestSubject(s.id)}
                  >
                    <Text style={[
                      styles.subjectPickerText,
                      mockTestSubject === s.id && styles.subjectPickerTextSelected,
                    ]}>
                      {s.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <Text style={styles.inputLabel}>Questions (paste TXT content) *</Text>
              <TextInput
                style={[styles.input, styles.importInput]}
                value={mockTestContent}
                onChangeText={setMockTestContent}
                placeholder="Paste questions here..."
                multiline
                textAlignVertical="top"
              />

              <TouchableOpacity
                style={styles.submitButton}
                onPress={handleImportMockTest}
                disabled={importingMockTest}
              >
                {importingMockTest ? (
                  <ActivityIndicator color={COLORS.white} />
                ) : (
                  <Text style={styles.submitButtonText}>Import Mock Test</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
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
  tabContainer: {
    flexDirection: 'row',
    paddingHorizontal: SIZES.lg,
    marginBottom: SIZES.md,
    gap: SIZES.sm,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SIZES.sm,
    borderRadius: SIZES.radius,
    backgroundColor: COLORS.white,
    gap: SIZES.xs,
    ...SHADOWS.small,
  },
  tabActive: {
    backgroundColor: COLORS.primary + '15',
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  tabText: {
    fontSize: SIZES.sm,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  tabTextActive: {
    color: COLORS.primary,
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
  statsCard: {
    flexDirection: 'row',
    backgroundColor: COLORS.primary,
    borderRadius: SIZES.radius,
    padding: SIZES.lg,
    marginBottom: SIZES.md,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statValue: {
    fontSize: SIZES.xxl,
    fontWeight: '700',
    color: COLORS.white,
  },
  statLabel: {
    fontSize: SIZES.sm,
    color: COLORS.white,
    opacity: 0.8,
    marginTop: SIZES.xs,
  },
  statDivider: {
    width: 1,
    backgroundColor: COLORS.white,
    opacity: 0.3,
    marginHorizontal: SIZES.md,
  },
  actionButtons: {
    flexDirection: 'row',
    gap: SIZES.md,
    marginBottom: SIZES.lg,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.success,
    paddingVertical: SIZES.md,
    borderRadius: SIZES.radius,
    gap: SIZES.sm,
  },
  importButton: {
    backgroundColor: COLORS.secondary,
  },
  actionButtonText: {
    fontSize: SIZES.md,
    fontWeight: '600',
    color: COLORS.white,
  },
  sectionTitle: {
    fontSize: SIZES.md,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: SIZES.md,
    marginTop: SIZES.md,
  },
  subjectsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SIZES.sm,
  },
  subjectCard: {
    paddingHorizontal: SIZES.md,
    paddingVertical: SIZES.sm,
    backgroundColor: COLORS.white,
    borderRadius: SIZES.radius,
    borderWidth: 2,
    borderColor: COLORS.border,
  },
  subjectCardSelected: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  subjectName: {
    fontSize: SIZES.sm,
    fontWeight: '600',
    color: COLORS.text,
  },
  subjectNameSelected: {
    color: COLORS.white,
  },
  subjectCount: {
    fontSize: SIZES.xs,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  subjectCountSelected: {
    color: COLORS.white,
    opacity: 0.8,
  },
  emptyContainer: {
    paddingVertical: SIZES.xl,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: SIZES.md,
    color: COLORS.textSecondary,
  },
  questionCard: {
    backgroundColor: COLORS.white,
    borderRadius: SIZES.radius,
    padding: SIZES.md,
    marginBottom: SIZES.sm,
    ...SHADOWS.small,
  },
  questionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SIZES.sm,
  },
  questionNumber: {
    fontSize: SIZES.sm,
    fontWeight: '700',
    color: COLORS.primary,
    marginRight: SIZES.sm,
  },
  difficultyBadge: {
    paddingHorizontal: SIZES.sm,
    paddingVertical: 2,
    borderRadius: SIZES.radius,
    marginRight: 'auto',
  },
  difficultyText: {
    fontSize: SIZES.xs,
    fontWeight: '600',
  },
  deleteButton: {
    padding: SIZES.xs,
  },
  questionText: {
    fontSize: SIZES.md,
    color: COLORS.text,
    lineHeight: 22,
  },
  subtopicText: {
    fontSize: SIZES.xs,
    color: COLORS.textSecondary,
    marginTop: SIZES.xs,
  },
  emptySubtext: {
    fontSize: SIZES.sm,
    color: COLORS.textLight,
    marginTop: SIZES.xs,
    textAlign: 'center',
  },
  // Mock test card styles
  mockTestCard: {
    backgroundColor: COLORS.white,
    borderRadius: SIZES.radius,
    padding: SIZES.md,
    marginBottom: SIZES.sm,
    ...SHADOWS.small,
  },
  mockTestHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  mockTestInfo: {
    flex: 1,
    marginLeft: SIZES.md,
  },
  mockTestName: {
    fontSize: SIZES.md,
    fontWeight: '600',
    color: COLORS.text,
  },
  mockTestMeta: {
    fontSize: SIZES.sm,
    color: COLORS.textSecondary,
    marginTop: 2,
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
    maxHeight: '90%',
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
  inputLabel: {
    fontSize: SIZES.sm,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: SIZES.xs,
    marginTop: SIZES.md,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: SIZES.radius,
    paddingHorizontal: SIZES.md,
    paddingVertical: SIZES.sm,
    fontSize: SIZES.md,
    color: COLORS.text,
    backgroundColor: COLORS.white,
  },
  multilineInput: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  subjectPicker: {
    flexDirection: 'row',
    marginBottom: SIZES.sm,
  },
  subjectPickerItem: {
    paddingHorizontal: SIZES.md,
    paddingVertical: SIZES.sm,
    borderRadius: SIZES.radius,
    backgroundColor: COLORS.background,
    marginRight: SIZES.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  subjectPickerItemSelected: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  subjectPickerText: {
    fontSize: SIZES.sm,
    color: COLORS.text,
  },
  subjectPickerTextSelected: {
    color: COLORS.white,
  },
  optionInput: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: SIZES.radius,
    paddingHorizontal: SIZES.md,
    marginBottom: SIZES.sm,
    backgroundColor: COLORS.white,
  },
  optionInputCorrect: {
    borderColor: COLORS.success,
    backgroundColor: COLORS.success + '10',
  },
  optionIndicator: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: COLORS.border,
    marginRight: SIZES.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  optionIndicatorCorrect: {
    backgroundColor: COLORS.success,
    borderColor: COLORS.success,
  },
  optionTextInput: {
    flex: 1,
    paddingVertical: SIZES.sm,
    fontSize: SIZES.md,
    color: COLORS.text,
  },
  difficultyPicker: {
    flexDirection: 'row',
    gap: SIZES.sm,
  },
  difficultyOption: {
    flex: 1,
    paddingVertical: SIZES.sm,
    borderRadius: SIZES.radius,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  difficultyOptionSelected: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  difficultyOptionText: {
    fontSize: SIZES.sm,
    fontWeight: '600',
    color: COLORS.text,
  },
  difficultyOptionTextSelected: {
    color: COLORS.white,
  },
  submitButton: {
    backgroundColor: COLORS.primary,
    paddingVertical: SIZES.md,
    borderRadius: SIZES.radius,
    alignItems: 'center',
    marginTop: SIZES.lg,
    marginBottom: SIZES.xl,
  },
  submitButtonText: {
    fontSize: SIZES.md,
    fontWeight: '700',
    color: COLORS.white,
  },
  importHelp: {
    fontSize: SIZES.sm,
    color: COLORS.textSecondary,
    lineHeight: 20,
    marginBottom: SIZES.md,
  },
  importExample: {
    fontSize: SIZES.xs,
    color: COLORS.textLight,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    backgroundColor: COLORS.background,
    padding: SIZES.sm,
    borderRadius: SIZES.radius,
    marginBottom: SIZES.md,
  },
  importInput: {
    minHeight: 200,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    fontSize: SIZES.sm,
  },
});
