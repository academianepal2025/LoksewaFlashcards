# LokSewa Flashcards - Project Documentation

## 📱 App Overview

**LokSewa Flashcards** is a mobile-first study application designed for Nepal's Loksewa (Public Service Commission) exam preparation. The app helps aspiring civil servants prepare for their competitive exams through interactive flashcards, mock tests, and quizzes covering 9 key subject areas.

---

## 🎯 Key Features

### 1. **Flashcard Study System (SRS-Based)**
- **SM-2 Spaced Repetition Algorithm** for optimal learning retention
- Quality ratings (0-5 scale) to track card mastery
- Automatic scheduling of card reviews based on performance
- Progress tracking per subject
- Cards are categorized by:
  - Subject
  - Subtopic
  - Difficulty (easy, medium, hard)

### 2. **Mock Tests**
- **50 questions per test** (proportionally distributed by subject marks)
- **45-minute timer** for realistic exam simulation
- Questions pulled from all 9 subjects based on mark weightage
- Detailed results with explanations after submission
- Test history tracking
- Score calculation and performance analytics

### 3. **Quick Quizzes**
- **20 questions** with instant feedback
- Immediate correct/incorrect indication after each answer
- Explanations shown for learning
- Quiz completion tracking
- Great for quick revision sessions

### 4. **User Analytics Dashboard**
- Total cards reviewed
- Cards mastered count
- Study streaks (current and longest)
- Subject-wise progress percentages
- Mock test average scores
- Quiz accuracy rates
- Total study time tracking

### 5. **User Authentication**
- **Google OAuth** integration via Emergent Auth
- Session-based authentication with JWT tokens
- Secure cookie-based sessions (7-day validity)
- Cross-platform support (Web, iOS, Android)

### 6. **Freemium Subscription Model**
- **3-day free trial** for all new users
- **Rs. 500 one-time payment** for premium access
- Manual payment verification via QR code
- Payment receipt upload system
- Admin approval workflow

### 7. **Admin Panel (CMS)**
The admin panel (`shahrammy131@gmail.com`) provides:

#### User Management
- View all registered users
- User details with stats (flashcards studied, tests taken, quizzes completed)
- Grant/revoke premium status
- Delete user accounts

#### Payment Management
- View pending payment receipts
- Approve/reject payments
- Filter payments by status (pending, approved, rejected)
- View receipt images and remarks

#### Content Management (Questions)
- Add individual questions
- Bulk import questions (JSON format)
- Edit existing questions
- Delete questions
- View questions by subject
- Question count statistics

#### Mock Test Management
- Create mock test sets
- Import tests from TXT format
- Delete test sets
- View all mock test sets

---

## 📚 Subject Areas (10 Subjects)

| Subject | Nepali Name | Marks |
|---------|-------------|-------|
| Geography, Environment and Population | भूगोल, वातावरण र जनसंख्या | 10 |
| History and Culture | इतिहास र संस्कृति | 10 |
| Economic Aspects and Development | आर्थिक पक्ष र विकास | 10 |
| Governance and Constitution | शासन र संविधान | 10 |
| International Affairs and Organizations | अन्तर्राष्ट्रिय मामिला र संस्थाहरू | 10 |
| Science, Technology & Public Health | विज्ञान, प्रविधि र सार्वजनिक स्वास्थ्य | 10 |
| Office and Public Management | कार्यालय र सार्वजनिक व्यवस्थापन | 10 |
| Applied Mathematics | व्यावहारिक गणित | 10 |
| Knowledge about Public Enterprises | सार्वजनिक संस्थान सम्बन्धी ज्ञान | 20 |
| Language Competence | भाषा दक्षता | 10 |

**Total Marks: 110**

---

## 🛠️ Technology Stack

