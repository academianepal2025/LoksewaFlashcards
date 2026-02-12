from fastapi import FastAPI, APIRouter, HTTPException, Request, Response, Depends, Cookie
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import base64
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timedelta, timezone
import random
import httpx

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
MONGO_URL = os.environ.get('MONGO_URL', 'mongodb://localhost:27017')
DB_NAME = os.environ.get('DB_NAME', 'loksewa_flashcards')

client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI()
api_router = APIRouter(prefix="/api")

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ==================== SUBSCRIPTION MODELS ====================

class SubscriptionStatus:
    FREE_TRIAL = "free_trial"
    TRIAL_EXPIRED = "trial_expired"
    PAYMENT_PENDING = "payment_pending"
    PREMIUM = "premium"

FREE_TRIAL_DAYS = 3
PREMIUM_PRICE = 500  # Rs. 500

# Admin email whitelist
ADMIN_EMAILS = ["shahrammy131@gmail.com"]

def is_admin_email(email: str) -> bool:
    """Check if email is an admin email"""
    return email in ADMIN_EMAILS

# ==================== PYDANTIC MODELS ====================

class User(BaseModel):
    user_id: str
    email: str
    name: str
    picture: Optional[str] = None
    created_at: Optional[str] = None
    subscription_status: str = SubscriptionStatus.FREE_TRIAL
    trial_end_date: Optional[str] = None
    premium_activated_at: Optional[str] = None

class SessionDataResponse(BaseModel):
    id: str
    email: str
    name: str
    picture: Optional[str] = None
    session_token: str

class SessionRequest(BaseModel):
    session_id: str

class ReviewInput(BaseModel):
    user_id: str
    question_id: str
    quality: int

class ReceiptUploadRequest(BaseModel):
    receipt_image: str
    remarks: str

class QuestionInput(BaseModel):
    subject_id: str
    subtopic: str
    question: str
    options: List[str]
    correct_answer: int
    explanation: str
    difficulty: str = "medium"

class BulkQuestionsInput(BaseModel):
    questions: List[QuestionInput]

class MockTestSetInput(BaseModel):
    test_name: str
    subject_id: Optional[str] = None
    questions: List[QuestionInput]

# ==================== SAMPLE DATA ====================

SUBJECTS_DATA = [
    {"id": "geo-env", "name": "Geography, Environment and Population", "nepali_name": "भूगोल, वातावरण र जनसंख्या", "marks": 10, "subtopics": ["World Geography", "Geography of Nepal", "Environment & Biodiversity"], "icon": "globe", "color": "#4CAF50"},
    {"id": "history-culture", "name": "History and Culture", "nepali_name": "इतिहास र संस्कृति", "marks": 10, "subtopics": ["World History", "Nepal History", "Social & Cultural Aspects"], "icon": "book", "color": "#9C27B0"},
    {"id": "economics", "name": "Economic Aspects and Development", "nepali_name": "आर्थिक पक्ष र विकास", "marks": 10, "subtopics": ["Economic Indicators", "Sectors Development", "Planned Development"], "icon": "trending-up", "color": "#FF9800"},
    {"id": "governance", "name": "Governance and Constitution", "nepali_name": "शासन र संविधान", "marks": 10, "subtopics": ["Law Sources", "Constitutional Development", "Federal System"], "icon": "shield", "color": "#2196F3"},
    {"id": "international", "name": "International Affairs and Organizations", "nepali_name": "अन्तर्राष्ट्रिय मामिला र संस्थाहरू", "marks": 10, "subtopics": ["Nepal's Foreign Relations", "United Nations", "Regional Organizations"], "icon": "globe-2", "color": "#00BCD4"},
    {"id": "science-tech", "name": "Science, Technology & Public Health", "nepali_name": "विज्ञान, प्रविधि र सार्वजनिक स्वास्थ्य", "marks": 10, "subtopics": ["Scientific Measurements", "Inventions & ICT", "Public Health"], "icon": "cpu", "color": "#E91E63"},
    {"id": "office-mgmt", "name": "Office and Public Management", "nepali_name": "कार्यालय र सार्वजनिक व्यवस्थापन", "marks": 10, "subtopics": ["Office Functions", "Communication & Procedures", "Public Service"], "icon": "briefcase", "color": "#795548"},
    {"id": "mathematics", "name": "Applied Mathematics", "nepali_name": "व्यावहारिक गणित", "marks": 10, "subtopics": ["Basic Operations", "Percentage & Ratio", "Interest & Probability"], "icon": "calculator", "color": "#607D8B"},
    {"id": "public-enterprise", "name": "Knowledge about Public Enterprises", "nepali_name": "सार्वजनिक संस्थान सम्बन्धी ज्ञान", "marks": 20, "subtopics": ["Concept & Development", "Corporate Governance", "Financial Management"], "icon": "building", "color": "#FF5722"},
    {"id": "language", "name": "Language Competence", "nepali_name": "भाषा दक्षता", "marks": 10, "subtopics": ["Grammar & Vocabulary", "Reading Comprehension", "Writing Skills", "Nepali Language"], "icon": "message-circle", "color": "#3F51B5"}
]

