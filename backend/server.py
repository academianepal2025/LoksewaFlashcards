from fastapi import FastAPI, APIRouter, HTTPException, Request, Response, Depends, Cookie
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from supabase import create_client, Client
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

# Supabase connection
SUPABASE_URL = os.environ.get('SUPABASE_URL', 'https://fbcmzbeiblguowwkhnpl.supabase.co')
SUPABASE_KEY = os.environ.get('SUPABASE_KEY', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZiY216YmVpYmxndW93d2tobnBsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjkzMTg2MzMsImV4cCI6MjA4NDg5NDYzM30.FZVlue4n8dIy21SkWsUE9gqKWxQq9b5q1KnAUZJPwBE')

supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)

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

class SyncUserRequest(BaseModel):
    supabase_user_id: str
    email: str
    name: str
    picture: Optional[str] = None
    access_token: str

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
        result = supabase.table("user_sessions").select("*").eq("session_token", token).execute()
        if not result.data:
            return None
        
        session = result.data[0]
        expires_at = datetime.fromisoformat(session["expires_at"].replace('Z', '+00:00'))
        
        if expires_at < datetime.now(timezone.utc):
            return None
        
        user_result = supabase.table("users").select("*").eq("user_id", session["user_id"]).execute()
        if user_result.data:
            return user_result.data[0]
        return None
    except Exception as e:
        logger.error(f"Error getting current user: {e}")
        return None

async def require_auth(request: Request, session_token: Optional[str] = Cookie(None)) -> dict:
    """Require authentication"""
    user = await get_current_user(request, session_token)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return user

async def verify_admin(request: Request) -> dict:
    """Verify if the requesting user is an admin"""
    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing or invalid authorization header")
    
    session_token = auth_header.replace("Bearer ", "")
    
    try:
        result = supabase.table("user_sessions").select("*").eq("session_token", session_token).execute()
        if not result.data:
            raise HTTPException(status_code=401, detail="Invalid session token")
        
        session = result.data[0]
        expires_at = datetime.fromisoformat(session["expires_at"].replace('Z', '+00:00'))
        
        if expires_at < datetime.now(timezone.utc):
            raise HTTPException(status_code=401, detail="Session expired")
        
        user_result = supabase.table("users").select("*").eq("user_id", session["user_id"]).execute()
        if not user_result.data:
            raise HTTPException(status_code=401, detail="User not found")
        
        user = user_result.data[0]
        if user.get("email") not in ADMIN_EMAILS:
            raise HTTPException(status_code=403, detail="Admin access required")
        
        return user
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Admin verification error: {e}")
        raise HTTPException(status_code=500, detail="Authentication error")

# ==================== API ENDPOINTS ====================

@api_router.get("/")
async def root():
    return {"message": "LokSewa Flashcards API", "version": "2.0", "database": "Supabase"}