### Frontend
| Technology | Version | Purpose |
|------------|---------|---------|
| React Native | 0.81.5 | Cross-platform mobile framework |
| Expo | ^54.0.31 | Development platform & tooling |
| Expo Router | ~5.1.4 | File-based navigation |
| React | 19.0.0 | UI library |
| TypeScript | ~5.8.3 | Type-safe JavaScript |
| Zustand | ^5.0.9 | State management |
| Axios | ^1.13.2 | HTTP client |
| React Navigation | ^7.x | Navigation library |
| AsyncStorage | ^2.2.0 | Local storage |
| Expo Image Picker | ^17.0.10 | Receipt image uploads |
| React Native Gifted Charts | ^1.4.70 | Analytics charts |
| date-fns | ^4.1.0 | Date utilities |

### Backend
| Technology | Version | Purpose |
|------------|---------|---------|
| Python | 3.x | Backend language |
| FastAPI | 0.110.1 | Web framework |
| Motor | 3.3.1 | Async MongoDB driver |
| Pydantic | 2.12.5 | Data validation |
| HTTPX | 0.28.1 | Async HTTP client |
| python-dotenv | 1.2.1 | Environment variables |
| uvicorn | 0.25.0 | ASGI server |

### Database
| Technology | Purpose |
|------------|---------|
| MongoDB | Primary database |
| Motor (AsyncIOMotorClient) | Async database operations |

### Authentication
| Service | Purpose |
|---------|---------|
| Supabase Auth | Email/Password + Google OAuth |
| JWT Sessions | Session management |

---

## 📁 Project Structure

```
/app
├── backend/
│   ├── server.py           # FastAPI application (all endpoints)
│   ├── requirements.txt    # Python dependencies
│   └── .env               # Backend environment variables
│
├── frontend/
│   ├── app/                # Expo Router screens
│   │   ├── _layout.tsx     # Root layout with providers
│   │   ├── index.tsx       # Home screen (redirects to tabs)
│   │   ├── login.tsx       # Login screen
│   │   ├── (tabs)/         # Tab navigation screens
│   │   ├── flashcard-study.tsx
│   │   ├── mock-test.tsx
│   │   ├── quiz.tsx
│   │   ├── payment.tsx     # Payment/subscription screen
│   │   ├── admin.tsx       # Admin receipt verification
│   │   ├── admin-cms.tsx   # Admin content management
│   │   └── admin-users.tsx # Admin user management
│   │
│   ├── src/
│   │   ├── components/     # Reusable UI components
│   │   │   └── PaywallModal.tsx
│   │   ├── context/        # React Context providers
│   │   │   ├── AuthContext.tsx
│   │   │   └── SubscriptionContext.tsx
│   │   ├── services/       # API service layer
│   │   │   └── api.ts
│   │   ├── store/          # Zustand state stores
│   │   │   └── appStore.ts
│   │   └── constants/      # Theme & constants
│   │       └── theme.ts
│   │
│   ├── assets/             # Static assets
│   │   └── images/
│   │       └── puja_qr.jpg # Payment QR code
│   │
│   ├── package.json
│   ├── app.json            # Expo configuration
│   └── tsconfig.json
│
└── test_result.md          # Testing documentation
```

---

## 🔌 API Endpoints

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/session` | Exchange OAuth session for token |
| GET | `/api/auth/me` | Get current user |
| GET | `/api/auth/check` | Check authentication status |
| POST | `/api/auth/logout` | Logout user |

### Subjects & Questions
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/subjects` | Get all 9 subjects |
| GET | `/api/subjects/{id}` | Get subject by ID |
| GET | `/api/questions` | Get questions (optional subject filter) |
| GET | `/api/questions/{id}` | Get question by ID |
| POST | `/api/init-questions` | Initialize sample questions |

### Flashcards (SRS)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/flashcards/due/{user_id}` | Get due flashcards |
| POST | `/api/flashcards/review` | Submit flashcard review |

### Mock Tests
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/mock-test/start` | Start a mock test |
| POST | `/api/mock-test/submit` | Submit test answers |
| GET | `/api/mock-test/history/{user_id}` | Get test history |

### Quizzes
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/quiz/start` | Start a quiz |
| POST | `/api/quiz/answer` | Answer a question |
| POST | `/api/quiz/complete` | Complete quiz |