SAMPLE_QUESTIONS = [
    {"subject_id": "geo-env", "subtopic": "World Geography", "question_text": "Which is the largest continent by area?", "options": ["Africa", "Asia", "North America", "Europe"], "correct_answer": 1, "explanation": "Asia is the largest continent covering about 30% of Earth's total land area.", "difficulty": "easy"},
    {"subject_id": "geo-env", "subtopic": "World Geography", "question_text": "Which ocean is the deepest?", "options": ["Atlantic Ocean", "Indian Ocean", "Pacific Ocean", "Arctic Ocean"], "correct_answer": 2, "explanation": "The Pacific Ocean is the deepest ocean with the Mariana Trench being its deepest point.", "difficulty": "easy"},
    {"subject_id": "geo-env", "subtopic": "Geography of Nepal", "question_text": "What is the total area of Nepal?", "options": ["147,181 sq km", "156,516 sq km", "140,800 sq km", "165,000 sq km"], "correct_answer": 0, "explanation": "Nepal covers an area of 147,181 square kilometers.", "difficulty": "medium"},
    {"subject_id": "geo-env", "subtopic": "Geography of Nepal", "question_text": "Which river is the longest in Nepal?", "options": ["Koshi", "Gandaki", "Karnali", "Bagmati"], "correct_answer": 2, "explanation": "Karnali is the longest river in Nepal at 507 km.", "difficulty": "medium"},
    {"subject_id": "geo-env", "subtopic": "Environment & Biodiversity", "question_text": "What percentage of Nepal is covered by forests?", "options": ["29.6%", "39.6%", "44.74%", "25.4%"], "correct_answer": 2, "explanation": "About 44.74% of Nepal's total area is covered by forests.", "difficulty": "medium"},
    {"subject_id": "history-culture", "subtopic": "World History", "question_text": "When did World War II end?", "options": ["1943", "1944", "1945", "1946"], "correct_answer": 2, "explanation": "World War II ended in 1945 with the surrender of Japan.", "difficulty": "easy"},
    {"subject_id": "history-culture", "subtopic": "Nepal History", "question_text": "Who unified Nepal?", "options": ["Prithvi Narayan Shah", "Jung Bahadur Rana", "Tribhuvan Shah", "Mahendra Shah"], "correct_answer": 0, "explanation": "King Prithvi Narayan Shah unified Nepal in 1768.", "difficulty": "easy"},
    {"subject_id": "history-culture", "subtopic": "Nepal History", "question_text": "When did the Rana regime end in Nepal?", "options": ["1950", "1951", "1952", "1960"], "correct_answer": 1, "explanation": "The Rana regime ended in 1951 after the revolution.", "difficulty": "medium"},
    {"subject_id": "history-culture", "subtopic": "Social & Cultural Aspects", "question_text": "How many ethnic groups are officially recognized in Nepal?", "options": ["59", "125", "100", "75"], "correct_answer": 1, "explanation": "Nepal officially recognizes 125 ethnic groups.", "difficulty": "medium"},
    {"subject_id": "history-culture", "subtopic": "Social & Cultural Aspects", "question_text": "What is the national flower of Nepal?", "options": ["Rose", "Lotus", "Rhododendron", "Jasmine"], "correct_answer": 2, "explanation": "Rhododendron (Lali Gurans) is the national flower of Nepal.", "difficulty": "easy"},
    {"subject_id": "economics", "subtopic": "Economic Indicators", "question_text": "What is Nepal's main source of foreign exchange earnings?", "options": ["Tourism", "Remittance", "Exports", "Foreign Aid"], "correct_answer": 1, "explanation": "Remittance is Nepal's largest source of foreign exchange.", "difficulty": "easy"},
    {"subject_id": "economics", "subtopic": "Economic Indicators", "question_text": "Which sector contributes most to Nepal's GDP?", "options": ["Agriculture", "Service", "Industry", "Mining"], "correct_answer": 1, "explanation": "The service sector contributes the most to Nepal's GDP.", "difficulty": "medium"},
    {"subject_id": "economics", "subtopic": "Sectors Development", "question_text": "What is the main export of Nepal?", "options": ["Carpets", "Tea", "Readymade garments", "Handicrafts"], "correct_answer": 0, "explanation": "Carpets remain one of Nepal's main export items.", "difficulty": "medium"},
    {"subject_id": "economics", "subtopic": "Planned Development", "question_text": "When was the first Five Year Plan started in Nepal?", "options": ["1950", "1956", "1960", "1965"], "correct_answer": 1, "explanation": "Nepal's first Five Year Plan started in 1956.", "difficulty": "medium"},
    {"subject_id": "governance", "subtopic": "Law Sources", "question_text": "What is the supreme law of Nepal?", "options": ["Civil Code", "Constitution", "Criminal Code", "Parliamentary Act"], "correct_answer": 1, "explanation": "The Constitution of Nepal 2072 is the supreme law.", "difficulty": "easy"},
    {"subject_id": "governance", "subtopic": "Constitutional Development", "question_text": "When was the current Constitution of Nepal promulgated?", "options": ["2063 BS", "2072 BS", "2070 BS", "2075 BS"], "correct_answer": 1, "explanation": "The current constitution was promulgated on Ashwin 3, 2072 BS.", "difficulty": "easy"},
    {"subject_id": "governance", "subtopic": "Federal System", "question_text": "How many provinces does Nepal have?", "options": ["5", "6", "7", "8"], "correct_answer": 2, "explanation": "Nepal has 7 provinces under the federal system.", "difficulty": "easy"},
    {"subject_id": "governance", "subtopic": "Federal System", "question_text": "How many local levels are there in Nepal?", "options": ["753", "750", "760", "745"], "correct_answer": 0, "explanation": "Nepal has 753 local levels including municipalities and rural municipalities.", "difficulty": "medium"},
    {"subject_id": "international", "subtopic": "Nepal's Foreign Relations", "question_text": "When did Nepal join the United Nations?", "options": ["1950", "1955", "1960", "1965"], "correct_answer": 1, "explanation": "Nepal became a member of the UN on December 14, 1955.", "difficulty": "medium"},
    {"subject_id": "international", "subtopic": "United Nations", "question_text": "Where is the UN headquarters located?", "options": ["Geneva", "New York", "Vienna", "Paris"], "correct_answer": 1, "explanation": "The UN headquarters is located in New York City.", "difficulty": "easy"},
    {"subject_id": "international", "subtopic": "Regional Organizations", "question_text": "When was SAARC established?", "options": ["1980", "1985", "1990", "1995"], "correct_answer": 1, "explanation": "SAARC was established in 1985 in Dhaka, Bangladesh.", "difficulty": "medium"},
    {"subject_id": "international", "subtopic": "Regional Organizations", "question_text": "How many member countries does SAARC have?", "options": ["6", "7", "8", "9"], "correct_answer": 2, "explanation": "SAARC has 8 member countries.", "difficulty": "easy"},
    {"subject_id": "science-tech", "subtopic": "Scientific Measurements", "question_text": "What is the SI unit of electric current?", "options": ["Volt", "Ohm", "Ampere", "Watt"], "correct_answer": 2, "explanation": "Ampere (A) is the SI unit of electric current.", "difficulty": "easy"},
    {"subject_id": "science-tech", "subtopic": "Inventions & ICT", "question_text": "Who invented the telephone?", "options": ["Thomas Edison", "Alexander Graham Bell", "Nikola Tesla", "Michael Faraday"], "correct_answer": 1, "explanation": "Alexander Graham Bell invented the telephone in 1876.", "difficulty": "easy"},
    {"subject_id": "science-tech", "subtopic": "Public Health", "question_text": "Which vitamin deficiency causes scurvy?", "options": ["Vitamin A", "Vitamin B", "Vitamin C", "Vitamin D"], "correct_answer": 2, "explanation": "Scurvy is caused by Vitamin C deficiency.", "difficulty": "easy"},
    {"subject_id": "science-tech", "subtopic": "Public Health", "question_text": "What is the full form of AIDS?", "options": ["Acquired Immune Deficiency Syndrome", "Auto Immune Disease Syndrome", "Acquired Infection Disease Syndrome", "Auto Immune Deficiency Syndrome"], "correct_answer": 0, "explanation": "AIDS stands for Acquired Immune Deficiency Syndrome.", "difficulty": "easy"},
    {"subject_id": "office-mgmt", "subtopic": "Office Functions", "question_text": "What is the primary function of an office?", "options": ["Manufacturing", "Record keeping", "Selling", "Transportation"], "correct_answer": 1, "explanation": "Record keeping and information management is a primary office function.", "difficulty": "easy"},
    {"subject_id": "office-mgmt", "subtopic": "Communication & Procedures", "question_text": "What is Tippani in office management?", "options": ["Letter", "Memo/Note", "Report", "Invoice"], "correct_answer": 1, "explanation": "Tippani is a memo or noting system used in government offices.", "difficulty": "medium"},
    {"subject_id": "office-mgmt", "subtopic": "Public Service", "question_text": "What is e-governance?", "options": ["Electronic government", "Economic governance", "Environmental governance", "Educational governance"], "correct_answer": 0, "explanation": "E-governance refers to electronic government service delivery.", "difficulty": "easy"},
    {"subject_id": "mathematics", "subtopic": "Basic Operations", "question_text": "What is 25% of 400?", "options": ["80", "100", "120", "150"], "correct_answer": 1, "explanation": "25% of 400 = 0.25 × 400 = 100", "difficulty": "easy"},
    {"subject_id": "mathematics", "subtopic": "Percentage & Ratio", "question_text": "If A:B = 2:3 and B:C = 4:5, then A:C = ?", "options": ["8:15", "2:5", "6:5", "4:15"], "correct_answer": 0, "explanation": "A:B = 2:3, B:C = 4:5. A:B:C = 8:12:15, so A:C = 8:15", "difficulty": "medium"},
    {"subject_id": "mathematics", "subtopic": "Interest & Probability", "question_text": "Simple interest on Rs. 1000 at 10% for 2 years is?", "options": ["Rs. 100", "Rs. 150", "Rs. 200", "Rs. 250"], "correct_answer": 2, "explanation": "SI = PRT/100 = 1000×10×2/100 = Rs. 200", "difficulty": "easy"},
    {"subject_id": "mathematics", "subtopic": "Interest & Probability", "question_text": "A coin is tossed. What is the probability of getting heads?", "options": ["1/4", "1/2", "3/4", "1"], "correct_answer": 1, "explanation": "Probability of heads in a fair coin = 1/2", "difficulty": "easy"},
    {"subject_id": "public-enterprise", "subtopic": "Concept & Development", "question_text": "What is a public enterprise?", "options": ["Private company", "Government-owned business entity", "NGO", "Cooperative"], "correct_answer": 1, "explanation": "A public enterprise is a business entity owned by the government.", "difficulty": "easy"},
    {"subject_id": "public-enterprise", "subtopic": "Concept & Development", "question_text": "Which is an example of a public enterprise in Nepal?", "options": ["Ncell", "Nepal Telecom", "Worldlink", "Vianet"], "correct_answer": 1, "explanation": "Nepal Telecom is a government-owned public enterprise.", "difficulty": "easy"},
    {"subject_id": "public-enterprise", "subtopic": "Corporate Governance", "question_text": "What is CSR?", "options": ["Corporate Social Responsibility", "Company Service Record", "Central Service Regulation", "Corporate Standard Rate"], "correct_answer": 0, "explanation": "CSR stands for Corporate Social Responsibility.", "difficulty": "easy"},
    {"subject_id": "public-enterprise", "subtopic": "Financial Management", "question_text": "What is the central bank of Nepal?", "options": ["Nepal Bank Limited", "Rastriya Banijya Bank", "Nepal Rastra Bank", "Agricultural Development Bank"], "correct_answer": 2, "explanation": "Nepal Rastra Bank is the central bank of Nepal.", "difficulty": "easy"},
    {"subject_id": "public-enterprise", "subtopic": "Financial Management", "question_text": "Which body regulates the stock market in Nepal?", "options": ["Nepal Rastra Bank", "SEBON", "Ministry of Finance", "Nepal Insurance Authority"], "correct_answer": 1, "explanation": "Securities Board of Nepal (SEBON) regulates the stock market.", "difficulty": "medium"},
    # Language Competence Questions
    {"subject_id": "language", "subtopic": "Grammar & Vocabulary", "question_text": "Which of the following is the correct plural form of 'child'?", "options": ["Childs", "Children", "Childrens", "Childer"], "correct_answer": 1, "explanation": "The correct plural of 'child' is 'children' (irregular plural).", "difficulty": "easy"},
    {"subject_id": "language", "subtopic": "Grammar & Vocabulary", "question_text": "Choose the correct sentence:", "options": ["He go to school daily", "He goes to school daily", "He going to school daily", "He gone to school daily"], "correct_answer": 1, "explanation": "With third person singular (he/she/it), we use 'goes' in simple present tense.", "difficulty": "easy"},
    {"subject_id": "language", "subtopic": "Grammar & Vocabulary", "question_text": "What is the antonym of 'transparent'?", "options": ["Clear", "Opaque", "Visible", "Bright"], "correct_answer": 1, "explanation": "Opaque means not able to be seen through; not transparent.", "difficulty": "medium"},
    {"subject_id": "language", "subtopic": "Reading Comprehension", "question_text": "What does 'comprehension' mean?", "options": ["Speaking ability", "Writing skill", "Understanding", "Reading speed"], "correct_answer": 2, "explanation": "Comprehension refers to the ability to understand something.", "difficulty": "easy"},
    {"subject_id": "language", "subtopic": "Nepali Language", "question_text": "'नेपाल' शब्दको बहुवचन के हो?", "options": ["नेपालहरू", "नेपाल", "नेपालीहरू", "नेपालका"], "correct_answer": 1, "explanation": "देशको नाम बहुवचनमा परिवर्तन हुँदैन।", "difficulty": "medium"},
    {"subject_id": "language", "subtopic": "Grammar & Vocabulary", "question_text": "Which word is a synonym for 'happy'?", "options": ["Sad", "Joyful", "Angry", "Tired"], "correct_answer": 1, "explanation": "Joyful means feeling or expressing great happiness.", "difficulty": "easy"},
    {"subject_id": "language", "subtopic": "Writing Skills", "question_text": "Which punctuation mark is used at the end of a question?", "options": ["Period (.)", "Comma (,)", "Question mark (?)", "Exclamation mark (!)"], "correct_answer": 2, "explanation": "A question mark (?) is used at the end of interrogative sentences.", "difficulty": "easy"},
    {"subject_id": "language", "subtopic": "Nepali Language", "question_text": "'सूर्य' को पर्यायवाची शब्द के हो?", "options": ["चन्द्र", "भानु", "तारा", "आकाश"], "correct_answer": 1, "explanation": "भानु सूर्यको पर्यायवाची शब्द हो।", "difficulty": "medium"},
]