# ==================== AUTH ENDPOINTS ====================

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
            
            user_id = f"user_{uuid.uuid4().hex[:12]}"
            now = datetime.now(timezone.utc)
            
            # Check if user exists
            existing = supabase.table("users").select("*").eq("email", session_data.email).execute()
            
            if existing.data:
                user_id = existing.data[0]["user_id"]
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
                supabase.table("users").insert(new_user).execute()
                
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
                supabase.table("user_stats").insert(user_stats).execute()
            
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
            supabase.table("user_sessions").delete().eq("user_id", user_id).execute()
            supabase.table("user_sessions").insert(session).execute()
            
            response.set_cookie(
                key="session_token",
                value=session_data.session_token,
                httponly=True,
                secure=True,
                samesite="none",
                max_age=7 * 24 * 60 * 60,
                path="/"
            )
            
            user_doc = supabase.table("users").select("*").eq("user_id", user_id).execute()
            
            return {
                "user": user_doc.data[0] if user_doc.data else None,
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
    return user

@api_router.get("/auth/check")
async def check_auth(request: Request, session_token: Optional[str] = Cookie(None)):
    """Check if user is authenticated"""
    user = await get_current_user(request, session_token)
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
        supabase.table("user_sessions").delete().eq("session_token", token).execute()
    
    response.delete_cookie(key="session_token", path="/")
    return {"success": True}

@api_router.post("/auth/sync-user")
async def sync_user(request: Request, user_data: SyncUserRequest, response: Response):
    """Sync Supabase Auth user to our users table"""
    try:
        # Use full supabase user id to avoid truncation issues
        user_id = f"user_{user_data.supabase_user_id.replace('-', '')[:16]}"
        now = datetime.now(timezone.utc)
        
        # Check if user exists by email
        existing = supabase.table("users").select("*").eq("email", user_data.email).execute()
        
        if existing.data:
            # User exists, update and return
            user_id = existing.data[0]["user_id"]
            
            # Update user info if changed
            supabase.table("users").update({
                "name": user_data.name,
                "picture": user_data.picture
            }).eq("user_id", user_id).execute()
            
        else:
            # Create new user
            trial_end = (now + timedelta(days=FREE_TRIAL_DAYS)).isoformat()
            new_user = {
                "user_id": user_id,
                "email": user_data.email,
                "name": user_data.name,
                "picture": user_data.picture,
                "created_at": now.isoformat(),
                "subscription_status": SubscriptionStatus.FREE_TRIAL,
                "trial_end_date": trial_end,
                "premium_activated_at": None,
                "supabase_user_id": user_data.supabase_user_id
            }
            
            try:
                supabase.table("users").insert(new_user).execute()
            except Exception as insert_error:
                logger.error(f"Failed to insert user: {insert_error}")
                # Try to find user by supabase_user_id as fallback
                existing_by_supabase = supabase.table("users").select("*").eq("supabase_user_id", user_data.supabase_user_id).execute()
                if existing_by_supabase.data:
                    user_id = existing_by_supabase.data[0]["user_id"]
                else:
                    raise insert_error
            
            # Initialize user stats only if user was just created
            if not existing.data:
                try:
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
                    supabase.table("user_stats").insert(user_stats).execute()
                except Exception as stats_error:
                    logger.warning(f"Failed to create user stats (may already exist): {stats_error}")
        
        # Create/update session
        expires_at = (now + timedelta(days=7)).isoformat()
        session = {
            "id": str(uuid.uuid4()),
            "user_id": user_id,
            "session_token": user_data.access_token,
            "expires_at": expires_at,
            "created_at": now.isoformat()
        }
        
        # Delete old sessions
        supabase.table("user_sessions").delete().eq("user_id", user_id).execute()
        supabase.table("user_sessions").insert(session).execute()
        
        # Get updated user
        user_doc = supabase.table("users").select("*").eq("user_id", user_id).execute()
        
        response.set_cookie(
            key="session_token",
            value=user_data.access_token,
            httponly=True,
            secure=True,
            samesite="none",
            max_age=7 * 24 * 60 * 60,
            path="/"
        )
        
        return {
            "success": True,
            "user": user_doc.data[0] if user_doc.data else None,
            "session_token": user_data.access_token
        }
        
    except Exception as e:
        logger.error(f"User sync failed: {e}")
        raise HTTPException(status_code=500, detail=f"User sync failed: {str(e)}")

# ==================== SUBSCRIPTION ENDPOINTS ====================

@api_router.get("/subscription/status/{user_id}")
async def get_subscription_status_endpoint(user_id: str):
    """Get subscription status for a user"""
    result = supabase.table("users").select("*").eq("user_id", user_id).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="User not found")
    
    return get_subscription_status_dict(result.data[0])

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
    existing = supabase.table("payment_receipts").select("*").eq("user_id", user["user_id"]).eq("status", "pending").execute()
    if existing.data:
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
    
    supabase.table("payment_receipts").insert(receipt).execute()
    supabase.table("users").update({"subscription_status": SubscriptionStatus.PAYMENT_PENDING}).eq("user_id", user["user_id"]).execute()
    
    return {"success": True, "message": "Receipt uploaded successfully.", "receipt_id": receipt_id}

@api_router.get("/subscription/receipt-status/{user_id}")
async def get_receipt_status(user_id: str):
    """Get status of user's payment receipt"""
    result = supabase.table("payment_receipts").select("id, status, submitted_at, reviewed_at").eq("user_id", user_id).order("submitted_at", desc=True).limit(1).execute()
    
    if not result.data:
        return {"has_receipt": False, "status": None}
    
    receipt = result.data[0]
    return {
        "has_receipt": True,
        "receipt_id": receipt["id"],
        "status": receipt["status"],
        "submitted_at": receipt["submitted_at"],
        "reviewed_at": receipt["reviewed_at"]
    }