### Statistics
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/stats/{user_id}` | Get user statistics |
| GET | `/api/stats/{user_id}/detailed` | Get detailed analytics |

### Subscription
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/subscription/status/{user_id}` | Get subscription status |
| GET | `/api/subscription/payment-info` | Get payment details |
| POST | `/api/subscription/upload-receipt` | Upload payment receipt |
| GET | `/api/subscription/receipt-status/{user_id}` | Get receipt status |

### Admin Endpoints (Requires Admin Auth)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/admin/check` | Check admin access |
| GET | `/api/admin/stats` | Dashboard statistics |
| GET | `/api/admin/pending-payments` | Get pending receipts |
| GET | `/api/admin/all-payments` | Get all payments |
| POST | `/api/admin/approve-payment/{id}` | Approve payment |
| POST | `/api/admin/reject-payment/{id}` | Reject payment |
| GET | `/api/admin/users` | Get all users |
| GET | `/api/admin/users/{id}` | Get user details |
| POST | `/api/admin/users/{id}/set-premium` | Grant premium |
| POST | `/api/admin/users/{id}/revoke-premium` | Revoke premium |
| DELETE | `/api/admin/users/{id}` | Delete user |
| GET | `/api/admin/questions` | Get all questions |
| GET | `/api/admin/questions/count` | Question counts |
| POST | `/api/admin/questions/add` | Add question |
| POST | `/api/admin/questions/bulk` | Bulk add questions |
| POST | `/api/admin/questions/import-json` | Import from JSON |
| PUT | `/api/admin/questions/{id}` | Update question |
| DELETE | `/api/admin/questions/{id}` | Delete question |
| GET | `/api/admin/subjects` | Get subjects with counts |
| GET | `/api/admin/mock-test-sets` | Get mock test sets |
| POST | `/api/admin/mock-test-sets/create` | Create test set |
| POST | `/api/admin/mock-test-sets/import-text` | Import from TXT |
| DELETE | `/api/admin/mock-test-sets/{id}` | Delete test set |

---

## 💾 Database Schema

### Collections

#### `users`
```javascript
{
  user_id: String,
  email: String,
  name: String,
  picture: String (optional),
  created_at: DateTime,
  subscription_status: String, // "free_trial" | "trial_expired" | "payment_pending" | "premium"
  trial_end_date: DateTime,
  premium_activated_at: DateTime (optional),
  premium_activated_by: String (optional)
}
```

#### `user_sessions`
```javascript
{
  user_id: String,
  session_token: String,
  expires_at: DateTime,
  created_at: DateTime
}
```

#### `user_stats`
```javascript
{
  id: String,
  user_id: String,
  total_cards_reviewed: Number,
  cards_mastered: Number,
  current_streak: Number,
  longest_streak: Number,
  last_study_date: DateTime,
  mock_tests_completed: Number,
  quizzes_completed: Number,
  total_study_time: Number,
  subject_progress: Object
}
```

#### `questions`
```javascript
{
  id: String,
  subject_id: String,
  subtopic: String,
  question: String,
  options: Array[String],
  correct_answer: Number, // index of correct option
  explanation: String,
  difficulty: String, // "easy" | "medium" | "hard"
  created_by: String,
  created_at: DateTime,
  mock_test_set_id: String (optional)
}
```

#### `flashcard_progress`
```javascript
{
  id: String,
  user_id: String,
  question_id: String,
  subject_id: String,
  ease_factor: Number, // SM-2 algorithm
  interval: Number,    // days until next review
  repetitions: Number,
  next_review: DateTime,
  last_reviewed: DateTime,
  times_reviewed: Number,
  correct_count: Number
}
```

#### `mock_tests`
```javascript
{
  id: String,
  user_id: String,
  test_number: Number,
  questions: Array[String], // question IDs
  answers: Object,          // {question_id: selected_answer}
  score: Number,
  total_marks: Number,
  time_taken: Number,       // seconds
  completed: Boolean,
  started_at: DateTime,
  completed_at: DateTime
}
```