# ==================== HELPER FUNCTIONS ====================

def calculate_trial_end_date(created_at: str) -> str:
    """Calculate trial end date (3 days from signup)"""
    if isinstance(created_at, str):
        created = datetime.fromisoformat(created_at.replace('Z', '+00:00'))
    else:
        created = created_at
    return (created + timedelta(days=FREE_TRIAL_DAYS)).isoformat()

def get_subscription_status_dict(user_doc: dict) -> dict:
    """Get current subscription status for a user"""
    now = datetime.now(timezone.utc)
    
    user_email = user_doc.get("email", "")
    if is_admin_email(user_email):
        return {
            "status": SubscriptionStatus.PREMIUM,
            "has_access": True,
            "trial_end_date": None,
            "days_remaining": None,
            "premium_price": PREMIUM_PRICE,
            "is_admin": True
        }
    
    status = user_doc.get("subscription_status", SubscriptionStatus.FREE_TRIAL)
    created_at = user_doc.get("created_at", now.isoformat())
    
    if isinstance(created_at, str):
        created_at = datetime.fromisoformat(created_at.replace('Z', '+00:00'))
    
    trial_end_str = user_doc.get("trial_end_date")
    if trial_end_str:
        if isinstance(trial_end_str, str):
            trial_end = datetime.fromisoformat(trial_end_str.replace('Z', '+00:00'))
        else:
            trial_end = trial_end_str
    else:
        trial_end = created_at + timedelta(days=FREE_TRIAL_DAYS)
    
    if trial_end.tzinfo is None:
        trial_end = trial_end.replace(tzinfo=timezone.utc)
    
    if status == SubscriptionStatus.PREMIUM:
        return {
            "status": SubscriptionStatus.PREMIUM,
            "has_access": True,
            "trial_end_date": None,
            "days_remaining": None,
            "premium_price": PREMIUM_PRICE
        }
    
    if status == SubscriptionStatus.PAYMENT_PENDING:
        return {
            "status": SubscriptionStatus.PAYMENT_PENDING,
            "has_access": False,
            "trial_end_date": trial_end.isoformat(),
            "days_remaining": 0,
            "premium_price": PREMIUM_PRICE
        }
    
    if now < trial_end:
        days_remaining = (trial_end - now).days
        return {
            "status": SubscriptionStatus.FREE_TRIAL,
            "has_access": True,
            "trial_end_date": trial_end.isoformat(),
            "days_remaining": max(0, days_remaining),
            "premium_price": PREMIUM_PRICE
        }
    else:
        return {
            "status": SubscriptionStatus.TRIAL_EXPIRED,
            "has_access": False,
            "trial_end_date": trial_end.isoformat(),
            "days_remaining": 0,
            "premium_price": PREMIUM_PRICE
        }