# ==================== ADMIN ENDPOINTS ====================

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
    """Get all pending payment receipts"""
    await verify_admin(request)
    
    result = supabase.table("payment_receipts").select("*").eq("status", "pending").order("submitted_at", desc=True).execute()
    
    receipts = result.data or []
    for receipt in receipts:
        user_result = supabase.table("users").select("name, picture").eq("user_id", receipt["user_id"]).execute()
        if user_result.data:
            receipt["user_name"] = user_result.data[0].get("name", "Unknown")
            receipt["user_picture"] = user_result.data[0].get("picture")
    
    return receipts

@api_router.get("/admin/all-payments")
async def get_all_payments(request: Request, status: Optional[str] = None):
    """Get all payment receipts"""
    await verify_admin(request)
    
    query = supabase.table("payment_receipts").select("*")
    if status:
        query = query.eq("status", status)
    
    result = query.order("submitted_at", desc=True).execute()
    
    receipts = result.data or []
    for receipt in receipts:
        user_result = supabase.table("users").select("name, picture").eq("user_id", receipt["user_id"]).execute()
        if user_result.data:
            receipt["user_name"] = user_result.data[0].get("name", "Unknown")
            receipt["user_picture"] = user_result.data[0].get("picture")
    
    return receipts

@api_router.post("/admin/approve-payment/{receipt_id}")
async def approve_payment(receipt_id: str, request: Request):
    """Approve a payment receipt"""
    admin_user = await verify_admin(request)
    
    result = supabase.table("payment_receipts").select("*").eq("id", receipt_id).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Receipt not found")
    
    receipt = result.data[0]
    now = datetime.now(timezone.utc).isoformat()
    
    supabase.table("payment_receipts").update({
        "status": "approved",
        "reviewed_at": now,
        "reviewed_by": admin_user.get("email")
    }).eq("id", receipt_id).execute()
    
    supabase.table("users").update({
        "subscription_status": SubscriptionStatus.PREMIUM,
        "premium_activated_at": now
    }).eq("user_id", receipt["user_id"]).execute()
    
    return {"success": True, "message": f"Premium activated for {receipt['email']}"}

@api_router.post("/admin/reject-payment/{receipt_id}")
async def reject_payment(receipt_id: str, request: Request, reason: str = "Invalid receipt"):
    """Reject a payment receipt"""
    admin_user = await verify_admin(request)
    
    result = supabase.table("payment_receipts").select("*").eq("id", receipt_id).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Receipt not found")
    
    receipt = result.data[0]
    now = datetime.now(timezone.utc).isoformat()
    
    supabase.table("payment_receipts").update({
        "status": "rejected",
        "reviewed_at": now,
        "reviewed_by": admin_user.get("email"),
        "rejection_reason": reason
    }).eq("id", receipt_id).execute()
    
    supabase.table("users").update({
        "subscription_status": SubscriptionStatus.TRIAL_EXPIRED
    }).eq("user_id", receipt["user_id"]).execute()
    
    return {"success": True, "message": f"Payment rejected for {receipt['email']}"}

@api_router.get("/admin/stats")
async def admin_get_dashboard_stats(request: Request):
    """Get dashboard statistics"""
    await verify_admin(request)
    
    total_users = len(supabase.table("users").select("id").execute().data or [])
    premium_users = len(supabase.table("users").select("id").eq("subscription_status", "premium").execute().data or [])
    trial_users = len(supabase.table("users").select("id").eq("subscription_status", "free_trial").execute().data or [])
    pending_payments = len(supabase.table("payment_receipts").select("id").eq("status", "pending").execute().data or [])
    total_questions = len(supabase.table("questions").select("id").execute().data or [])
    
    return {
        "users": {
            "total": total_users,
            "premium": premium_users,
            "trial": trial_users,
            "expired": total_users - premium_users - trial_users
        },
        "content": {"total_questions": total_questions},
        "pending_payments": pending_payments
    }

@api_router.get("/admin/users")
async def admin_get_all_users(request: Request):
    """Get all users"""
    await verify_admin(request)
    
    result = supabase.table("users").select("*").order("created_at", desc=True).execute()
    return result.data or []

@api_router.get("/admin/users/{user_id}")
async def admin_get_user_details(user_id: str, request: Request):
    """Get detailed user info"""
    await verify_admin(request)
    
    result = supabase.table("users").select("*").eq("user_id", user_id).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="User not found")
    
    user = result.data[0]
    
    stats = supabase.table("user_stats").select("*").eq("user_id", user_id).execute()
    user["stats"] = stats.data[0] if stats.data else None
    
    receipts = supabase.table("payment_receipts").select("*").eq("user_id", user_id).execute()
    user["payment_receipts"] = receipts.data or []
    
    return user

