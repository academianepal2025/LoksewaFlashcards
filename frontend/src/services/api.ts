import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

const API_BASE = process.env.EXPO_PUBLIC_BACKEND_URL || '';

console.log('API_BASE:', API_BASE);

const api = axios.create({
  baseURL: `${API_BASE}/api`,
  timeout: 60000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add request interceptor to include auth token
api.interceptors.request.use(
  async (config) => {
    try {
      const token = await AsyncStorage.getItem('session_token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch (error) {
      console.error('Error getting session token:', error);
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Add response interceptor for debugging
api.interceptors.response.use(
  (response) => {
    console.log('API Response:', response.config.url, response.status);
    return response;
  },
  (error) => {
    console.error('API Error:', error.config?.url, error.message);
    return Promise.reject(error);
  }
);

export const subjectApi = {
  getAll: () => api.get('/subjects'),
  getById: (id: string) => api.get(`/subjects/${id}`),
};

export const questionApi = {
  getAll: (subjectId?: string) => api.get('/questions', { params: { subject_id: subjectId } }),
  getById: (id: string) => api.get(`/questions/${id}`),
  init: () => api.post('/init-questions'),
};

export const flashcardApi = {
  getDue: (userId: string, subjectId?: string, limit: number = 20) => 
    api.get(`/flashcards/due/${userId}`, { params: { subject_id: subjectId, limit } }),
  review: (userId: string, questionId: string, quality: number) => 
    api.post('/flashcards/review', { user_id: userId, question_id: questionId, quality }),
};

export const mockTestApi = {
  start: (userId: string, testNumber: number) => 
    api.post('/mock-test/start', null, { params: { user_id: userId, test_number: testNumber } }),
  submit: (testId: string, answers: Record<string, number>, timeTaken: number) => 
    api.post('/mock-test/submit', { answers, time_taken: timeTaken }, { params: { test_id: testId } }),
  getHistory: (userId: string) => api.get(`/mock-test/history/${userId}`),
};

export const quizApi = {
  start: (userId: string, quizNumber: number) => 
    api.post('/quiz/start', null, { params: { user_id: userId, quiz_number: quizNumber } }),
  answer: (quizId: string, questionId: string, answer: number) => 
    api.post('/quiz/answer', null, { params: { quiz_id: quizId, question_id: questionId, answer } }),
  complete: (quizId: string) => api.post('/quiz/complete', null, { params: { quiz_id: quizId } }),
};

export const statsApi = {
  get: (userId: string) => api.get(`/stats/${userId}`),
  getDetailed: (userId: string) => api.get(`/stats/${userId}/detailed`),
};

export const subscriptionApi = {
  getStatus: (userId: string) => api.get(`/subscription/status/${userId}`),
  getPaymentInfo: () => api.get('/subscription/payment-info'),
  uploadReceipt: (receiptImage: string, remarks: string) => 
    api.post('/subscription/upload-receipt', { receipt_image: receiptImage, remarks }),
  getReceiptStatus: (userId: string) => api.get(`/subscription/receipt-status/${userId}`),
};

// Admin API functions
export const adminApi = {
  checkAccess: () => api.get('/admin/check'),
  getPendingPayments: () => api.get('/admin/pending-payments'),
  getAllPayments: (status?: string) => 
    api.get('/admin/all-payments', { params: status ? { status } : {} }),
  approvePayment: (receiptId: string) => 
    api.post(`/admin/approve-payment/${receiptId}`),
  rejectPayment: (receiptId: string, reason: string = 'Invalid receipt') => 
    api.post(`/admin/reject-payment/${receiptId}`, null, { params: { reason } }),
  
  // Dashboard stats
  getDashboardStats: () => api.get('/admin/stats'),
  
  // User management
  getAllUsers: () => api.get('/admin/users'),
  getUserDetails: (userId: string) => api.get(`/admin/users/${userId}`),
  setUserPremium: (userId: string) => api.post(`/admin/users/${userId}/set-premium`),
  revokeUserPremium: (userId: string) => api.post(`/admin/users/${userId}/revoke-premium`),
  deleteUser: (userId: string) => api.delete(`/admin/users/${userId}`),
  
  // CMS endpoints
  getSubjects: () => api.get('/admin/subjects'),
  getQuestions: (subjectId?: string) => 
    api.get('/admin/questions', { params: subjectId ? { subject_id: subjectId } : {} }),
  getQuestionsCount: () => api.get('/admin/questions/count'),
  addQuestion: (question: {
    subject_id: string;
    subtopic: string;
    question: string;
    options: string[];
    correct_answer: number;
    explanation: string;
    difficulty?: string;
  }) => api.post('/admin/questions/add', question),
  bulkAddQuestions: (questions: Array<{
    subject_id: string;
    subtopic: string;
    question: string;
    options: string[];
    correct_answer: number;
    explanation: string;
    difficulty?: string;
  }>) => api.post('/admin/questions/bulk', { questions }),
  importQuestionsJson: (questions: any[]) => 
    api.post('/admin/questions/import-json', { questions }),
  deleteQuestion: (questionId: string) => 
    api.delete(`/admin/questions/${questionId}`),
  updateQuestion: (questionId: string, question: {
    subject_id: string;
    subtopic: string;
    question: string;
    options: string[];
    correct_answer: number;
    explanation: string;
    difficulty?: string;
  }) => api.put(`/admin/questions/${questionId}`, question),
  
  // Mock test management
  getMockTestSets: () => api.get('/admin/mock-test-sets'),
  createMockTestSet: (testSet: {
    test_name: string;
    subject_id?: string;
    questions: Array<{
      subject_id: string;
      subtopic: string;
      question: string;
      options: string[];
      correct_answer: number;
      explanation: string;
      difficulty?: string;
    }>;
  }) => api.post('/admin/mock-test-sets/create', testSet),
  importMockTestFromText: (content: string, testName: string, subjectId?: string) => 
    api.post('/admin/mock-test-sets/import-text', { 
      content, 
      test_name: testName, 
      subject_id: subjectId || 'general-knowledge' 
    }),
  deleteMockTestSet: (testSetId: string) => 
    api.delete(`/admin/mock-test-sets/${testSetId}`),
};

export default api;
