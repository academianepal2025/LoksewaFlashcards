from fastapi import FastAPI, APIRouter, HTTPException, Request, Response, Depends, Cookie, UploadFile, File, Form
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
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI()
api_router = APIRouter(prefix="/api")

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

# ==================== AUTH MODELS ====================

class User(BaseModel):
    user_id: str
    email: str
    name: str
    picture: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    # Subscription fields
    subscription_status: str = SubscriptionStatus.FREE_TRIAL
    trial_end_date: Optional[datetime] = None
    premium_activated_at: Optional[datetime] = None

class PaymentReceipt(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    email: str
    receipt_image: str  # Base64 encoded
    remarks: str
    status: str = "pending"  # pending, approved, rejected
    submitted_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    reviewed_at: Optional[datetime] = None
    reviewed_by: Optional[str] = None

class UserSession(BaseModel):
    user_id: str
    session_token: str
    expires_at: datetime
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class SessionDataResponse(BaseModel):
    id: str
    email: str
    name: str
    picture: Optional[str] = None
    session_token: str

# ==================== SUBSCRIPTION HELPERS ====================

def calculate_trial_end_date(created_at: datetime) -> datetime:
    """Calculate trial end date (3 days from signup)"""
    return created_at + timedelta(days=FREE_TRIAL_DAYS)

def get_subscription_status(user_doc: dict) -> dict:
    """Get current subscription status for a user"""
    now = datetime.now(timezone.utc)
    
    # Admin users always have full access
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
    created_at = user_doc.get("created_at", now)
    
    # Make created_at timezone aware if not
    if created_at.tzinfo is None:
        created_at = created_at.replace(tzinfo=timezone.utc)
    
    trial_end = user_doc.get("trial_end_date") or calculate_trial_end_date(created_at)
    if trial_end.tzinfo is None:
        trial_end = trial_end.replace(tzinfo=timezone.utc)
    
    # Check if premium
    if status == SubscriptionStatus.PREMIUM:
        return {
            "status": SubscriptionStatus.PREMIUM,
            "has_access": True,
            "trial_end_date": None,
            "days_remaining": None,
            "premium_price": PREMIUM_PRICE
        }
    
    # Check if payment pending
    if status == SubscriptionStatus.PAYMENT_PENDING:
        return {
            "status": SubscriptionStatus.PAYMENT_PENDING,
            "has_access": False,
            "trial_end_date": trial_end.isoformat(),
            "days_remaining": 0,
            "premium_price": PREMIUM_PRICE
        }
    
    # Check trial status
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

# ==================== AUTH HELPERS ====================

async def get_current_user(request: Request, session_token: Optional[str] = Cookie(None)) -> Optional[User]:
    """Get current user from session token (cookie or Authorization header)"""
    token = session_token
    
    # Fallback to Authorization header
    if not token:
        auth_header = request.headers.get("Authorization")
        if auth_header and auth_header.startswith("Bearer "):
            token = auth_header[7:]
    
    if not token:
        return None
    
    # Find session
    session = await db.user_sessions.find_one({"session_token": token}, {"_id": 0})
    if not session:
        return None
    
    # Check expiry with timezone-aware comparison
    expires_at = session["expires_at"]
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    
    if expires_at < datetime.now(timezone.utc):
        return None
    
    # Get user
    user_doc = await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0})
    if user_doc:
        return User(**user_doc)
    return None

async def get_optional_user(request: Request, session_token: Optional[str] = Cookie(None)) -> Optional[User]:
    """Get current user if authenticated, else None"""
    return await get_current_user(request, session_token)

async def require_auth(request: Request, session_token: Optional[str] = Cookie(None)) -> User:
    """Require authentication"""
    user = await get_current_user(request, session_token)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return user

# Helper to convert MongoDB document to dict (removes _id)
def serialize_doc(doc):
    if doc is None:
        return None
    if isinstance(doc, list):
        return [serialize_doc(d) for d in doc]
    if isinstance(doc, dict):
        result = {}
        for k, v in doc.items():
            if k == '_id':
                continue
            result[k] = v
        return result
    return doc

# ==================== MODELS ====================