@api_router.post("/admin/users/{user_id}/set-premium")
async def admin_set_user_premium(user_id: str, request: Request):
    """Set user to premium status"""
    admin_user = await verify_admin(request)
    
    result = supabase.table("users").select("email").eq("user_id", user_id).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="User not found")
    
    now = datetime.now(timezone.utc).isoformat()
    supabase.table("users").update({
        "subscription_status": SubscriptionStatus.PREMIUM,
        "premium_activated_at": now,
        "premium_activated_by": admin_user.get("email")
    }).eq("user_id", user_id).execute()
    
    return {"success": True, "message": f"User {result.data[0]['email']} is now premium"}

@api_router.post("/admin/users/{user_id}/revoke-premium")
async def admin_revoke_user_premium(user_id: str, request: Request):
    """Revoke user premium status"""
    await verify_admin(request)
    
    result = supabase.table("users").select("email").eq("user_id", user_id).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="User not found")
    
    supabase.table("users").update({
        "subscription_status": SubscriptionStatus.TRIAL_EXPIRED
    }).eq("user_id", user_id).execute()
    
    return {"success": True, "message": f"Premium revoked for {result.data[0]['email']}"}

@api_router.delete("/admin/users/{user_id}")
async def admin_delete_user(user_id: str, request: Request):
    """Delete a user and all their data"""
    await verify_admin(request)
    
    result = supabase.table("users").select("email").eq("user_id", user_id).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="User not found")
    
    email = result.data[0]["email"]
    
    supabase.table("users").delete().eq("user_id", user_id).execute()
    supabase.table("user_stats").delete().eq("user_id", user_id).execute()
    supabase.table("user_sessions").delete().eq("user_id", user_id).execute()
    supabase.table("flashcard_progress").delete().eq("user_id", user_id).execute()
    supabase.table("mock_tests").delete().eq("user_id", user_id).execute()
    supabase.table("quizzes").delete().eq("user_id", user_id).execute()
    supabase.table("payment_receipts").delete().eq("user_id", user_id).execute()
    
    return {"success": True, "message": f"User {email} and all data deleted"}

# ==================== ADMIN CMS ENDPOINTS ====================

@api_router.get("/admin/questions")
async def admin_get_questions(request: Request, subject_id: Optional[str] = None, limit: int = 100):
    """Get all questions for admin"""
    await verify_admin(request)
    
    query = supabase.table("questions").select("*")
    if subject_id:
        query = query.eq("subject_id", subject_id)
    
    result = query.limit(limit).execute()
    return result.data or []

@api_router.get("/admin/questions/count")
async def admin_get_questions_count(request: Request):
    """Get question count per subject"""
    await verify_admin(request)
    
    counts = {}
    for subj in SUBJECTS_DATA:
        result = supabase.table("questions").select("id").eq("subject_id", subj["id"]).execute()
        counts[subj["id"]] = {"name": subj["name"], "count": len(result.data or [])}
    
    total_result = supabase.table("questions").select("id").execute()
    return {"subjects": counts, "total": len(total_result.data or [])}