async def get_current_user(request: Request, session_token: Optional[str] = Cookie(None)) -> Optional[dict]:
    """Get current user from session token"""
    token = session_token
    
    if not token:
        auth_header = request.headers.get("Authorization")
        if auth_header and auth_header.startswith("Bearer "):
            token = auth_header[7:]
    
    if not token:
        return None
    
    try:
        session = await db.user_sessions.find_one({"session_token": token})
        if not session:
            return None
        
        expires_at = session.get("expires_at")
        if isinstance(expires_at, str):
            expires_at = datetime.fromisoformat(expires_at.replace('Z', '+00:00'))
        
        if expires_at < datetime.now(timezone.utc):
            return None
        
        user = await db.users.find_one({"user_id": session["user_id"]})
        return user
    except Exception as e:
        logger.error(f"Error getting current user: {e}")
        return None

async def require_auth(request: Request, session_token: Optional[str] = Cookie(None)) -> dict:
    """Require authentication"""
    user = await get_current_user(request, session_token)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return user

# ==================== API ENDPOINTS ====================

@api_router.get("/")
async def root():
    return {"message": "LokSewa Flashcards API", "version": "2.0", "database": "MongoDB"}

# ==================== AUTH ENDPOINTS ====================

@api_router.post("/auth/session")
async def exchange_session(request: SessionRequest, response: Response):
    """Exchange session_id for session_token after Google OAuth via Emergent"""
    try:
        async with httpx.AsyncClient() as client_http:
            resp = await client_http.get(
                "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
                headers={"X-Session-ID": request.session_id},
                timeout=30.0
            )
            
            if resp.status_code != 200:
                raise HTTPException(status_code=401, detail="Invalid session")
            
            user_data = resp.json()
            session_data = SessionDataResponse(**user_data)
            
            user_id = f"user_{uuid.uuid4().hex[:12]}"
            now = datetime.now(timezone.utc)
            
            # Check if user exists
            existing = await db.users.find_one({"email": session_data.email})
            
            if existing:
                user_id = existing["user_id"]
            else:
                trial_end = (now + timedelta(days=FREE_TRIAL_DAYS)).isoformat()
                new_user = {
                    "user_id": user_id,
                    "email": session_data.email,
                    "name": session_data.name,
                    "picture": session_data.picture,
                    "created_at": now.isoformat(),
                    "subscription_status": SubscriptionStatus.FREE_TRIAL,
                    "trial_end_date": trial_end,
                    "premium_activated_at": None
                }
                await db.users.insert_one(new_user)
                
                # Initialize user stats
                user_stats = {
                    "id": str(uuid.uuid4()),
                    "user_id": user_id,
                    "total_cards_reviewed": 0,
                    "cards_mastered": 0,
                    "current_streak": 0,
                    "longest_streak": 0,
                    "last_study_date": None,
                    "mock_tests_completed": 0,
                    "quizzes_completed": 0,
                    "total_study_time": 0,
                    "subject_progress": {}
                }
                await db.user_stats.insert_one(user_stats)
            
            # Create session
            expires_at = (now + timedelta(days=7)).isoformat()
            session = {
                "id": str(uuid.uuid4()),
                "user_id": user_id,
                "session_token": session_data.session_token,
                "expires_at": expires_at,
                "created_at": now.isoformat()
            }
            
            # Delete old sessions
            await db.user_sessions.delete_many({"user_id": user_id})
            await db.user_sessions.insert_one(session)
            
            response.set_cookie(
                key="session_token",
                value=session_data.session_token,
                httponly=True,
                secure=True,
                samesite="none",
                max_age=7 * 24 * 60 * 60,
                path="/"
            )
            
            user_doc = await db.users.find_one({"user_id": user_id})
            if user_doc:
                user_doc.pop("_id", None)
            
            return {
                "user": user_doc,
                "session_token": session_data.session_token
            }
            
    except httpx.RequestError as e:
        logger.error(f"Auth request failed: {e}")
        raise HTTPException(status_code=500, detail="Authentication service unavailable")