class Subject(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    nepali_name: str
    marks: int
    subtopics: List[str]
    icon: str
    color: str
    total_questions: int = 0

class Question(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    subject_id: str
    subtopic: str
    question_text: str
    options: List[str]
    correct_answer: int  # index of correct option
    explanation: str
    difficulty: str = "medium"  # easy, medium, hard

class FlashcardProgress(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    question_id: str
    subject_id: str
    ease_factor: float = 2.5
    interval: int = 1  # days
    repetitions: int = 0
    next_review: datetime = Field(default_factory=datetime.utcnow)
    last_reviewed: Optional[datetime] = None
    times_reviewed: int = 0
    correct_count: int = 0

class MockTestAttempt(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    test_number: int
    questions: List[str]  # question ids
    answers: Dict[str, int] = {}  # question_id: selected_answer
    score: int = 0
    total_marks: int = 100
    time_taken: int = 0  # seconds
    completed: bool = False
    started_at: datetime = Field(default_factory=datetime.utcnow)
    completed_at: Optional[datetime] = None

class QuizAttempt(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    quiz_number: int
    questions: List[str]
    answers: Dict[str, int] = {}
    correct_count: int = 0
    total_questions: int = 20
    completed: bool = False
    started_at: datetime = Field(default_factory=datetime.utcnow)

class UserStats(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    total_cards_reviewed: int = 0
    cards_mastered: int = 0
    current_streak: int = 0
    longest_streak: int = 0
    last_study_date: Optional[datetime] = None
    mock_tests_completed: int = 0
    quizzes_completed: int = 0
    total_study_time: int = 0  # minutes
    subject_progress: Dict[str, Dict[str, Any]] = {}

# ==================== SAMPLE DATA ====================

SUBJECTS_DATA = [
    {
        "id": "geo-env",
        "name": "Geography, Environment and Population",
        "nepali_name": "भूगोल, वातावरण र जनसंख्या",
        "marks": 10,
        "subtopics": ["World Geography", "Geography of Nepal", "Environment & Biodiversity"],
        "icon": "globe",
        "color": "#4CAF50"
    },
    {
        "id": "history-culture",
        "name": "History and Culture",
        "nepali_name": "इतिहास र संस्कृति",
        "marks": 10,
        "subtopics": ["World History", "Nepal History", "Social & Cultural Aspects"],
        "icon": "book",
        "color": "#9C27B0"
    },
    {
        "id": "economics",
        "name": "Economic Aspects and Development",
        "nepali_name": "आर्थिक पक्ष र विकास",
        "marks": 10,
        "subtopics": ["Economic Indicators", "Sectors Development", "Planned Development"],
        "icon": "trending-up",
        "color": "#FF9800"
    },
    {
        "id": "governance",
        "name": "Governance and Constitution",
        "nepali_name": "शासन र संविधान",
        "marks": 10,
        "subtopics": ["Law Sources", "Constitutional Development", "Federal System"],
        "icon": "shield",
        "color": "#2196F3"
    },
    {
        "id": "international",
        "name": "International Affairs and Organizations",
        "nepali_name": "अन्तर्राष्ट्रिय मामिला र संस्थाहरू",
        "marks": 10,
        "subtopics": ["Nepal's Foreign Relations", "United Nations", "Regional Organizations"],
        "icon": "globe-2",
        "color": "#00BCD4"
    },
    {
        "id": "science-tech",
        "name": "Science, Technology & Public Health",
        "nepali_name": "विज्ञान, प्रविधि र सार्वजनिक स्वास्थ्य",
        "marks": 10,
        "subtopics": ["Scientific Measurements", "Inventions & ICT", "Public Health"],
        "icon": "cpu",
        "color": "#E91E63"
    },
    {
        "id": "office-mgmt",
        "name": "Office and Public Management",
        "nepali_name": "कार्यालय र सार्वजनिक व्यवस्थापन",
        "marks": 10,
        "subtopics": ["Office Functions", "Communication & Procedures", "Public Service"],
        "icon": "briefcase",
        "color": "#795548"
    },
    {
        "id": "mathematics",
        "name": "Applied Mathematics",
        "nepali_name": "व्यावहारिक गणित",
        "marks": 10,
        "subtopics": ["Basic Operations", "Percentage & Ratio", "Interest & Probability"],
        "icon": "calculator",
        "color": "#607D8B"
    },
    {
        "id": "public-enterprise",
        "name": "Knowledge about Public Enterprises",
        "nepali_name": "सार्वजनिक संस्थान सम्बन्धी ज्ञान",
        "marks": 20,
        "subtopics": ["Concept & Development", "Corporate Governance", "Financial Management"],
        "icon": "building",
        "color": "#FF5722"
    }
]

# Sample questions for each subject
SAMPLE_QUESTIONS = [
    # Geography, Environment and Population
    {"subject_id": "geo-env", "subtopic": "World Geography", "question_text": "Which is the largest continent by area?", "options": ["Africa", "Asia", "North America", "Europe"], "correct_answer": 1, "explanation": "Asia is the largest continent covering about 30% of Earth's total land area.", "difficulty": "easy"},
    {"subject_id": "geo-env", "subtopic": "World Geography", "question_text": "Which ocean is the deepest?", "options": ["Atlantic Ocean", "Indian Ocean", "Pacific Ocean", "Arctic Ocean"], "correct_answer": 2, "explanation": "The Pacific Ocean is the deepest ocean with the Mariana Trench being its deepest point.", "difficulty": "easy"},
    {"subject_id": "geo-env", "subtopic": "Geography of Nepal", "question_text": "What is the total area of Nepal?", "options": ["147,181 sq km", "156,516 sq km", "140,800 sq km", "165,000 sq km"], "correct_answer": 0, "explanation": "Nepal covers an area of 147,181 square kilometers.", "difficulty": "medium"},
    {"subject_id": "geo-env", "subtopic": "Geography of Nepal", "question_text": "Which river is the longest in Nepal?", "options": ["Koshi", "Gandaki", "Karnali", "Bagmati"], "correct_answer": 2, "explanation": "Karnali is the longest river in Nepal at 507 km.", "difficulty": "medium"},
    {"subject_id": "geo-env", "subtopic": "Environment & Biodiversity", "question_text": "What percentage of Nepal is covered by forests?", "options": ["29.6%", "39.6%", "44.74%", "25.4%"], "correct_answer": 2, "explanation": "About 44.74% of Nepal's total area is covered by forests.", "difficulty": "medium"},
    
    # History and Culture
    {"subject_id": "history-culture", "subtopic": "World History", "question_text": "When did World War II end?", "options": ["1943", "1944", "1945", "1946"], "correct_answer": 2, "explanation": "World War II ended in 1945 with the surrender of Japan.", "difficulty": "easy"},
    {"subject_id": "history-culture", "subtopic": "Nepal History", "question_text": "Who unified Nepal?", "options": ["Prithvi Narayan Shah", "Jung Bahadur Rana", "Tribhuvan Shah", "Mahendra Shah"], "correct_answer": 0, "explanation": "King Prithvi Narayan Shah unified Nepal in 1768.", "difficulty": "easy"},
    {"subject_id": "history-culture", "subtopic": "Nepal History", "question_text": "When did the Rana regime end in Nepal?", "options": ["1950", "1951", "1952", "1960"], "correct_answer": 1, "explanation": "The Rana regime ended in 1951 after the revolution.", "difficulty": "medium"},
    {"subject_id": "history-culture", "subtopic": "Social & Cultural Aspects", "question_text": "How many ethnic groups are officially recognized in Nepal?", "options": ["59", "125", "100", "75"], "correct_answer": 1, "explanation": "Nepal officially recognizes 125 ethnic groups.", "difficulty": "medium"},
    {"subject_id": "history-culture", "subtopic": "Social & Cultural Aspects", "question_text": "What is the national flower of Nepal?", "options": ["Rose", "Lotus", "Rhododendron", "Jasmine"], "correct_answer": 2, "explanation": "Rhododendron (Lali Gurans) is the national flower of Nepal.", "difficulty": "easy"},
    
    # Economics
    {"subject_id": "economics", "subtopic": "Economic Indicators", "question_text": "What is Nepal's main source of foreign exchange earnings?", "options": ["Tourism", "Remittance", "Exports", "Foreign Aid"], "correct_answer": 1, "explanation": "Remittance is Nepal's largest source of foreign exchange.", "difficulty": "easy"},
    {"subject_id": "economics", "subtopic": "Economic Indicators", "question_text": "Which sector contributes most to Nepal's GDP?", "options": ["Agriculture", "Service", "Industry", "Mining"], "correct_answer": 1, "explanation": "The service sector contributes the most to Nepal's GDP.", "difficulty": "medium"},
    {"subject_id": "economics", "subtopic": "Sectors Development", "question_text": "What is the main export of Nepal?", "options": ["Carpets", "Tea", "Readymade garments", "Handicrafts"], "correct_answer": 0, "explanation": "Carpets remain one of Nepal's main export items.", "difficulty": "medium"},
    {"subject_id": "economics", "subtopic": "Planned Development", "question_text": "When was the first Five Year Plan started in Nepal?", "options": ["1950", "1956", "1960", "1965"], "correct_answer": 1, "explanation": "Nepal's first Five Year Plan started in 1956.", "difficulty": "medium"},
    
    # Governance
    {"subject_id": "governance", "subtopic": "Law Sources", "question_text": "What is the supreme law of Nepal?", "options": ["Civil Code", "Constitution", "Criminal Code", "Parliamentary Act"], "correct_answer": 1, "explanation": "The Constitution of Nepal 2072 is the supreme law.", "difficulty": "easy"},
    {"subject_id": "governance", "subtopic": "Constitutional Development", "question_text": "When was the current Constitution of Nepal promulgated?", "options": ["2063 BS", "2072 BS", "2070 BS", "2075 BS"], "correct_answer": 1, "explanation": "The current constitution was promulgated on Ashwin 3, 2072 BS.", "difficulty": "easy"},
    {"subject_id": "governance", "subtopic": "Federal System", "question_text": "How many provinces does Nepal have?", "options": ["5", "6", "7", "8"], "correct_answer": 2, "explanation": "Nepal has 7 provinces under the federal system.", "difficulty": "easy"},
    {"subject_id": "governance", "subtopic": "Federal System", "question_text": "How many local levels are there in Nepal?", "options": ["753", "750", "760", "745"], "correct_answer": 0, "explanation": "Nepal has 753 local levels including municipalities and rural municipalities.", "difficulty": "medium"},
    
    # International Affairs
    {"subject_id": "international", "subtopic": "Nepal's Foreign Relations", "question_text": "When did Nepal join the United Nations?", "options": ["1950", "1955", "1960", "1965"], "correct_answer": 1, "explanation": "Nepal became a member of the UN on December 14, 1955.", "difficulty": "medium"},
    {"subject_id": "international", "subtopic": "United Nations", "question_text": "Where is the UN headquarters located?", "options": ["Geneva", "New York", "Vienna", "Paris"], "correct_answer": 1, "explanation": "The UN headquarters is located in New York City.", "difficulty": "easy"},
    {"subject_id": "international", "subtopic": "Regional Organizations", "question_text": "When was SAARC established?", "options": ["1980", "1985", "1990", "1995"], "correct_answer": 1, "explanation": "SAARC was established in 1985 in Dhaka, Bangladesh.", "difficulty": "medium"},
    {"subject_id": "international", "subtopic": "Regional Organizations", "question_text": "How many member countries does SAARC have?", "options": ["6", "7", "8", "9"], "correct_answer": 2, "explanation": "SAARC has 8 member countries.", "difficulty": "easy"},
    
    # Science & Technology
    {"subject_id": "science-tech", "subtopic": "Scientific Measurements", "question_text": "What is the SI unit of electric current?", "options": ["Volt", "Ohm", "Ampere", "Watt"], "correct_answer": 2, "explanation": "Ampere (A) is the SI unit of electric current.", "difficulty": "easy"},
    {"subject_id": "science-tech", "subtopic": "Inventions & ICT", "question_text": "Who invented the telephone?", "options": ["Thomas Edison", "Alexander Graham Bell", "Nikola Tesla", "Michael Faraday"], "correct_answer": 1, "explanation": "Alexander Graham Bell invented the telephone in 1876.", "difficulty": "easy"},
    {"subject_id": "science-tech", "subtopic": "Public Health", "question_text": "Which vitamin deficiency causes scurvy?", "options": ["Vitamin A", "Vitamin B", "Vitamin C", "Vitamin D"], "correct_answer": 2, "explanation": "Scurvy is caused by Vitamin C deficiency.", "difficulty": "easy"},
    {"subject_id": "science-tech", "subtopic": "Public Health", "question_text": "What is the full form of AIDS?", "options": ["Acquired Immune Deficiency Syndrome", "Auto Immune Disease Syndrome", "Acquired Infection Disease Syndrome", "Auto Immune Deficiency Syndrome"], "correct_answer": 0, "explanation": "AIDS stands for Acquired Immune Deficiency Syndrome.", "difficulty": "easy"},
    
    # Office Management
    {"subject_id": "office-mgmt", "subtopic": "Office Functions", "question_text": "What is the primary function of an office?", "options": ["Manufacturing", "Record keeping", "Selling", "Transportation"], "correct_answer": 1, "explanation": "Record keeping and information management is a primary office function.", "difficulty": "easy"},
    {"subject_id": "office-mgmt", "subtopic": "Communication & Procedures", "question_text": "What is Tippani in office management?", "options": ["Letter", "Memo/Note", "Report", "Invoice"], "correct_answer": 1, "explanation": "Tippani is a memo or noting system used in government offices.", "difficulty": "medium"},
    {"subject_id": "office-mgmt", "subtopic": "Public Service", "question_text": "What is e-governance?", "options": ["Electronic government", "Economic governance", "Environmental governance", "Educational governance"], "correct_answer": 0, "explanation": "E-governance refers to electronic government service delivery.", "difficulty": "easy"},
    
    # Mathematics
    {"subject_id": "mathematics", "subtopic": "Basic Operations", "question_text": "What is 25% of 400?", "options": ["80", "100", "120", "150"], "correct_answer": 1, "explanation": "25% of 400 = 0.25 × 400 = 100", "difficulty": "easy"},
    {"subject_id": "mathematics", "subtopic": "Percentage & Ratio", "question_text": "If A:B = 2:3 and B:C = 4:5, then A:C = ?", "options": ["8:15", "2:5", "6:5", "4:15"], "correct_answer": 0, "explanation": "A:B = 2:3, B:C = 4:5. A:B:C = 8:12:15, so A:C = 8:15", "difficulty": "medium"},
    {"subject_id": "mathematics", "subtopic": "Interest & Probability", "question_text": "Simple interest on Rs. 1000 at 10% for 2 years is?", "options": ["Rs. 100", "Rs. 150", "Rs. 200", "Rs. 250"], "correct_answer": 2, "explanation": "SI = PRT/100 = 1000×10×2/100 = Rs. 200", "difficulty": "easy"},
    {"subject_id": "mathematics", "subtopic": "Interest & Probability", "question_text": "A coin is tossed. What is the probability of getting heads?", "options": ["1/4", "1/2", "3/4", "1"], "correct_answer": 1, "explanation": "Probability of heads in a fair coin = 1/2", "difficulty": "easy"},
    
    # Public Enterprises
    {"subject_id": "public-enterprise", "subtopic": "Concept & Development", "question_text": "What is a public enterprise?", "options": ["Private company", "Government-owned business entity", "NGO", "Cooperative"], "correct_answer": 1, "explanation": "A public enterprise is a business entity owned by the government.", "difficulty": "easy"},
    {"subject_id": "public-enterprise", "subtopic": "Concept & Development", "question_text": "Which is an example of a public enterprise in Nepal?", "options": ["Ncell", "Nepal Telecom", "Worldlink", "Vianet"], "correct_answer": 1, "explanation": "Nepal Telecom is a government-owned public enterprise.", "difficulty": "easy"},
    {"subject_id": "public-enterprise", "subtopic": "Corporate Governance", "question_text": "What is CSR?", "options": ["Corporate Social Responsibility", "Company Service Record", "Central Service Regulation", "Corporate Standard Rate"], "correct_answer": 0, "explanation": "CSR stands for Corporate Social Responsibility.", "difficulty": "easy"},
    {"subject_id": "public-enterprise", "subtopic": "Financial Management", "question_text": "What is the central bank of Nepal?", "options": ["Nepal Bank Limited", "Rastriya Banijya Bank", "Nepal Rastra Bank", "Agricultural Development Bank"], "correct_answer": 2, "explanation": "Nepal Rastra Bank is the central bank of Nepal.", "difficulty": "easy"},
    {"subject_id": "public-enterprise", "subtopic": "Financial Management", "question_text": "Which body regulates the stock market in Nepal?", "options": ["Nepal Rastra Bank", "SEBON", "Ministry of Finance", "Nepal Insurance Authority"], "correct_answer": 1, "explanation": "Securities Board of Nepal (SEBON) regulates the stock market.", "difficulty": "medium"},
]

# ==================== API ENDPOINTS ====================

@api_router.get("/")
async def root():
    return {"message": "LokSewa Flashcards API", "version": "1.0"}

# ==================== AUTH ENDPOINTS ====================

class SessionRequest(BaseModel):
    session_id: str

@api_router.post("/auth/session")
async def exchange_session(request: SessionRequest, response: Response):
    """Exchange session_id for session_token after Google OAuth"""
    try:
        async with httpx.AsyncClient() as client:
            resp = await client.get(
                "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
                headers={"X-Session-ID": request.session_id},
                timeout=30.0
            )
            
            if resp.status_code != 200:
                raise HTTPException(status_code=401, detail="Invalid session")
            
            user_data = resp.json()
            session_data = SessionDataResponse(**user_data)
            
            # Generate user_id
            user_id = f"user_{uuid.uuid4().hex[:12]}"
            now = datetime.now(timezone.utc)
            
            # Check if user exists by email
            existing_user = await db.users.find_one({"email": session_data.email}, {"_id": 0})
            
            if existing_user:
                user_id = existing_user["user_id"]
            else:
                # Create new user with trial subscription
                trial_end = now + timedelta(days=FREE_TRIAL_DAYS)
                new_user = {
                    "user_id": user_id,
                    "email": session_data.email,
                    "name": session_data.name,
                    "picture": session_data.picture,
                    "created_at": now,
                    "subscription_status": SubscriptionStatus.FREE_TRIAL,
                    "trial_end_date": trial_end,
                    "premium_activated_at": None
                }
                await db.users.insert_one(new_user)
                
                # Initialize user stats
                user_stats = UserStats(user_id=user_id).dict()
                await db.user_stats.insert_one(user_stats.copy())
            
            # Create session
            expires_at = datetime.now(timezone.utc) + timedelta(days=7)
            session = {
                "user_id": user_id,
                "session_token": session_data.session_token,
                "expires_at": expires_at,
                "created_at": datetime.now(timezone.utc)
            }
            
            # Delete old sessions for this user
            await db.user_sessions.delete_many({"user_id": user_id})
            await db.user_sessions.insert_one(session)
            
            # Set cookie
            response.set_cookie(
                key="session_token",
                value=session_data.session_token,
                httponly=True,
                secure=True,
                samesite="none",
                max_age=7 * 24 * 60 * 60,
                path="/"
            )
            
            # Get user data to return
            user_doc = await db.users.find_one({"user_id": user_id}, {"_id": 0})
            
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
    return user.dict()

@api_router.get("/auth/check")
async def check_auth(request: Request, session_token: Optional[str] = Cookie(None)):
    """Check if user is authenticated"""
    user = await get_current_user(request, session_token)
    return {"authenticated": user is not None, "user": user.dict() if user else None}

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
    user_doc = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    if not user_doc:
        raise HTTPException(status_code=404, detail="User not found")
    
    status = get_subscription_status(user_doc)
    return status

@api_router.get("/subscription/payment-info")
async def get_payment_info():
    """Get payment information including QR code"""
    # This returns the payment details - you can update the QR code image
    return {
        "price": PREMIUM_PRICE,
        "currency": "NPR",
        "payment_methods": ["eSewa", "Khalti", "Bank Transfer"],
        "instructions": [
            f"1. Pay Rs. {PREMIUM_PRICE} using any of the payment methods",
            "2. Take a screenshot of the payment receipt",
            "3. Upload the receipt with your Gmail ID as remarks",
            "4. Wait for verification (usually within 24 hours)"
        ],
        "qr_code": None,  # Will be set via admin or manually
        "bank_details": {
            "bank_name": "Nepal Bank Limited",
            "account_name": "LokSewa Flashcards",
            "account_number": "0123456789",
            "remarks": "Use your Gmail ID as remarks"
        },
        "esewa_id": "9800000000",
        "khalti_id": "9800000000"
    }

class ReceiptUploadRequest(BaseModel):
    receipt_image: str  # Base64 encoded image
    remarks: str  # Should contain Gmail ID

@api_router.post("/subscription/upload-receipt")
async def upload_payment_receipt(
    request: Request,
    receipt_data: ReceiptUploadRequest,
    session_token: Optional[str] = Cookie(None)
):
    """Upload payment receipt for verification"""
    user = await get_current_user(request, session_token)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    # Check if user already has pending receipt
    existing_receipt = await db.payment_receipts.find_one({
        "user_id": user.user_id,
        "status": "pending"
    })
    
    if existing_receipt:
        raise HTTPException(status_code=400, detail="You already have a pending payment receipt")
    
    # Create payment receipt
    receipt = {
        "id": str(uuid.uuid4()),
        "user_id": user.user_id,
        "email": user.email,
        "receipt_image": receipt_data.receipt_image,
        "remarks": receipt_data.remarks,
        "status": "pending",
        "submitted_at": datetime.now(timezone.utc),
        "reviewed_at": None,
        "reviewed_by": None
    }
    
    await db.payment_receipts.insert_one(receipt)
    
    # Update user status to payment pending
    await db.users.update_one(
        {"user_id": user.user_id},
        {"$set": {"subscription_status": SubscriptionStatus.PAYMENT_PENDING}}
    )
    
    return {
        "success": True,
        "message": "Receipt uploaded successfully. Please wait for verification.",
        "receipt_id": receipt["id"]
    }

@api_router.get("/subscription/receipt-status/{user_id}")
async def get_receipt_status(user_id: str):
    """Get status of user's payment receipt"""
    receipt = await db.payment_receipts.find_one(
        {"user_id": user_id},
        {"_id": 0, "receipt_image": 0},
        sort=[("submitted_at", -1)]
    )
    
    if not receipt:
        return {"has_receipt": False, "status": None}
    
    return {
        "has_receipt": True,
        "receipt_id": receipt["id"],
        "status": receipt["status"],
        "submitted_at": receipt["submitted_at"].isoformat() if receipt.get("submitted_at") else None,
        "reviewed_at": receipt["reviewed_at"].isoformat() if receipt.get("reviewed_at") else None
    }

# Admin endpoints for payment verification
# Admin access is based on email whitelist - uses the session token for authentication

async def verify_admin(request: Request) -> dict:
    """Verify if the requesting user is an admin"""
    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing or invalid authorization header")
    
    session_token = auth_header.replace("Bearer ", "")
    
    # Check session
    session = await db.user_sessions.find_one({"session_token": session_token})
    if not session:
        raise HTTPException(status_code=401, detail="Invalid session token")
    
    # Check if session is expired
    if session["expires_at"].replace(tzinfo=timezone.utc) < datetime.now(timezone.utc):
        raise HTTPException(status_code=401, detail="Session expired")
    
    # Get user
    user = await db.users.find_one({"user_id": session["user_id"]})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    
    # Check if user is admin
    if user.get("email") not in ADMIN_EMAILS:
        raise HTTPException(status_code=403, detail="Admin access required")
    
    return user

@api_router.get("/admin/check")
async def check_admin_access(request: Request):
    """Check if the current user has admin access"""
    try:
        user = await verify_admin(request)
        return {"is_admin": True, "email": user.get("email")}
    except HTTPException as e:
        if e.status_code == 403:
            return {"is_admin": False, "error": "Not an admin"}
        raise e

@api_router.get("/admin/pending-payments")
async def get_pending_payments(request: Request):
    """Get all pending payment receipts (Admin only)"""
    await verify_admin(request)
    
    receipts = await db.payment_receipts.find(
        {"status": "pending"},
        {"_id": 0}
    ).sort("submitted_at", -1).to_list(100)
    
    # Add user info to each receipt
    for receipt in receipts:
        user = await db.users.find_one({"user_id": receipt["user_id"]})
        if user:
            receipt["user_name"] = user.get("name", "Unknown")
            receipt["user_picture"] = user.get("picture")
    
    return receipts

@api_router.get("/admin/all-payments")
async def get_all_payments(request: Request, status: Optional[str] = None):
    """Get all payment receipts with optional status filter (Admin only)"""
    await verify_admin(request)
    
    query = {}
    if status:
        query["status"] = status
    
    receipts = await db.payment_receipts.find(
        query,
        {"_id": 0}
    ).sort("submitted_at", -1).to_list(200)
    
    # Add user info to each receipt
    for receipt in receipts:
        user = await db.users.find_one({"user_id": receipt["user_id"]})
        if user:
            receipt["user_name"] = user.get("name", "Unknown")
            receipt["user_picture"] = user.get("picture")
    
    return receipts

@api_router.post("/admin/approve-payment/{receipt_id}")
async def approve_payment(receipt_id: str, request: Request):
    """Approve a payment receipt (Admin only)"""
    admin_user = await verify_admin(request)
    
    receipt = await db.payment_receipts.find_one({"id": receipt_id})
    if not receipt:
        raise HTTPException(status_code=404, detail="Receipt not found")
    
    # Update receipt status
    await db.payment_receipts.update_one(
        {"id": receipt_id},
        {"$set": {
            "status": "approved",
            "reviewed_at": datetime.now(timezone.utc),
            "reviewed_by": admin_user.get("email")
        }}
    )
    
    # Activate premium for user
    await db.users.update_one(
        {"user_id": receipt["user_id"]},
        {"$set": {
            "subscription_status": SubscriptionStatus.PREMIUM,
            "premium_activated_at": datetime.now(timezone.utc)
        }}
    )
    
    return {"success": True, "message": f"Premium activated for {receipt['email']}"}

@api_router.post("/admin/reject-payment/{receipt_id}")
async def reject_payment(receipt_id: str, request: Request, reason: str = "Invalid receipt"):
    """Reject a payment receipt (Admin only)"""
    admin_user = await verify_admin(request)
    
    receipt = await db.payment_receipts.find_one({"id": receipt_id})
    if not receipt:
        raise HTTPException(status_code=404, detail="Receipt not found")
    
    # Update receipt status
    await db.payment_receipts.update_one(
        {"id": receipt_id},
        {"$set": {
            "status": "rejected",
            "reviewed_at": datetime.now(timezone.utc),
            "reviewed_by": admin_user.get("email"),
            "rejection_reason": reason
        }}
    )
    
    # Reset user status to trial expired
    await db.users.update_one(
        {"user_id": receipt["user_id"]},
        {"$set": {"subscription_status": SubscriptionStatus.TRIAL_EXPIRED}}
    )
    
    return {"success": True, "message": f"Payment rejected for {receipt['email']}"}

# ==================== ADMIN CMS ENDPOINTS ====================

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

class FlashcardInput(BaseModel):
    subject_id: str
    subtopic: str
    front: str  # Question text
    back: str   # Answer/explanation
    difficulty: str = "medium"

class BulkFlashcardsInput(BaseModel):
    flashcards: List[FlashcardInput]

@api_router.get("/admin/questions")
async def admin_get_questions(request: Request, subject_id: Optional[str] = None, limit: int = 100):
    """Get all questions for admin (Admin only)"""
    await verify_admin(request)
    
    query = {}
    if subject_id:
        query["subject_id"] = subject_id
    
    questions = await db.questions.find(query).to_list(limit)
    return serialize_doc(questions)

@api_router.get("/admin/questions/count")
async def admin_get_questions_count(request: Request):
    """Get question count per subject (Admin only)"""
    await verify_admin(request)
    
    counts = {}
    for subj in SUBJECTS_DATA:
        count = await db.questions.count_documents({"subject_id": subj["id"]})
        counts[subj["id"]] = {
            "name": subj["name"],
            "count": count
        }
    
    total = await db.questions.count_documents({})
    return {"subjects": counts, "total": total}

@api_router.post("/admin/questions/add")
async def admin_add_question(request: Request, question_data: QuestionInput):
    """Add a single question (Admin only)"""
    admin_user = await verify_admin(request)
    
    # Validate subject exists
    if question_data.subject_id not in [s["id"] for s in SUBJECTS_DATA]:
        raise HTTPException(status_code=400, detail="Invalid subject_id")
    
    # Validate correct_answer is within options range
    if question_data.correct_answer < 0 or question_data.correct_answer >= len(question_data.options):
        raise HTTPException(status_code=400, detail="correct_answer must be a valid index of options")
    
    question_id = str(uuid.uuid4())
    question_doc = {
        "id": question_id,
        "subject_id": question_data.subject_id,
        "subtopic": question_data.subtopic,
        "question": question_data.question,
        "options": question_data.options,
        "correct_answer": question_data.correct_answer,
        "explanation": question_data.explanation,
        "difficulty": question_data.difficulty,
        "created_by": admin_user.get("email"),
        "created_at": datetime.now(timezone.utc)
    }
    
    await db.questions.insert_one(question_doc)
    return {"success": True, "question_id": question_id}

@api_router.post("/admin/questions/bulk")
async def admin_bulk_add_questions(request: Request, data: BulkQuestionsInput):
    """Add multiple questions at once (Admin only)"""
    admin_user = await verify_admin(request)
    
    valid_subject_ids = [s["id"] for s in SUBJECTS_DATA]
    added = 0
    errors = []
    
    for idx, q in enumerate(data.questions):
        try:
            # Validate
            if q.subject_id not in valid_subject_ids:
                errors.append(f"Question {idx}: Invalid subject_id '{q.subject_id}'")
                continue
            
            if q.correct_answer < 0 or q.correct_answer >= len(q.options):
                errors.append(f"Question {idx}: Invalid correct_answer")
                continue
            
            question_id = str(uuid.uuid4())
            question_doc = {
                "id": question_id,
                "subject_id": q.subject_id,
                "subtopic": q.subtopic,
                "question": q.question,
                "options": q.options,
                "correct_answer": q.correct_answer,
                "explanation": q.explanation,
                "difficulty": q.difficulty,
                "created_by": admin_user.get("email"),
                "created_at": datetime.now(timezone.utc)
            }
            
            await db.questions.insert_one(question_doc)
            added += 1
        except Exception as e:
            errors.append(f"Question {idx}: {str(e)}")
    
    return {
        "success": True,
        "added": added,
        "total_submitted": len(data.questions),
        "errors": errors if errors else None
    }

@api_router.post("/admin/questions/import-json")
async def admin_import_questions_json(request: Request):
    """Import questions from JSON body (Admin only)"""
    admin_user = await verify_admin(request)
    
    body = await request.json()
    questions_data = body.get("questions", [])
    
    if not questions_data:
        raise HTTPException(status_code=400, detail="No questions provided")
    
    valid_subject_ids = [s["id"] for s in SUBJECTS_DATA]
    added = 0
    errors = []
    
    for idx, q in enumerate(questions_data):
        try:
            subject_id = q.get("subject_id")
            if subject_id not in valid_subject_ids:
                errors.append(f"Question {idx}: Invalid subject_id '{subject_id}'")
                continue
            
            options = q.get("options", [])
            correct_answer = q.get("correct_answer", 0)
            
            if correct_answer < 0 or correct_answer >= len(options):
                errors.append(f"Question {idx}: Invalid correct_answer")
                continue
            
            question_id = str(uuid.uuid4())
            question_doc = {
                "id": question_id,
                "subject_id": subject_id,
                "subtopic": q.get("subtopic", "General"),
                "question": q.get("question", ""),
                "options": options,
                "correct_answer": correct_answer,
                "explanation": q.get("explanation", ""),
                "difficulty": q.get("difficulty", "medium"),
                "created_by": admin_user.get("email"),
                "created_at": datetime.now(timezone.utc)
            }
            
            await db.questions.insert_one(question_doc)
            added += 1
        except Exception as e:
            errors.append(f"Question {idx}: {str(e)}")
    
    return {
        "success": True,
        "added": added,
        "total_submitted": len(questions_data),
        "errors": errors if errors else None
    }

@api_router.delete("/admin/questions/{question_id}")
async def admin_delete_question(question_id: str, request: Request):
    """Delete a question (Admin only)"""
    await verify_admin(request)
    
    result = await db.questions.delete_one({"id": question_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Question not found")
    
    return {"success": True, "message": "Question deleted"}

@api_router.put("/admin/questions/{question_id}")
async def admin_update_question(question_id: str, request: Request, question_data: QuestionInput):
    """Update a question (Admin only)"""
    admin_user = await verify_admin(request)
    
    existing = await db.questions.find_one({"id": question_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Question not found")
    
    update_doc = {
        "subject_id": question_data.subject_id,
        "subtopic": question_data.subtopic,
        "question": question_data.question,
        "options": question_data.options,
        "correct_answer": question_data.correct_answer,
        "explanation": question_data.explanation,
        "difficulty": question_data.difficulty,
        "updated_by": admin_user.get("email"),
        "updated_at": datetime.now(timezone.utc)
    }
    
    await db.questions.update_one({"id": question_id}, {"$set": update_doc})
    return {"success": True, "message": "Question updated"}

@api_router.get("/admin/subjects")
async def admin_get_subjects(request: Request):
    """Get all subjects with question counts (Admin only)"""
    await verify_admin(request)
    
    subjects_with_counts = []
    for subj in SUBJECTS_DATA:
        count = await db.questions.count_documents({"subject_id": subj["id"]})
        subjects_with_counts.append({
            **subj,
            "question_count": count
        })
    
    return subjects_with_counts

# ==================== ADMIN USER MANAGEMENT ====================

@api_router.get("/admin/users")
async def admin_get_all_users(request: Request):
    """Get all users (Admin only)"""
    await verify_admin(request)
    
    users = await db.users.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)
    
    # Add stats for each user
    for user in users:
        stats = await db.user_stats.find_one({"user_id": user["user_id"]})
        user["stats"] = serialize_doc(stats) if stats else None
        
        # Get flashcard progress count
        flashcard_count = await db.flashcard_progress.count_documents({"user_id": user["user_id"]})
        user["flashcards_studied"] = flashcard_count
        
        # Get mock tests completed
        mock_tests = await db.mock_tests.count_documents({"user_id": user["user_id"], "completed": True})
        user["mock_tests_completed"] = mock_tests
        
        # Get quizzes completed
        quizzes = await db.quizzes.count_documents({"user_id": user["user_id"], "completed": True})
        user["quizzes_completed"] = quizzes
    
    return serialize_doc(users)

@api_router.get("/admin/users/{user_id}")
async def admin_get_user_details(user_id: str, request: Request):
    """Get detailed user info (Admin only)"""
    await verify_admin(request)
    
    user = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Get user stats
    stats = await db.user_stats.find_one({"user_id": user_id})
    user["stats"] = serialize_doc(stats) if stats else None
    
    # Get flashcard progress
    flashcard_progress = await db.flashcard_progress.find({"user_id": user_id}).to_list(1000)
    user["flashcard_progress"] = serialize_doc(flashcard_progress)
    
    # Get mock tests
    mock_tests = await db.mock_tests.find({"user_id": user_id}).to_list(100)
    user["mock_tests"] = serialize_doc(mock_tests)
    
    # Get quizzes
    quizzes = await db.quizzes.find({"user_id": user_id}).to_list(100)
    user["quizzes"] = serialize_doc(quizzes)
    
    # Get payment receipts
    receipts = await db.payment_receipts.find({"user_id": user_id}).to_list(10)
    user["payment_receipts"] = serialize_doc(receipts)
    
    return serialize_doc(user)

@api_router.post("/admin/users/{user_id}/set-premium")
async def admin_set_user_premium(user_id: str, request: Request):
    """Set user to premium status (Admin only)"""
    admin_user = await verify_admin(request)
    
    user = await db.users.find_one({"user_id": user_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    await db.users.update_one(
        {"user_id": user_id},
        {"$set": {
            "subscription_status": SubscriptionStatus.PREMIUM,
            "premium_activated_at": datetime.now(timezone.utc),
            "premium_activated_by": admin_user.get("email")
        }}
    )
    
    return {"success": True, "message": f"User {user.get('email')} is now premium"}

@api_router.post("/admin/users/{user_id}/revoke-premium")
async def admin_revoke_user_premium(user_id: str, request: Request):
    """Revoke user premium status (Admin only)"""
    await verify_admin(request)
    
    user = await db.users.find_one({"user_id": user_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    await db.users.update_one(
        {"user_id": user_id},
        {"$set": {"subscription_status": SubscriptionStatus.TRIAL_EXPIRED}}
    )
    
    return {"success": True, "message": f"Premium revoked for {user.get('email')}"}

@api_router.delete("/admin/users/{user_id}")
async def admin_delete_user(user_id: str, request: Request):
    """Delete a user and all their data (Admin only)"""
    await verify_admin(request)
    
    user = await db.users.find_one({"user_id": user_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Delete all user data
    await db.users.delete_one({"user_id": user_id})
    await db.user_stats.delete_many({"user_id": user_id})
    await db.user_sessions.delete_many({"user_id": user_id})
    await db.flashcard_progress.delete_many({"user_id": user_id})
    await db.mock_tests.delete_many({"user_id": user_id})
    await db.quizzes.delete_many({"user_id": user_id})
    await db.payment_receipts.delete_many({"user_id": user_id})
    
    return {"success": True, "message": f"User {user.get('email')} and all data deleted"}

@api_router.get("/admin/stats")
async def admin_get_dashboard_stats(request: Request):
    """Get dashboard statistics (Admin only)"""
    await verify_admin(request)
    
    total_users = await db.users.count_documents({})
    premium_users = await db.users.count_documents({"subscription_status": SubscriptionStatus.PREMIUM})
    trial_users = await db.users.count_documents({"subscription_status": SubscriptionStatus.FREE_TRIAL})
    pending_payments = await db.payment_receipts.count_documents({"status": "pending"})
    total_questions = await db.questions.count_documents({})
    total_flashcard_reviews = await db.flashcard_progress.count_documents({})
    total_mock_tests = await db.mock_tests.count_documents({"completed": True})
    total_quizzes = await db.quizzes.count_documents({"completed": True})
    
    return {
        "users": {
            "total": total_users,
            "premium": premium_users,
            "trial": trial_users,
            "expired": total_users - premium_users - trial_users
        },
        "content": {
            "total_questions": total_questions,
            "total_flashcard_reviews": total_flashcard_reviews,
            "total_mock_tests_taken": total_mock_tests,
            "total_quizzes_taken": total_quizzes
        },
        "pending_payments": pending_payments
    }

# ==================== ADMIN MOCK TEST MANAGEMENT ====================

class MockTestSetInput(BaseModel):
    test_name: str
    subject_id: Optional[str] = None
    questions: List[QuestionInput]

@api_router.get("/admin/mock-test-sets")
async def admin_get_mock_test_sets(request: Request):
    """Get all mock test sets (Admin only)"""
    await verify_admin(request)
    
    test_sets = await db.mock_test_sets.find({}, {"_id": 0}).to_list(100)
    return serialize_doc(test_sets)

@api_router.post("/admin/mock-test-sets/create")
async def admin_create_mock_test_set(request: Request, test_set: MockTestSetInput):
    """Create a new mock test set with questions (Admin only)"""
    admin_user = await verify_admin(request)
    
    test_set_id = str(uuid.uuid4())
    question_ids = []
    errors = []
    
    valid_subject_ids = [s["id"] for s in SUBJECTS_DATA]
    
    # Add all questions
    for idx, q in enumerate(test_set.questions):
        try:
            subject_id = q.subject_id or test_set.subject_id or "general-knowledge"
            if subject_id not in valid_subject_ids:
                subject_id = "general-knowledge"
            
            question_id = str(uuid.uuid4())
            question_doc = {
                "id": question_id,
                "subject_id": subject_id,
                "subtopic": q.subtopic or test_set.test_name,
                "question": q.question,
                "options": q.options,
                "correct_answer": q.correct_answer,
                "explanation": q.explanation,
                "difficulty": q.difficulty,
                "mock_test_set_id": test_set_id,
                "created_by": admin_user.get("email"),
                "created_at": datetime.now(timezone.utc)
            }
            
            await db.questions.insert_one(question_doc)
            question_ids.append(question_id)
        except Exception as e:
            errors.append(f"Question {idx}: {str(e)}")
    
    # Create the mock test set record
    test_set_doc = {
        "id": test_set_id,
        "name": test_set.test_name,
        "subject_id": test_set.subject_id,
        "question_ids": question_ids,
        "question_count": len(question_ids),
        "created_by": admin_user.get("email"),
        "created_at": datetime.now(timezone.utc)
    }
    
    await db.mock_test_sets.insert_one(test_set_doc)
    
    return {
        "success": True,
        "test_set_id": test_set_id,
        "questions_added": len(question_ids),
        "errors": errors if errors else None
    }

@api_router.post("/admin/mock-test-sets/import-text")
async def admin_import_mock_test_from_text(request: Request):
    """
    Import mock test from text/TXT format (Admin only)
    
    Expected format (each question separated by blank lines):
    1. Question text here?
    A) Option 1
    B) Option 2
    C) Option 3
    D) Option 4
    Answer: B
    Explanation: Explanation text here.
    
    OR simple format:
    1. Question text?
    a. Option 1
    b. Option 2
    c. Option 3
    d. Option 4
    Ans: b
    """
    admin_user = await verify_admin(request)
    
    body = await request.json()
    text_content = body.get("content", "")
    test_name = body.get("test_name", f"Mock Test {datetime.now().strftime('%Y-%m-%d %H:%M')}")
    subject_id = body.get("subject_id", "general-knowledge")
    
    if not text_content.strip():
        raise HTTPException(status_code=400, detail="No content provided")
    
    # Parse the text content
    questions = []
    errors = []
    
    # Split by question numbers or double newlines
    import re
    
    # Try to split by question patterns
    question_blocks = re.split(r'\n\s*\n+|\n(?=\d+[\.\)]\s)', text_content.strip())
    question_blocks = [b.strip() for b in question_blocks if b.strip()]
    
    for idx, block in enumerate(question_blocks):
        try:
            lines = [l.strip() for l in block.split('\n') if l.strip()]
            if len(lines) < 5:
                continue
            
            # Extract question (first line, remove number prefix)
            question_text = re.sub(r'^\d+[\.\)]\s*', '', lines[0])
            
            # Extract options
            options = []
            answer_idx = 0
            explanation = ""
            
            for line in lines[1:]:
                # Check for options (A), a., A., etc.)
                option_match = re.match(r'^[A-Da-d][\.\)]\s*(.+)', line)
                if option_match:
                    options.append(option_match.group(1))
                # Check for answer
                elif line.lower().startswith(('answer:', 'ans:', 'correct:')):
                    answer_text = re.sub(r'^(answer|ans|correct)[:\s]+', '', line, flags=re.IGNORECASE).strip()
                    # Map A/B/C/D or a/b/c/d to index
                    answer_map = {'a': 0, 'b': 1, 'c': 2, 'd': 3, 'A': 0, 'B': 1, 'C': 2, 'D': 3}
                    if answer_text in answer_map:
                        answer_idx = answer_map[answer_text]
                    elif answer_text.isdigit():
                        answer_idx = int(answer_text) - 1
                # Check for explanation
                elif line.lower().startswith(('explanation:', 'exp:')):
                    explanation = re.sub(r'^(explanation|exp)[:\s]+', '', line, flags=re.IGNORECASE).strip()
            
            if len(options) >= 4 and question_text:
                questions.append({
                    "question": question_text,
                    "options": options[:4],
                    "correct_answer": min(answer_idx, len(options) - 1),
                    "explanation": explanation,
                    "subject_id": subject_id,
                    "subtopic": test_name,
                    "difficulty": "medium"
                })
        except Exception as e:
            errors.append(f"Block {idx}: {str(e)}")
    
    if not questions:
        raise HTTPException(status_code=400, detail="No valid questions found in the text. Please check the format.")
    
    # Create the mock test set
    test_set_id = str(uuid.uuid4())
    question_ids = []
    
    for q in questions:
        question_id = str(uuid.uuid4())
        question_doc = {
            "id": question_id,
            "subject_id": q["subject_id"],
            "subtopic": q["subtopic"],
            "question": q["question"],
            "options": q["options"],
            "correct_answer": q["correct_answer"],
            "explanation": q["explanation"],
            "difficulty": q["difficulty"],
            "mock_test_set_id": test_set_id,
            "created_by": admin_user.get("email"),
            "created_at": datetime.now(timezone.utc)
        }
        await db.questions.insert_one(question_doc)
        question_ids.append(question_id)
    
    # Create the mock test set record
    test_set_doc = {
        "id": test_set_id,
        "name": test_name,
        "subject_id": subject_id,
        "question_ids": question_ids,
        "question_count": len(question_ids),
        "created_by": admin_user.get("email"),
        "created_at": datetime.now(timezone.utc)
    }
    
    await db.mock_test_sets.insert_one(test_set_doc)
    
    return {
        "success": True,
        "test_set_id": test_set_id,
        "test_name": test_name,
        "questions_added": len(question_ids),
        "total_parsed": len(question_blocks),
        "errors": errors if errors else None
    }

@api_router.delete("/admin/mock-test-sets/{test_set_id}")
async def admin_delete_mock_test_set(test_set_id: str, request: Request):
    """Delete a mock test set and its questions (Admin only)"""
    await verify_admin(request)
    
    test_set = await db.mock_test_sets.find_one({"id": test_set_id})
    if not test_set:
        raise HTTPException(status_code=404, detail="Mock test set not found")
    
    # Delete all questions in this set
    await db.questions.delete_many({"mock_test_set_id": test_set_id})
    
    # Delete the test set
    await db.mock_test_sets.delete_one({"id": test_set_id})
    
    return {"success": True, "message": f"Deleted test set and {len(test_set.get('question_ids', []))} questions"}

# Subjects endpoints
@api_router.get("/subjects", response_model=List[Subject])
async def get_subjects():
    subjects = await db.subjects.find().to_list(100)
    if not subjects:
        # Initialize subjects if empty
        for subj in SUBJECTS_DATA:
            await db.subjects.insert_one(subj)
        subjects = SUBJECTS_DATA
    return [Subject(**s) if isinstance(s, dict) else s for s in subjects]

@api_router.get("/subjects/{subject_id}")
async def get_subject(subject_id: str):
    subject = await db.subjects.find_one({"id": subject_id})
    if not subject:
        raise HTTPException(status_code=404, detail="Subject not found")
    return Subject(**subject)

# Questions endpoints
@api_router.get("/questions")
async def get_questions(subject_id: Optional[str] = None, limit: int = 50):
    query = {}
    if subject_id:
        query["subject_id"] = subject_id
    questions = await db.questions.find(query).to_list(limit)
    return serialize_doc(questions)

@api_router.get("/questions/{question_id}")
async def get_question(question_id: str):
    question = await db.questions.find_one({"id": question_id})
    if not question:
        raise HTTPException(status_code=404, detail="Question not found")
    return serialize_doc(question)

@api_router.post("/init-questions")
async def init_questions():
    """Initialize sample questions in the database"""
    count = await db.questions.count_documents({})
    if count == 0:
        for q in SAMPLE_QUESTIONS:
            q_obj = Question(**q)
            await db.questions.insert_one(q_obj.dict())
        return {"message": f"Initialized {len(SAMPLE_QUESTIONS)} questions"}
    return {"message": f"Questions already exist: {count}"}

# Flashcard/SRS endpoints
class ReviewInput(BaseModel):
    user_id: str
    question_id: str
    quality: int  # 0-5 scale (0-1: fail, 2: hard, 3: good, 4-5: easy)

@api_router.get("/flashcards/due/{user_id}")
async def get_due_flashcards(user_id: str, subject_id: Optional[str] = None, limit: int = 20):
    """Get flashcards due for review"""
    now = datetime.utcnow()
    query = {"user_id": user_id, "next_review": {"$lte": now}}
    if subject_id:
        query["subject_id"] = subject_id
    
    due_cards = await db.flashcard_progress.find(query).to_list(limit)
    due_cards = serialize_doc(due_cards)
    
    # If no due cards, get new questions
    if not due_cards:
        existing_ids = await db.flashcard_progress.distinct("question_id", {"user_id": user_id})
        q_query = {"id": {"$nin": existing_ids}}
        if subject_id:
            q_query["subject_id"] = subject_id
        new_questions = await db.questions.find(q_query).to_list(limit)
        
        # Create progress entries for new questions
        for q in new_questions:
            progress = FlashcardProgress(
                user_id=user_id,
                question_id=q["id"],
                subject_id=q["subject_id"]
            )
            await db.flashcard_progress.insert_one(progress.dict())
            due_cards.append(progress.dict())
    
    # Fetch full question data
    result = []
    for card in due_cards:
        question = await db.questions.find_one({"id": card["question_id"]})
        if question:
            result.append({**serialize_doc(card), "question": serialize_doc(question)})
    
    return result

@api_router.post("/flashcards/review")
async def review_flashcard(review: ReviewInput):
    """Process a flashcard review using SM-2 algorithm"""
    progress = await db.flashcard_progress.find_one({
        "user_id": review.user_id,
        "question_id": review.question_id
    })
    
    if not progress:
        # Create new progress
        question = await db.questions.find_one({"id": review.question_id})
        if not question:
            raise HTTPException(status_code=404, detail="Question not found")
        progress = FlashcardProgress(
            user_id=review.user_id,
            question_id=review.question_id,
            subject_id=question["subject_id"]
        ).dict()
    
    # SM-2 Algorithm
    quality = review.quality
    ease_factor = progress.get("ease_factor", 2.5)
    interval = progress.get("interval", 1)
    repetitions = progress.get("repetitions", 0)
    
    if quality < 3:  # Failed
        repetitions = 0
        interval = 1
    else:
        if repetitions == 0:
            interval = 1
        elif repetitions == 1:
            interval = 3
        else:
            interval = round(interval * ease_factor)
        repetitions += 1
    
    # Update ease factor
    ease_factor = max(1.3, ease_factor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)))
    
    next_review = datetime.utcnow() + timedelta(days=interval)
    
    update_data = {
        "ease_factor": ease_factor,
        "interval": interval,
        "repetitions": repetitions,
        "next_review": next_review,
        "last_reviewed": datetime.utcnow(),
        "times_reviewed": progress.get("times_reviewed", 0) + 1,
        "correct_count": progress.get("correct_count", 0) + (1 if quality >= 3 else 0)
    }
    
    await db.flashcard_progress.update_one(
        {"user_id": review.user_id, "question_id": review.question_id},
        {"$set": update_data},
        upsert=True
    )
    
    # Update user stats
    await update_user_stats(review.user_id, quality >= 3)
    
    return {"success": True, "next_review": next_review, "interval": interval}

async def update_user_stats(user_id: str, correct: bool):
    """Update user statistics after review"""
    stats = await db.user_stats.find_one({"user_id": user_id})
    today = datetime.utcnow().date()
    
    if not stats:
        stats = UserStats(user_id=user_id).dict()
    
    stats["total_cards_reviewed"] = stats.get("total_cards_reviewed", 0) + 1
    
    last_study = stats.get("last_study_date")
    if last_study:
        if isinstance(last_study, datetime):
            last_study = last_study.date()
        days_diff = (today - last_study).days
        if days_diff == 1:
            stats["current_streak"] = stats.get("current_streak", 0) + 1
        elif days_diff > 1:
            stats["current_streak"] = 1
    else:
        stats["current_streak"] = 1
    
    stats["longest_streak"] = max(stats.get("longest_streak", 0), stats.get("current_streak", 1))
    stats["last_study_date"] = datetime.utcnow()
    
    await db.user_stats.update_one(
        {"user_id": user_id},
        {"$set": stats},
        upsert=True
    )

# Mock Test endpoints
@api_router.post("/mock-test/start")
async def start_mock_test(user_id: str, test_number: int):
    """Start a new mock test with 50 random questions"""
    # Get random questions from all subjects (proportional to marks)
    all_questions = []
    for subj in SUBJECTS_DATA:
        q_count = subj["marks"] // 2  # 2 marks per question
        questions = await db.questions.find({"subject_id": subj["id"]}).to_list(100)
        if questions:
            selected = random.sample(questions, min(q_count, len(questions)))
            all_questions.extend([q["id"] for q in selected])
    
    # Fill remaining with random if needed
    if len(all_questions) < 50:
        remaining = await db.questions.find({"id": {"$nin": all_questions}}).to_list(50 - len(all_questions))
        all_questions.extend([q["id"] for q in remaining])
    
    random.shuffle(all_questions)
    
    test = MockTestAttempt(
        user_id=user_id,
        test_number=test_number,
        questions=all_questions[:50]
    )
    
    await db.mock_tests.insert_one(test.dict())
    
    # Fetch questions
    questions_data = []
    for qid in test.questions:
        q = await db.questions.find_one({"id": qid})
        if q:
            questions_data.append(q)
    
    return {"test_id": test.id, "questions": serialize_doc(questions_data)}

class MockTestSubmitRequest(BaseModel):
    answers: Dict[str, int]
    time_taken: int

@api_router.post("/mock-test/submit")
async def submit_mock_test(test_id: str, request: MockTestSubmitRequest):
    """Submit mock test answers"""
    test = await db.mock_tests.find_one({"id": test_id})
    if not test:
        raise HTTPException(status_code=404, detail="Test not found")
    
    answers = request.answers
    time_taken = request.time_taken
    
    # Calculate score
    score = 0
    results = []
    for qid, answer in answers.items():
        question = await db.questions.find_one({"id": qid})
        if question:
            is_correct = question["correct_answer"] == answer
            if is_correct:
                score += 2
            results.append({
                "question_id": qid,
                "selected": answer,
                "correct": question["correct_answer"],
                "is_correct": is_correct,
                "explanation": question["explanation"]
            })
    
    await db.mock_tests.update_one(
        {"id": test_id},
        {"$set": {
            "answers": answers,
            "score": score,
            "time_taken": time_taken,
            "completed": True,
            "completed_at": datetime.utcnow()
        }}
    )
    
    # Update user stats
    await db.user_stats.update_one(
        {"user_id": test["user_id"]},
        {"$inc": {"mock_tests_completed": 1}},
        upsert=True
    )
    
    return {"score": score, "total": 100, "results": results}

@api_router.get("/mock-test/history/{user_id}")
async def get_mock_test_history(user_id: str):
    tests = await db.mock_tests.find({"user_id": user_id, "completed": True}).to_list(100)
    return serialize_doc(tests)

# Quick Quiz endpoints
@api_router.post("/quiz/start")
async def start_quiz(user_id: str, quiz_number: int):
    """Start a quick quiz with 20 random questions"""
    questions = await db.questions.find().to_list(200)
    selected = random.sample(questions, min(20, len(questions)))
    
    quiz = QuizAttempt(
        user_id=user_id,
        quiz_number=quiz_number,
        questions=[q["id"] for q in selected]
    )
    
    await db.quizzes.insert_one(quiz.dict())
    
    return {"quiz_id": quiz.id, "questions": serialize_doc(selected)}

@api_router.post("/quiz/answer")
async def answer_quiz_question(quiz_id: str, question_id: str, answer: int):
    """Answer a single quiz question with instant feedback"""
    question = await db.questions.find_one({"id": question_id})
    if not question:
        raise HTTPException(status_code=404, detail="Question not found")
    
    is_correct = question["correct_answer"] == answer
    
    await db.quizzes.update_one(
        {"id": quiz_id},
        {
            "$set": {f"answers.{question_id}": answer},
            "$inc": {"correct_count": 1 if is_correct else 0}
        }
    )
    
    return {
        "is_correct": is_correct,
        "correct_answer": question["correct_answer"],
        "explanation": question["explanation"]
    }

@api_router.post("/quiz/complete")
async def complete_quiz(quiz_id: str):
    """Mark quiz as complete"""
    quiz = await db.quizzes.find_one({"id": quiz_id})
    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz not found")
    
    await db.quizzes.update_one({"id": quiz_id}, {"$set": {"completed": True}})
    
    await db.user_stats.update_one(
        {"user_id": quiz["user_id"]},
        {"$inc": {"quizzes_completed": 1}},
        upsert=True
    )
    
    return {"success": True, "correct_count": quiz.get("correct_count", 0)}

# Analytics endpoints
@api_router.get("/stats/{user_id}")
async def get_user_stats(user_id: str):
    stats = await db.user_stats.find_one({"user_id": user_id})
    if not stats:
        new_stats = UserStats(user_id=user_id).dict()
        await db.user_stats.insert_one(new_stats.copy())  # Insert a copy
        stats = new_stats  # Use original dict without _id
    else:
        stats = serialize_doc(stats)
    
    # Calculate subject progress
    subject_progress = {}
    for subj in SUBJECTS_DATA:
        total = await db.questions.count_documents({"subject_id": subj["id"]})
        reviewed = await db.flashcard_progress.count_documents({
            "user_id": user_id,
            "subject_id": subj["id"],
            "times_reviewed": {"$gt": 0}
        })
        mastered = await db.flashcard_progress.count_documents({
            "user_id": user_id,
            "subject_id": subj["id"],
            "repetitions": {"$gte": 3}
        })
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
    
    # Mock test performance
    mock_tests = await db.mock_tests.find({"user_id": user_id, "completed": True}).to_list(100)
    avg_score = sum(t.get("score", 0) for t in mock_tests) / len(mock_tests) if mock_tests else 0
    
    # Quiz performance
    quizzes = await db.quizzes.find({"user_id": user_id, "completed": True}).to_list(100)
    quiz_accuracy = sum(q.get("correct_count", 0) for q in quizzes) / (len(quizzes) * 20) * 100 if quizzes else 0
    
    return {
        **stats,
        "mock_test_avg_score": round(avg_score, 1),
        "quiz_accuracy": round(quiz_accuracy, 1),
        "total_mock_tests": len(mock_tests),
        "total_quizzes": len(quizzes)
    }

# Include router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("startup")
async def startup_event():
    # Initialize subjects and questions on startup
    subjects_count = await db.subjects.count_documents({})
    if subjects_count == 0:
        for subj in SUBJECTS_DATA:
            await db.subjects.insert_one(subj)
        logger.info("Initialized subjects")
    
    questions_count = await db.questions.count_documents({})
    if questions_count == 0:
        for q in SAMPLE_QUESTIONS:
            q_obj = Question(**q)
            await db.questions.insert_one(q_obj.dict())
        logger.info(f"Initialized {len(SAMPLE_QUESTIONS)} questions")

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