@api_router.post("/admin/questions/add")
async def admin_add_question(request: Request, question_data: QuestionInput):
    """Add a single question"""
    admin_user = await verify_admin(request)
    
    if question_data.subject_id not in [s["id"] for s in SUBJECTS_DATA]:
        raise HTTPException(status_code=400, detail="Invalid subject_id")
    
    if question_data.correct_answer < 0 or question_data.correct_answer >= len(question_data.options):
        raise HTTPException(status_code=400, detail="Invalid correct_answer")
    
    question_id = str(uuid.uuid4())
    question_doc = {
        "id": question_id,
        "subject_id": question_data.subject_id,
        "subtopic": question_data.subtopic,
        "question_text": question_data.question,
        "options": question_data.options,
        "correct_answer": question_data.correct_answer,
        "explanation": question_data.explanation,
        "difficulty": question_data.difficulty,
        "created_by": admin_user.get("email"),
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    supabase.table("questions").insert(question_doc).execute()
    return {"success": True, "question_id": question_id}

@api_router.post("/admin/questions/bulk")
async def admin_bulk_add_questions(request: Request, data: BulkQuestionsInput):
    """Add multiple questions at once"""
    admin_user = await verify_admin(request)
    
    valid_subject_ids = [s["id"] for s in SUBJECTS_DATA]
    added = 0
    errors = []
    
    for idx, q in enumerate(data.questions):
        try:
            if q.subject_id not in valid_subject_ids:
                errors.append(f"Question {idx}: Invalid subject_id")
                continue
            
            if q.correct_answer < 0 or q.correct_answer >= len(q.options):
                errors.append(f"Question {idx}: Invalid correct_answer")
                continue
            
            question_id = str(uuid.uuid4())
            question_doc = {
                "id": question_id,
                "subject_id": q.subject_id,
                "subtopic": q.subtopic,
                "question_text": q.question,
                "options": q.options,
                "correct_answer": q.correct_answer,
                "explanation": q.explanation,
                "difficulty": q.difficulty,
                "created_by": admin_user.get("email"),
                "created_at": datetime.now(timezone.utc).isoformat()
            }
            
            supabase.table("questions").insert(question_doc).execute()
            added += 1
        except Exception as e:
            errors.append(f"Question {idx}: {str(e)}")
    
    return {"success": True, "added": added, "total_submitted": len(data.questions), "errors": errors if errors else None}

@api_router.delete("/admin/questions/{question_id}")
async def admin_delete_question(question_id: str, request: Request):
    """Delete a question"""
    await verify_admin(request)
    
    result = supabase.table("questions").delete().eq("id", question_id).execute()
    return {"success": True, "message": "Question deleted"}

@api_router.get("/admin/subjects")
async def admin_get_subjects(request: Request):
    """Get all subjects with question counts"""
    await verify_admin(request)
    
    subjects_with_counts = []
    for subj in SUBJECTS_DATA:
        result = supabase.table("questions").select("id").eq("subject_id", subj["id"]).execute()
        subjects_with_counts.append({**subj, "question_count": len(result.data or [])})
    
    return subjects_with_counts

@api_router.get("/admin/mock-test-sets")
async def admin_get_mock_test_sets(request: Request):
    """Get all mock test sets"""
    await verify_admin(request)
    
    result = supabase.table("mock_test_sets").select("*").execute()
    return result.data or []

@api_router.post("/admin/mock-test-sets/import-text")
async def admin_import_mock_test_from_text(request: Request):
    """Import mock test from text format"""
    admin_user = await verify_admin(request)
    
    body = await request.json()
    text_content = body.get("content", "")
    test_name = body.get("test_name", f"Mock Test {datetime.now().strftime('%Y-%m-%d %H:%M')}")
    subject_id = body.get("subject_id", "geo-env")
    
    if not text_content.strip():
        raise HTTPException(status_code=400, detail="No content provided")
    
    import re
    questions = []
    question_blocks = re.split(r'\n\s*\n+|\n(?=\d+[\.\)]\s)', text_content.strip())
    question_blocks = [b.strip() for b in question_blocks if b.strip()]
    
    for idx, block in enumerate(question_blocks):
        try:
            lines = [l.strip() for l in block.split('\n') if l.strip()]
            if len(lines) < 5:
                continue
            
            question_text = re.sub(r'^\d+[\.\)]\s*', '', lines[0])
            options = []
            answer_idx = 0
            explanation = ""
            
            for line in lines[1:]:
                option_match = re.match(r'^[A-Da-d][\.\)]\s*(.+)', line)
                if option_match:
                    options.append(option_match.group(1))
                elif line.lower().startswith(('answer:', 'ans:', 'correct:')):
                    answer_text = re.sub(r'^(answer|ans|correct)[:\s]+', '', line, flags=re.IGNORECASE).strip()
                    answer_map = {'a': 0, 'b': 1, 'c': 2, 'd': 3, 'A': 0, 'B': 1, 'C': 2, 'D': 3}
                    if answer_text in answer_map:
                        answer_idx = answer_map[answer_text]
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
        except Exception:
            continue
    
    if not questions:
        raise HTTPException(status_code=400, detail="No valid questions found")
    
    test_set_id = str(uuid.uuid4())
    question_ids = []
    
    for q in questions:
        question_id = str(uuid.uuid4())
        question_doc = {
            "id": question_id,
            "subject_id": q["subject_id"],
            "subtopic": q["subtopic"],
            "question_text": q["question"],
            "options": q["options"],
            "correct_answer": q["correct_answer"],
            "explanation": q["explanation"],
            "difficulty": q["difficulty"],
            "mock_test_set_id": test_set_id,
            "created_by": admin_user.get("email"),
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        supabase.table("questions").insert(question_doc).execute()
        question_ids.append(question_id)
    
    test_set_doc = {
        "id": test_set_id,
        "name": test_name,
        "subject_id": subject_id,
        "question_ids": question_ids,
        "question_count": len(question_ids),
        "created_by": admin_user.get("email"),
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    supabase.table("mock_test_sets").insert(test_set_doc).execute()
    
    return {"success": True, "test_set_id": test_set_id, "test_name": test_name, "questions_added": len(question_ids)}

@api_router.delete("/admin/mock-test-sets/{test_set_id}")
async def admin_delete_mock_test_set(test_set_id: str, request: Request):
    """Delete a mock test set"""
    await verify_admin(request)
    
    supabase.table("questions").delete().eq("mock_test_set_id", test_set_id).execute()
    supabase.table("mock_test_sets").delete().eq("id", test_set_id).execute()
    
    return {"success": True, "message": "Mock test set deleted"}

# ==================== SUBJECTS & QUESTIONS ENDPOINTS ====================

@api_router.get("/subjects")
async def get_subjects():
    """Get all subjects"""
    result = supabase.table("subjects").select("*").execute()
    existing_ids = [s["id"] for s in (result.data or [])]
    
    # Check for any new subjects in SUBJECTS_DATA that aren't in the database
    for subj in SUBJECTS_DATA:
        if subj["id"] not in existing_ids:
            try:
                supabase.table("subjects").insert(subj).execute()
                logger.info(f"Added new subject: {subj['name']}")
            except Exception as e:
                logger.warning(f"Failed to add subject {subj['id']}: {e}")
    
    # Re-fetch to get all subjects including newly added
    result = supabase.table("subjects").select("*").execute()
    if not result.data:
        # Initialize all subjects if empty
        for subj in SUBJECTS_DATA:
            try:
                supabase.table("subjects").insert(subj).execute()
            except Exception:
                pass
        return SUBJECTS_DATA
    return result.data

@api_router.get("/subjects/{subject_id}")
async def get_subject(subject_id: str):
    """Get subject by ID"""
    result = supabase.table("subjects").select("*").eq("id", subject_id).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Subject not found")
    return result.data[0]

@api_router.get("/questions")
async def get_questions(subject_id: Optional[str] = None, limit: int = 50):
    """Get questions"""
    query = supabase.table("questions").select("*")
    if subject_id:
        query = query.eq("subject_id", subject_id)
    
    result = query.limit(limit).execute()
    return result.data or []

@api_router.get("/questions/{question_id}")
async def get_question(question_id: str):
    """Get question by ID"""
    result = supabase.table("questions").select("*").eq("id", question_id).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Question not found")
    return result.data[0]

@api_router.post("/init-questions")
async def init_questions():
    """Initialize sample questions"""
    result = supabase.table("questions").select("id").limit(1).execute()
    if result.data:
        total = len(supabase.table("questions").select("id").execute().data or [])
        return {"message": f"Questions already exist: {total}"}
    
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
        supabase.table("questions").insert(question_doc).execute()
    
    return {"message": f"Initialized {len(SAMPLE_QUESTIONS)} questions"}

# ==================== FLASHCARD ENDPOINTS ====================

@api_router.get("/flashcards/due/{user_id}")
async def get_due_flashcards(user_id: str, subject_id: Optional[str] = None, limit: int = 20):
    """Get flashcards due for review"""
    now = datetime.utcnow().isoformat()
    
    query = supabase.table("flashcard_progress").select("*").eq("user_id", user_id).lte("next_review", now)
    if subject_id:
        query = query.eq("subject_id", subject_id)
    
    due_result = query.limit(limit).execute()
    due_cards = due_result.data or []
    
    if not due_cards:
        # Get existing question IDs for this user
        existing_result = supabase.table("flashcard_progress").select("question_id").eq("user_id", user_id).execute()
        existing_ids = [r["question_id"] for r in (existing_result.data or [])]
        
        # Get new questions
        q_query = supabase.table("questions").select("*")
        if subject_id:
            q_query = q_query.eq("subject_id", subject_id)
        
        new_questions_result = q_query.limit(limit).execute()
        new_questions = [q for q in (new_questions_result.data or []) if q["id"] not in existing_ids][:limit]
        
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
            supabase.table("flashcard_progress").insert(progress).execute()
            due_cards.append(progress)
    
    result = []
    for card in due_cards:
        q_result = supabase.table("questions").select("*").eq("id", card["question_id"]).execute()
        if q_result.data:
            result.append({**card, "question": q_result.data[0]})
    
    return result

@api_router.post("/flashcards/review")
async def review_flashcard(review: ReviewInput):
    """Process a flashcard review using SM-2 algorithm"""
    result = supabase.table("flashcard_progress").select("*").eq("user_id", review.user_id).eq("question_id", review.question_id).execute()
    
    if not result.data:
        q_result = supabase.table("questions").select("*").eq("id", review.question_id).execute()
        if not q_result.data:
            raise HTTPException(status_code=404, detail="Question not found")
        
        progress = {
            "id": str(uuid.uuid4()),
            "user_id": review.user_id,
            "question_id": review.question_id,
            "subject_id": q_result.data[0]["subject_id"],
            "ease_factor": 2.5,
            "interval": 1,
            "repetitions": 0,
            "next_review": datetime.utcnow().isoformat(),
            "last_reviewed": None,
            "times_reviewed": 0,
            "correct_count": 0
        }
        supabase.table("flashcard_progress").insert(progress).execute()
    else:
        progress = result.data[0]
    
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
    
    update_data = {
        "ease_factor": ease_factor,
        "interval": interval,
        "repetitions": repetitions,
        "next_review": next_review,
        "last_reviewed": datetime.utcnow().isoformat(),
        "times_reviewed": progress["times_reviewed"] + 1,
        "correct_count": progress["correct_count"] + (1 if quality >= 3 else 0)
    }
    
    supabase.table("flashcard_progress").update(update_data).eq("id", progress["id"]).execute()
    
    # Update user stats
    stats_result = supabase.table("user_stats").select("*").eq("user_id", review.user_id).execute()
    if stats_result.data:
        stats = stats_result.data[0]
        supabase.table("user_stats").update({
            "total_cards_reviewed": stats["total_cards_reviewed"] + 1,
            "last_study_date": datetime.utcnow().isoformat()
        }).eq("user_id", review.user_id).execute()
    
    return {"success": True, "next_review": next_review, "interval": interval}

# ==================== MOCK TEST ENDPOINTS ====================

@api_router.post("/mock-test/start")
async def start_mock_test(user_id: str, test_number: int):
    """Start a mock test"""
    # Get questions proportionally by marks
    all_questions = []
    for subj in SUBJECTS_DATA:
        count = int((subj["marks"] / 100) * 50)
        result = supabase.table("questions").select("id").eq("subject_id", subj["id"]).execute()
        subj_questions = result.data or []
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
    
    supabase.table("mock_tests").insert(test).execute()
    
    # Fetch full question data
    full_questions = []
    for q_id in questions:
        q_result = supabase.table("questions").select("*").eq("id", q_id).execute()
        if q_result.data:
            full_questions.append(q_result.data[0])
    
    return {"test_id": test_id, "questions": full_questions, "total_time": 45 * 60}

@api_router.post("/mock-test/submit")
async def submit_mock_test(test_id: str, request: Request):
    """Submit mock test answers"""
    body = await request.json()
    answers = body.get("answers", {})
    time_taken = body.get("time_taken", 0)
    
    result = supabase.table("mock_tests").select("*").eq("id", test_id).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Test not found")
    
    test = result.data[0]
    
    # Calculate score
    score = 0
    results = []
    for q_id in test["questions"]:
        q_result = supabase.table("questions").select("*").eq("id", q_id).execute()
        if q_result.data:
            question = q_result.data[0]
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
    
    supabase.table("mock_tests").update({
        "answers": answers,
        "score": score,
        "time_taken": time_taken,
        "completed": True,
        "completed_at": datetime.utcnow().isoformat()
    }).eq("id", test_id).execute()
    
    # Update user stats
    stats_result = supabase.table("user_stats").select("*").eq("user_id", test["user_id"]).execute()
    if stats_result.data:
        supabase.table("user_stats").update({
            "mock_tests_completed": stats_result.data[0]["mock_tests_completed"] + 1
        }).eq("user_id", test["user_id"]).execute()
    
    return {"score": score, "total": len(test["questions"]) * 2, "results": results}

@api_router.get("/mock-test/history/{user_id}")
async def get_mock_test_history(user_id: str):
    """Get mock test history"""
    result = supabase.table("mock_tests").select("*").eq("user_id", user_id).eq("completed", True).order("completed_at", desc=True).execute()
    return result.data or []

# ==================== QUIZ ENDPOINTS ====================

@api_router.post("/quiz/start")
async def start_quiz(user_id: str, quiz_number: int):
    """Start a quick quiz"""
    result = supabase.table("questions").select("id").execute()
    all_questions = [q["id"] for q in (result.data or [])]
    random.shuffle(all_questions)
    questions = all_questions[:20]
    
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
    
    supabase.table("quizzes").insert(quiz).execute()
    
    full_questions = []
    for q_id in questions:
        q_result = supabase.table("questions").select("*").eq("id", q_id).execute()
        if q_result.data:
            full_questions.append(q_result.data[0])
    
    return {"quiz_id": quiz_id, "questions": full_questions}

@api_router.post("/quiz/answer")
async def answer_quiz_question(quiz_id: str, question_id: str, answer: int):
    """Answer a quiz question with instant feedback"""
    result = supabase.table("quizzes").select("*").eq("id", quiz_id).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Quiz not found")
    
    q_result = supabase.table("questions").select("*").eq("id", question_id).execute()
    if not q_result.data:
        raise HTTPException(status_code=404, detail="Question not found")
    
    question = q_result.data[0]
    is_correct = answer == question["correct_answer"]
    
    quiz = result.data[0]
    answers = quiz.get("answers", {})
    answers[question_id] = answer
    correct_count = quiz["correct_count"] + (1 if is_correct else 0)
    
    supabase.table("quizzes").update({
        "answers": answers,
        "correct_count": correct_count
    }).eq("id", quiz_id).execute()
    
    return {
        "is_correct": is_correct,
        "correct_answer": question["correct_answer"],
        "explanation": question.get("explanation", "")
    }

@api_router.post("/quiz/complete")
async def complete_quiz(quiz_id: str):
    """Complete a quiz session"""
    result = supabase.table("quizzes").select("*").eq("id", quiz_id).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Quiz not found")
    
    quiz = result.data[0]
    supabase.table("quizzes").update({"completed": True}).eq("id", quiz_id).execute()
    
    stats_result = supabase.table("user_stats").select("*").eq("user_id", quiz["user_id"]).execute()
    if stats_result.data:
        supabase.table("user_stats").update({
            "quizzes_completed": stats_result.data[0]["quizzes_completed"] + 1
        }).eq("user_id", quiz["user_id"]).execute()
    
    return {"success": True, "correct_count": quiz["correct_count"], "total": quiz["total_questions"]}

# ==================== STATS ENDPOINTS ====================

@api_router.get("/stats/{user_id}")
async def get_user_stats(user_id: str):
    """Get user statistics"""
    result = supabase.table("user_stats").select("*").eq("user_id", user_id).execute()
    
    if not result.data:
        # Check if user exists first
        user_exists = supabase.table("users").select("user_id").eq("user_id", user_id).execute()
        
        if not user_exists.data:
            # Return empty stats without inserting (user doesn't exist yet)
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
        
        # User exists, create stats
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
        try:
            supabase.table("user_stats").insert(stats).execute()
        except Exception as e:
            logger.warning(f"Failed to insert user stats: {e}")
        return stats
    
    stats = result.data[0]
    
    # Calculate subject progress
    subject_progress = {}
    for subj in SUBJECTS_DATA:
        total_result = supabase.table("questions").select("id").eq("subject_id", subj["id"]).execute()
        total = len(total_result.data or [])
        
        reviewed_result = supabase.table("flashcard_progress").select("id").eq("user_id", user_id).eq("subject_id", subj["id"]).execute()
        reviewed = len(reviewed_result.data or [])
        
        mastered_result = supabase.table("flashcard_progress").select("id").eq("user_id", user_id).eq("subject_id", subj["id"]).gte("repetitions", 3).execute()
        mastered = len(mastered_result.data or [])
        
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
    mock_result = supabase.table("mock_tests").select("score").eq("user_id", user_id).eq("completed", True).execute()
    mock_tests = mock_result.data or []
    avg_score = sum(t["score"] for t in mock_tests) / len(mock_tests) if mock_tests else 0
    
    # Calculate quiz accuracy
    quiz_result = supabase.table("quizzes").select("correct_count, total_questions").eq("user_id", user_id).eq("completed", True).execute()
    quizzes = quiz_result.data or []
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