@api_router.get("/auth/me")
async def get_me(request: Request, session_token: Optional[str] = Cookie(None)):
    """Get current authenticated user"""
    user = await get_current_user(request, session_token)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    user.pop("_id", None)
    return user

@api_router.get("/auth/check")
async def check_auth(request: Request, session_token: Optional[str] = Cookie(None)):
    """Check if user is authenticated"""
    user = await get_current_user(request, session_token)
    if user:
        user.pop("_id", None)
    return {"authenticated": user is not None, "user": user}

@api_router.post("/auth/logout")
async def logout(request: Request, response: Response, session_token: Optional[str] = Cookie(None)):
    """Logout user and clear session"""
    token = session_token
    if not token:
        auth_header = request.headers.get("Authorization")
        if auth_header and auth_header.startswith("Bearer "):
            token = auth_header[7:]
    
    if token:
        await db.user_sessions.delete_many({"session_token": token})
    
    response.delete_cookie(key="session_token", path="/")
    return {"success": True}

# ==================== SUBSCRIPTION ENDPOINTS ====================

@api_router.get("/subscription/status/{user_id}")
async def get_subscription_status_endpoint(user_id: str):
    """Get subscription status for a user"""
    user = await db.users.find_one({"user_id": user_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    return get_subscription_status_dict(user)

@api_router.get("/subscription/payment-info")
async def get_payment_info():
    """Get payment information"""
    return {
        "price": PREMIUM_PRICE,
        "currency": "NPR",
        "payment_methods": ["eSewa", "Khalti", "Bank Transfer"],
        "instructions": [
            f"1. Pay Rs. {PREMIUM_PRICE} using any of the payment methods",
            "2. Take a screenshot of the payment receipt",
            "3. Upload the receipt with your Gmail ID as remarks",
            "4. Wait for verification (usually within 24 hours)"
        ]
    }

@api_router.post("/subscription/upload-receipt")
async def upload_payment_receipt(request: Request, receipt_data: ReceiptUploadRequest, session_token: Optional[str] = Cookie(None)):
    """Upload payment receipt for verification"""
    user = await get_current_user(request, session_token)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    # Check for existing pending receipt
    existing = await db.payment_receipts.find_one({"user_id": user["user_id"], "status": "pending"})
    if existing:
        raise HTTPException(status_code=400, detail="You already have a pending payment receipt")
    
    receipt_id = str(uuid.uuid4())
    receipt = {
        "id": receipt_id,
        "user_id": user["user_id"],
        "email": user["email"],
        "receipt_image": receipt_data.receipt_image,
        "remarks": receipt_data.remarks,
        "status": "pending",
        "submitted_at": datetime.now(timezone.utc).isoformat(),
        "reviewed_at": None,
        "reviewed_by": None
    }
    
    await db.payment_receipts.insert_one(receipt)
    await db.users.update_one(
        {"user_id": user["user_id"]},
        {"$set": {"subscription_status": SubscriptionStatus.PAYMENT_PENDING}}
    )
    
    return {"success": True, "message": "Receipt uploaded successfully.", "receipt_id": receipt_id}

@api_router.get("/subscription/receipt-status/{user_id}")
async def get_receipt_status(user_id: str):
    """Get status of user's payment receipt"""
    receipt = await db.payment_receipts.find_one(
        {"user_id": user_id},
        sort=[("submitted_at", -1)]
    )
    
    if not receipt:
        return {"has_receipt": False, "status": None}
    
    return {
        "has_receipt": True,
        "receipt_id": receipt["id"],
        "status": receipt["status"],
        "submitted_at": receipt["submitted_at"],
        "reviewed_at": receipt.get("reviewed_at")
    }

# ==================== SUBJECTS & QUESTIONS ENDPOINTS ====================

@api_router.get("/subjects")
async def get_subjects():
    """Get all subjects"""
    subjects = await db.subjects.find().to_list(100)
    if not subjects:
        # Initialize subjects
        for subj in SUBJECTS_DATA:
            await db.subjects.insert_one(subj.copy())
        return SUBJECTS_DATA
    
    for s in subjects:
        s.pop("_id", None)
    return subjects

@api_router.get("/subjects/{subject_id}")
async def get_subject(subject_id: str):
    """Get subject by ID"""
    subject = await db.subjects.find_one({"id": subject_id})
    if not subject:
        raise HTTPException(status_code=404, detail="Subject not found")
    subject.pop("_id", None)
    return subject

@api_router.get("/questions")
async def get_questions(subject_id: Optional[str] = None, limit: int = 50):
    """Get questions"""
    query = {}
    if subject_id:
        query["subject_id"] = subject_id
    
    questions = await db.questions.find(query).limit(limit).to_list(limit)
    for q in questions:
        q.pop("_id", None)
    return questions

@api_router.get("/questions/{question_id}")
async def get_question(question_id: str):
    """Get question by ID"""
    question = await db.questions.find_one({"id": question_id})
    if not question:
        raise HTTPException(status_code=404, detail="Question not found")
    question.pop("_id", None)
    return question

@api_router.post("/init-questions")
async def init_questions():
    """Initialize sample questions"""
    count = await db.questions.count_documents({})
    if count > 0:
        return {"message": f"Questions already exist: {count}"}
    
    for q in SAMPLE_QUESTIONS:
        question_doc = {
            "id": str(uuid.uuid4()),
            "subject_id": q["subject_id"],
            "subtopic": q["subtopic"],
            "question_text": q["question_text"],
            "options": q["options"],
            "correct_answer": q["correct_answer"],
            "explanation": q["explanation"],
            "difficulty": q["difficulty"],
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.questions.insert_one(question_doc)
    
    return {"message": f"Initialized {len(SAMPLE_QUESTIONS)} questions"}

# ==================== FLASHCARD ENDPOINTS ====================

@api_router.get("/flashcards/due/{user_id}")
async def get_due_flashcards(user_id: str, subject_id: Optional[str] = None, limit: int = 20):
    """Get flashcards due for review"""
    now = datetime.utcnow().isoformat()
    
    query = {"user_id": user_id, "next_review": {"$lte": now}}
    if subject_id:
        query["subject_id"] = subject_id
    
    due_cards = await db.flashcard_progress.find(query).limit(limit).to_list(limit)
    
    if not due_cards:
        # Get existing question IDs for this user
        existing_progress = await db.flashcard_progress.find({"user_id": user_id}).to_list(1000)
        existing_ids = [p["question_id"] for p in existing_progress]
        
        # Get new questions
        q_query = {}
        if subject_id:
            q_query["subject_id"] = subject_id
        
        new_questions = await db.questions.find(q_query).limit(limit).to_list(limit)
        new_questions = [q for q in new_questions if q["id"] not in existing_ids][:limit]
        
        for q in new_questions:
            progress = {
                "id": str(uuid.uuid4()),
                "user_id": user_id,
                "question_id": q["id"],
                "subject_id": q["subject_id"],
                "ease_factor": 2.5,
                "interval": 1,
                "repetitions": 0,
                "next_review": datetime.utcnow().isoformat(),
                "last_reviewed": None,
                "times_reviewed": 0,
                "correct_count": 0
            }
            await db.flashcard_progress.insert_one(progress)
            due_cards.append(progress)
    
    result = []
    for card in due_cards:
        card.pop("_id", None)
        question = await db.questions.find_one({"id": card["question_id"]})
        if question:
            question.pop("_id", None)
            result.append({**card, "question": question})
    
    return result

@api_router.post("/flashcards/review")
async def review_flashcard(review: ReviewInput):
    """Process a flashcard review using SM-2 algorithm"""
    progress = await db.flashcard_progress.find_one({
        "user_id": review.user_id,
        "question_id": review.question_id
    })
    
    if not progress:
        question = await db.questions.find_one({"id": review.question_id})
        if not question:
            raise HTTPException(status_code=404, detail="Question not found")
        
        progress = {
            "id": str(uuid.uuid4()),
            "user_id": review.user_id,
            "question_id": review.question_id,
            "subject_id": question["subject_id"],
            "ease_factor": 2.5,
            "interval": 1,
            "repetitions": 0,
            "next_review": datetime.utcnow().isoformat(),
            "last_reviewed": None,
            "times_reviewed": 0,
            "correct_count": 0
        }
        await db.flashcard_progress.insert_one(progress)
    
    # SM-2 Algorithm
    quality = review.quality
    ease_factor = progress["ease_factor"]
    interval = progress["interval"]
    repetitions = progress["repetitions"]
    
    if quality < 3:
        repetitions = 0
        interval = 1
    else:
        if repetitions == 0:
            interval = 1
        elif repetitions == 1:
            interval = 6
        else:
            interval = int(interval * ease_factor)
        repetitions += 1
    
    ease_factor = ease_factor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02))
    ease_factor = max(1.3, ease_factor)
    
    next_review = (datetime.utcnow() + timedelta(days=interval)).isoformat()
    
    await db.flashcard_progress.update_one(
        {"id": progress["id"]},
        {"$set": {
            "ease_factor": ease_factor,
            "interval": interval,
            "repetitions": repetitions,
            "next_review": next_review,
            "last_reviewed": datetime.utcnow().isoformat(),
            "times_reviewed": progress["times_reviewed"] + 1,
            "correct_count": progress["correct_count"] + (1 if quality >= 3 else 0)
        }}
    )
    
    # Update user stats
    await db.user_stats.update_one(
        {"user_id": review.user_id},
        {"$inc": {"total_cards_reviewed": 1}, "$set": {"last_study_date": datetime.utcnow().isoformat()}}
    )
    
    return {"success": True, "next_review": next_review, "interval": interval}

# ==================== MOCK TEST ENDPOINTS ====================

@api_router.post("/mock-test/start")
async def start_mock_test(user_id: str, test_number: int):
    """Start a mock test"""
    # Get questions proportionally by marks
    all_questions = []
    for subj in SUBJECTS_DATA:
        count = int((subj["marks"] / 100) * 50)
        subj_questions = await db.questions.find({"subject_id": subj["id"]}).to_list(count * 2)
        random.shuffle(subj_questions)
        all_questions.extend([q["id"] for q in subj_questions[:count]])
    
    random.shuffle(all_questions)
    questions = all_questions[:50]
    
    test_id = str(uuid.uuid4())
    test = {
        "id": test_id,
        "user_id": user_id,
        "test_number": test_number,
        "questions": questions,
        "answers": {},
        "score": 0,
        "total_marks": 100,
        "time_taken": 0,
        "completed": False,
        "started_at": datetime.utcnow().isoformat(),
        "completed_at": None
    }
    
    await db.mock_tests.insert_one(test)
    
    # Fetch full question data
    full_questions = []
    for q_id in questions:
        q = await db.questions.find_one({"id": q_id})
        if q:
            q.pop("_id", None)
            full_questions.append(q)
    
    return {"test_id": test_id, "questions": full_questions, "total_time": 45 * 60}

@api_router.post("/mock-test/submit")
async def submit_mock_test(test_id: str, request: Request):
    """Submit mock test answers"""
    body = await request.json()
    answers = body.get("answers", {})
    time_taken = body.get("time_taken", 0)
    
    test = await db.mock_tests.find_one({"id": test_id})
    if not test:
        raise HTTPException(status_code=404, detail="Test not found")
    
    # Calculate score
    score = 0
    results = []
    for q_id in test["questions"]:
        question = await db.questions.find_one({"id": q_id})
        if question:
            user_answer = answers.get(q_id)
            is_correct = user_answer == question["correct_answer"]
            if is_correct:
                score += 2
            results.append({
                "question_id": q_id,
                "correct_answer": question["correct_answer"],
                "user_answer": user_answer,
                "is_correct": is_correct,
                "explanation": question.get("explanation", "")
            })
    
    await db.mock_tests.update_one(
        {"id": test_id},
        {"$set": {
            "answers": answers,
            "score": score,
            "time_taken": time_taken,
            "completed": True,
            "completed_at": datetime.utcnow().isoformat()
        }}
    )
    
    # Update user stats
    await db.user_stats.update_one(
        {"user_id": test["user_id"]},
        {"$inc": {"mock_tests_completed": 1}}
    )
    
    return {"score": score, "total": len(test["questions"]) * 2, "results": results}

@api_router.get("/mock-test/history/{user_id}")
async def get_mock_test_history(user_id: str):
    """Get mock test history"""
    tests = await db.mock_tests.find(
        {"user_id": user_id, "completed": True}
    ).sort("completed_at", -1).to_list(50)
    
    for t in tests:
        t.pop("_id", None)
    return tests

# ==================== QUIZ ENDPOINTS ====================

@api_router.post("/quiz/start")
async def start_quiz(user_id: str, quiz_number: int):
    """Start a quick quiz"""
    all_questions = await db.questions.find().to_list(100)
    random.shuffle(all_questions)
    questions = [q["id"] for q in all_questions[:20]]
    
    quiz_id = str(uuid.uuid4())
    quiz = {
        "id": quiz_id,
        "user_id": user_id,
        "quiz_number": quiz_number,
        "questions": questions,
        "answers": {},
        "correct_count": 0,
        "total_questions": 20,
        "completed": False,
        "started_at": datetime.utcnow().isoformat()
    }
    
    await db.quizzes.insert_one(quiz)
    
    full_questions = []
    for q_id in questions:
        q = await db.questions.find_one({"id": q_id})
        if q:
            q.pop("_id", None)
            full_questions.append(q)
    
    return {"quiz_id": quiz_id, "questions": full_questions}

@api_router.post("/quiz/answer")
async def answer_quiz_question(quiz_id: str, question_id: str, answer: int):
    """Answer a quiz question with instant feedback"""
    quiz = await db.quizzes.find_one({"id": quiz_id})
    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz not found")
    
    question = await db.questions.find_one({"id": question_id})
    if not question:
        raise HTTPException(status_code=404, detail="Question not found")
    
    is_correct = answer == question["correct_answer"]
    
    answers = quiz.get("answers", {})
    answers[question_id] = answer
    correct_count = quiz["correct_count"] + (1 if is_correct else 0)
    
    await db.quizzes.update_one(
        {"id": quiz_id},
        {"$set": {"answers": answers, "correct_count": correct_count}}
    )
    
    return {
        "is_correct": is_correct,
        "correct_answer": question["correct_answer"],
        "explanation": question.get("explanation", "")
    }

@api_router.post("/quiz/complete")
async def complete_quiz(quiz_id: str):
    """Complete a quiz session"""
    quiz = await db.quizzes.find_one({"id": quiz_id})
    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz not found")
    
    await db.quizzes.update_one({"id": quiz_id}, {"$set": {"completed": True}})
    
    await db.user_stats.update_one(
        {"user_id": quiz["user_id"]},
        {"$inc": {"quizzes_completed": 1}}
    )
    
    return {"success": True, "correct_count": quiz["correct_count"], "total": quiz["total_questions"]}

# ==================== STATS ENDPOINTS ====================

@api_router.get("/stats/{user_id}")
async def get_user_stats(user_id: str):
    """Get user statistics"""
    stats = await db.user_stats.find_one({"user_id": user_id})
    
    if not stats:
        # Check if user exists
        user = await db.users.find_one({"user_id": user_id})
        if not user:
            return {
                "user_id": user_id,
                "total_cards_reviewed": 0,
                "cards_mastered": 0,
                "current_streak": 0,
                "longest_streak": 0,
                "last_study_date": None,
                "mock_tests_completed": 0,
                "quizzes_completed": 0,
                "total_study_time": 0,
                "subject_progress": {}
            }
        
        stats = {
            "id": str(uuid.uuid4()),
            "user_id": user_id,
            "total_cards_reviewed": 0,
            "cards_mastered": 0,
            "current_streak": 0,
            "longest_streak": 0,
            "last_study_date": None,
            "mock_tests_completed": 0,
            "quizzes_completed": 0,
            "total_study_time": 0,
            "subject_progress": {}
        }
        await db.user_stats.insert_one(stats)
    
    stats.pop("_id", None)
    
    # Calculate subject progress
    subject_progress = {}
    for subj in SUBJECTS_DATA:
        total = await db.questions.count_documents({"subject_id": subj["id"]})
        reviewed = await db.flashcard_progress.count_documents({"user_id": user_id, "subject_id": subj["id"]})
        mastered = await db.flashcard_progress.count_documents({"user_id": user_id, "subject_id": subj["id"], "repetitions": {"$gte": 3}})
        
        subject_progress[subj["id"]] = {
            "total": total,
            "reviewed": reviewed,
            "mastered": mastered,
            "progress": round((reviewed / total * 100) if total > 0 else 0, 1)
        }
    
    stats["subject_progress"] = subject_progress
    return stats

@api_router.get("/stats/{user_id}/detailed")
async def get_detailed_stats(user_id: str):
    """Get detailed analytics"""
    stats = await get_user_stats(user_id)
    
    # Calculate mock test average
    mock_tests = await db.mock_tests.find({"user_id": user_id, "completed": True}).to_list(100)
    avg_score = sum(t["score"] for t in mock_tests) / len(mock_tests) if mock_tests else 0
    
    # Calculate quiz accuracy
    quizzes = await db.quizzes.find({"user_id": user_id, "completed": True}).to_list(100)
    total_correct = sum(q["correct_count"] for q in quizzes)
    total_questions = sum(q["total_questions"] for q in quizzes)
    quiz_accuracy = (total_correct / total_questions * 100) if total_questions > 0 else 0
    
    stats["mock_test_avg_score"] = round(avg_score, 1)
    stats["quiz_accuracy"] = round(quiz_accuracy, 1)
    
    return stats

# Include router
app.include_router(api_router)

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)
