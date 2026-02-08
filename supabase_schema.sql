-- =============================================
-- LokSewa Flashcards - Supabase Database Schema
-- Run this in your Supabase SQL Editor
-- =============================================

-- Enable UUID extension (if not already enabled)
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ==================== USERS TABLE ====================
CREATE TABLE IF NOT EXISTS users (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id TEXT UNIQUE NOT NULL,
    email TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    picture TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    subscription_status TEXT DEFAULT 'free_trial',
    trial_end_date TIMESTAMPTZ,
    premium_activated_at TIMESTAMPTZ,
    premium_activated_by TEXT,
    supabase_user_id TEXT UNIQUE
);

-- ==================== USER SESSIONS TABLE ====================
CREATE TABLE IF NOT EXISTS user_sessions (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    session_token TEXT UNIQUE NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==================== USER STATS TABLE ====================
CREATE TABLE IF NOT EXISTS user_stats (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id TEXT UNIQUE NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    total_cards_reviewed INTEGER DEFAULT 0,
    cards_mastered INTEGER DEFAULT 0,
    current_streak INTEGER DEFAULT 0,
    longest_streak INTEGER DEFAULT 0,
    last_study_date TIMESTAMPTZ,
    mock_tests_completed INTEGER DEFAULT 0,
    quizzes_completed INTEGER DEFAULT 0,
    total_study_time INTEGER DEFAULT 0,
    subject_progress JSONB DEFAULT '{}'::jsonb
);

-- ==================== SUBJECTS TABLE ====================
CREATE TABLE IF NOT EXISTS subjects (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    nepali_name TEXT NOT NULL,
    marks INTEGER NOT NULL,
    subtopics TEXT[] DEFAULT '{}',
    icon TEXT,
    color TEXT,
    total_questions INTEGER DEFAULT 0
);

-- ==================== QUESTIONS TABLE ====================
CREATE TABLE IF NOT EXISTS questions (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    subject_id TEXT NOT NULL,
    subtopic TEXT,
    question_text TEXT NOT NULL,
    options TEXT[] NOT NULL,
    correct_answer INTEGER NOT NULL,
    explanation TEXT,
    difficulty TEXT DEFAULT 'medium',
    mock_test_set_id TEXT,
    created_by TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_by TEXT,
    updated_at TIMESTAMPTZ
);

-- ==================== FLASHCARD PROGRESS TABLE ====================
CREATE TABLE IF NOT EXISTS flashcard_progress (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    question_id UUID NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    subject_id TEXT NOT NULL,
    ease_factor FLOAT DEFAULT 2.5,
    interval INTEGER DEFAULT 1,
    repetitions INTEGER DEFAULT 0,
    next_review TIMESTAMPTZ DEFAULT NOW(),
    last_reviewed TIMESTAMPTZ,
    times_reviewed INTEGER DEFAULT 0,
    correct_count INTEGER DEFAULT 0,
    UNIQUE(user_id, question_id)
);

-- ==================== MOCK TESTS TABLE ====================
CREATE TABLE IF NOT EXISTS mock_tests (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    test_number INTEGER NOT NULL,
    questions TEXT[] DEFAULT '{}',
    answers JSONB DEFAULT '{}'::jsonb,
    score INTEGER DEFAULT 0,
    total_marks INTEGER DEFAULT 100,
    time_taken INTEGER DEFAULT 0,
    completed BOOLEAN DEFAULT FALSE,
    started_at TIMESTAMPTZ DEFAULT NOW(),
    completed_at TIMESTAMPTZ
);

-- ==================== MOCK TEST SETS TABLE ====================
CREATE TABLE IF NOT EXISTS mock_test_sets (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    name TEXT NOT NULL,
    subject_id TEXT,
    question_ids TEXT[] DEFAULT '{}',
    question_count INTEGER DEFAULT 0,
    created_by TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==================== QUIZZES TABLE ====================
CREATE TABLE IF NOT EXISTS quizzes (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    quiz_number INTEGER NOT NULL,
    questions TEXT[] DEFAULT '{}',
    answers JSONB DEFAULT '{}'::jsonb,
    correct_count INTEGER DEFAULT 0,
    total_questions INTEGER DEFAULT 20,
    completed BOOLEAN DEFAULT FALSE,
    started_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==================== PAYMENT RECEIPTS TABLE ====================
CREATE TABLE IF NOT EXISTS payment_receipts (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    receipt_image TEXT NOT NULL,
    remarks TEXT,
    status TEXT DEFAULT 'pending',
    submitted_at TIMESTAMPTZ DEFAULT NOW(),
    reviewed_at TIMESTAMPTZ,
    reviewed_by TEXT,
    rejection_reason TEXT
);

-- ==================== INDEXES ====================
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_user_id ON users(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_token ON user_sessions(session_token);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON user_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_questions_subject ON questions(subject_id);
CREATE INDEX IF NOT EXISTS idx_flashcard_user ON flashcard_progress(user_id);
CREATE INDEX IF NOT EXISTS idx_flashcard_next_review ON flashcard_progress(next_review);
CREATE INDEX IF NOT EXISTS idx_mock_tests_user ON mock_tests(user_id);
CREATE INDEX IF NOT EXISTS idx_quizzes_user ON quizzes(user_id);
CREATE INDEX IF NOT EXISTS idx_receipts_user ON payment_receipts(user_id);
CREATE INDEX IF NOT EXISTS idx_receipts_status ON payment_receipts(status);

-- ==================== ROW LEVEL SECURITY (Optional) ====================
-- Enable RLS on tables
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE flashcard_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE mock_tests ENABLE ROW LEVEL SECURITY;
ALTER TABLE mock_test_sets ENABLE ROW LEVEL SECURITY;
ALTER TABLE quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE subjects ENABLE ROW LEVEL SECURITY;

-- Allow public access for now (you can restrict this later)
CREATE POLICY "Allow all" ON users FOR ALL USING (true);
CREATE POLICY "Allow all" ON user_sessions FOR ALL USING (true);
CREATE POLICY "Allow all" ON user_stats FOR ALL USING (true);
CREATE POLICY "Allow all" ON questions FOR ALL USING (true);
CREATE POLICY "Allow all" ON flashcard_progress FOR ALL USING (true);
CREATE POLICY "Allow all" ON mock_tests FOR ALL USING (true);
CREATE POLICY "Allow all" ON mock_test_sets FOR ALL USING (true);
CREATE POLICY "Allow all" ON quizzes FOR ALL USING (true);
CREATE POLICY "Allow all" ON payment_receipts FOR ALL USING (true);
CREATE POLICY "Allow all" ON subjects FOR ALL USING (true);

-- ==================== INSERT DEFAULT SUBJECTS ====================
INSERT INTO subjects (id, name, nepali_name, marks, subtopics, icon, color) VALUES
    ('geo-env', 'Geography, Environment and Population', 'भूगोल, वातावरण र जनसंख्या', 10, ARRAY['World Geography', 'Geography of Nepal', 'Environment & Biodiversity'], 'globe', '#4CAF50'),
    ('history-culture', 'History and Culture', 'इतिहास र संस्कृति', 10, ARRAY['World History', 'Nepal History', 'Social & Cultural Aspects'], 'book', '#9C27B0'),
    ('economics', 'Economic Aspects and Development', 'आर्थिक पक्ष र विकास', 10, ARRAY['Economic Indicators', 'Sectors Development', 'Planned Development'], 'trending-up', '#FF9800'),
    ('governance', 'Governance and Constitution', 'शासन र संविधान', 10, ARRAY['Law Sources', 'Constitutional Development', 'Federal System'], 'shield', '#2196F3'),
    ('international', 'International Affairs and Organizations', 'अन्तर्राष्ट्रिय मामिला र संस्थाहरू', 10, ARRAY['Nepal''s Foreign Relations', 'United Nations', 'Regional Organizations'], 'globe-2', '#00BCD4'),
    ('science-tech', 'Science, Technology & Public Health', 'विज्ञान, प्रविधि र सार्वजनिक स्वास्थ्य', 10, ARRAY['Scientific Measurements', 'Inventions & ICT', 'Public Health'], 'cpu', '#E91E63'),
    ('office-mgmt', 'Office and Public Management', 'कार्यालय र सार्वजनिक व्यवस्थापन', 10, ARRAY['Office Functions', 'Communication & Procedures', 'Public Service'], 'briefcase', '#795548'),
    ('mathematics', 'Applied Mathematics', 'व्यावहारिक गणित', 10, ARRAY['Basic Operations', 'Percentage & Ratio', 'Interest & Probability'], 'calculator', '#607D8B'),
    ('public-enterprise', 'Knowledge about Public Enterprises', 'सार्वजनिक संस्थान सम्बन्धी ज्ञान', 20, ARRAY['Concept & Development', 'Corporate Governance', 'Financial Management'], 'building', '#FF5722'),
    ('language', 'Language Competence', 'भाषा दक्षता', 10, ARRAY['Grammar & Vocabulary', 'Reading Comprehension', 'Writing Skills', 'Nepali Language'], 'message-circle', '#3F51B5')
ON CONFLICT (id) DO NOTHING;

-- ==================== DONE ====================
-- Tables created successfully!

-- ==================== ADDITIONAL ALTER FOR EXISTING TABLES ====================
-- If the users table already exists and needs the supabase_user_id column:
-- ALTER TABLE users ADD COLUMN IF NOT EXISTS supabase_user_id TEXT UNIQUE;