#### `mock_test_sets`
```javascript
{
  id: String,
  name: String,
  subject_id: String,
  question_ids: Array[String],
  question_count: Number,
  created_by: String,
  created_at: DateTime
}
```

#### `quizzes`
```javascript
{
  id: String,
  user_id: String,
  quiz_number: Number,
  questions: Array[String],
  answers: Object,
  correct_count: Number,
  total_questions: Number,
  completed: Boolean,
  started_at: DateTime
}
```

#### `payment_receipts`
```javascript
{
  id: String,
  user_id: String,
  email: String,
  receipt_image: String,   // Base64 encoded
  remarks: String,
  status: String,          // "pending" | "approved" | "rejected"
  submitted_at: DateTime,
  reviewed_at: DateTime,
  reviewed_by: String,
  rejection_reason: String (optional)
}
```

#### `subjects`
```javascript
{
  id: String,
  name: String,
  nepali_name: String,
  marks: Number,
  subtopics: Array[String],
  icon: String,
  color: String,
  total_questions: Number
}
```

---

## 🔐 Admin Access

- **Admin Email**: `shahrammy131@gmail.com`
- **Access Control**: Email whitelist in backend (`ADMIN_EMAILS` array)
- **Admin Privileges**:
  - Permanent premium status (bypasses trial/payment)
  - Full CMS access
  - User management capabilities
  - Payment approval/rejection

---

## 💰 Monetization Model

### Free Trial
- **Duration**: 3 days from registration
- **Access**: Full access to all features

### Premium (One-time Payment)
- **Price**: Rs. 500 NPR
- **Payment Methods**: 
  - eSewa QR code
  - Khalti
  - Bank Transfer
- **Process**:
  1. User makes payment using QR code
  2. User uploads receipt screenshot with Gmail ID
  3. Admin reviews and approves/rejects
  4. Upon approval, premium is activated

---

## 🧪 Testing Status

### Backend API Testing (All Passing ✅)
- ✅ GET /api/subjects - Returns 9 subjects
- ✅ GET /api/questions - Returns questions with filtering
- ✅ GET /api/flashcards/due/{user_id} - SRS retrieval
- ✅ POST /api/flashcards/review - SM-2 algorithm
- ✅ POST /api/mock-test/start - 50 questions
- ✅ POST /api/mock-test/submit - Score calculation
- ✅ POST /api/quiz/start - 20 questions
- ✅ POST /api/quiz/answer - Instant feedback
- ✅ GET /api/stats/{user_id} - User statistics
- ✅ GET /api/subscription/status/{user_id} - Subscription check
- ✅ POST /api/subscription/upload-receipt - Receipt upload
- ✅ All admin endpoints - Verified with curl

---

## 🚀 Running the Application

### Backend
```bash
cd /app/backend
pip install -r requirements.txt
uvicorn server:app --host 0.0.0.0 --port 8001
```

### Frontend
```bash
cd /app/frontend
yarn install
npx expo start
```

### Environment Variables

**Backend (.env)**
```
MONGO_URL=<mongodb_connection_string>
DB_NAME=test_database
```

**Frontend (.env)**
```
EXPO_PUBLIC_BACKEND_URL=<api_base_url>
EXPO_PACKAGER_PROXY_URL=<proxy_url>
EXPO_PACKAGER_HOSTNAME=<hostname>
```

---

## 📋 Known Issues & Pending Work

### Current Issues
1. **Admin CMS Frontend State**: Changes made in admin panel may require manual refresh
2. **Logout**: May require page reload on some platforms

### Future Enhancements
- Email notifications for payment events
- Password reset flow (if email/password auth added)
- Account deletion option
- Progress reset per subject
- File picker for TXT/JSON imports in admin

---

## 📞 Support

For technical issues or feature requests, contact the development team.

**Last Updated**: June 2025
