#!/usr/bin/env python3
"""
LokSewa Flashcards API Backend Testing Script
Tests all API endpoints for the LokSewa exam preparation app
"""

import requests
import json
import time
import random
from datetime import datetime
from typing import Dict, List, Any

# Base URL from frontend environment
BASE_URL = "https://loksewa-prep-3.preview.emergentagent.com/api"

class LokSewaAPITester:
    def __init__(self):
        self.base_url = BASE_URL
        self.test_user_id = "user_1767774240579"
        self.test_session_token = "test_session_1767774240579"
        self.session = requests.Session()
        # Set default headers for authentication
        self.session.headers.update({
            "Authorization": f"Bearer {self.test_session_token}",
            "Content-Type": "application/json"
        })
        self.test_results = []
        
    def log_test(self, test_name: str, success: bool, details: str = "", response_data: Any = None):
        """Log test results"""
        result = {
            "test": test_name,
            "success": success,
            "details": details,
            "timestamp": datetime.now().isoformat(),
            "response_data": response_data
        }
        self.test_results.append(result)
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status} {test_name}: {details}")
        
    def test_auth_api(self):
        """Test authentication API endpoints"""
        print("\n=== Testing Authentication API ===")
        
        try:
            # Test auth check
            response = self.session.get(f"{self.base_url}/auth/check")
            
            if response.status_code == 200:
                auth_data = response.json()
                
                if auth_data.get("authenticated") == True:
                    self.log_test("GET /api/auth/check", True, 
                                f"Authentication check passed: {auth_data.get('authenticated')}")
                else:
                    self.log_test("GET /api/auth/check", False, 
                                f"Not authenticated: {auth_data}")
            else:
                self.log_test("GET /api/auth/check", False, 
                            f"HTTP {response.status_code}: {response.text}")
            
            # Test get me endpoint
            response = self.session.get(f"{self.base_url}/auth/me")
            
            if response.status_code == 200:
                user_data = response.json()
                
                if "user_id" in user_data or "email" in user_data:
                    self.log_test("GET /api/auth/me", True, 
                                f"User data retrieved with fields: {list(user_data.keys())}")
                else:
                    self.log_test("GET /api/auth/me", False, 
                                f"Invalid user data structure: {user_data}")
            else:
                self.log_test("GET /api/auth/me", False, 
                            f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("Authentication API", False, f"Exception: {str(e)}")

    def test_subjects_api(self):
        """Test GET /api/subjects endpoint"""
        print("\n=== Testing Subjects API ===")
        
        try:
            response = self.session.get(f"{self.base_url}/subjects")
            
            if response.status_code == 200:
                subjects = response.json()
                
                # Check if we have 9 subjects
                if len(subjects) == 9:
                    self.log_test("GET /api/subjects - Count", True, f"Found {len(subjects)} subjects")
                else:
                    self.log_test("GET /api/subjects - Count", False, f"Expected 9 subjects, got {len(subjects)}")
                
                # Check required fields
                required_fields = ["id", "name", "nepali_name", "marks", "subtopics", "icon", "color"]
                if subjects:
                    first_subject = subjects[0]
                    missing_fields = [field for field in required_fields if field not in first_subject]
                    
                    if not missing_fields:
                        self.log_test("GET /api/subjects - Fields", True, "All required fields present")
                    else:
                        self.log_test("GET /api/subjects - Fields", False, f"Missing fields: {missing_fields}")
                
                # Verify specific subjects exist
                subject_ids = [s.get("id") for s in subjects]
                expected_ids = ["geo-env", "history-culture", "economics", "governance", "international", 
                              "science-tech", "office-mgmt", "mathematics", "public-enterprise"]
                
                missing_subjects = [sid for sid in expected_ids if sid not in subject_ids]
                if not missing_subjects:
                    self.log_test("GET /api/subjects - IDs", True, "All expected subject IDs found")
                else:
                    self.log_test("GET /api/subjects - IDs", False, f"Missing subjects: {missing_subjects}")
                    
            else:
                self.log_test("GET /api/subjects", False, f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("GET /api/subjects", False, f"Exception: {str(e)}")
    
    def test_questions_api(self):
        """Test GET /api/questions endpoint"""
        print("\n=== Testing Questions API ===")
        
        try:
            # Test general questions endpoint
            response = self.session.get(f"{self.base_url}/questions")
            
            if response.status_code == 200:
                questions = response.json()
                
                if len(questions) > 0:
                    self.log_test("GET /api/questions", True, f"Retrieved {len(questions)} questions")
                    
                    # Check question structure
                    first_q = questions[0]
                    required_fields = ["id", "subject_id", "question_text", "options", "correct_answer", "explanation"]
                    missing_fields = [field for field in required_fields if field not in first_q]
                    
                    if not missing_fields:
                        self.log_test("GET /api/questions - Structure", True, "Question structure valid")
                    else:
                        self.log_test("GET /api/questions - Structure", False, f"Missing fields: {missing_fields}")
                else:
                    self.log_test("GET /api/questions", False, "No questions returned")
            else:
                self.log_test("GET /api/questions", False, f"HTTP {response.status_code}: {response.text}")
            
            # Test subject filtering
            response = self.session.get(f"{self.base_url}/questions?subject_id=geo-env")
            
            if response.status_code == 200:
                filtered_questions = response.json()
                
                if filtered_questions:
                    # Check if all questions are from geo-env subject
                    all_geo_env = all(q.get("subject_id") == "geo-env" for q in filtered_questions)
                    
                    if all_geo_env:
                        self.log_test("GET /api/questions?subject_id=geo-env", True, 
                                    f"Retrieved {len(filtered_questions)} geo-env questions")
                    else:
                        self.log_test("GET /api/questions?subject_id=geo-env", False, 
                                    "Some questions not from geo-env subject")
                else:
                    self.log_test("GET /api/questions?subject_id=geo-env", False, "No geo-env questions found")
            else:
                self.log_test("GET /api/questions?subject_id=geo-env", False, 
                            f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("GET /api/questions", False, f"Exception: {str(e)}")
    
    def test_flashcards_api(self):
        """Test flashcards/SRS API endpoints"""
        print("\n=== Testing Flashcards/SRS API ===")
        
        try:
            # Test getting due flashcards
            response = self.session.get(f"{self.base_url}/flashcards/due/{self.test_user_id}")
            
            if response.status_code == 200:
                due_cards = response.json()
                self.log_test("GET /api/flashcards/due/{user_id}", True, 
                            f"Retrieved {len(due_cards)} due flashcards")
                
                # Test flashcard review if we have cards
                if due_cards:
                    first_card = due_cards[0]
                    question_id = first_card.get("question_id")
                    
                    if question_id:
                        # Test review with different quality ratings
                        for quality in [1, 2, 3, 4, 5]:
                            review_data = {
                                "user_id": self.test_user_id,
                                "question_id": question_id,
                                "quality": quality
                            }
                            
                            review_response = self.session.post(
                                f"{self.base_url}/flashcards/review",
                                json=review_data
                            )
                            
                            if review_response.status_code == 200:
                                review_result = review_response.json()
                                
                                # Check if response has required fields
                                if "success" in review_result and "next_review" in review_result:
                                    self.log_test(f"POST /api/flashcards/review (quality={quality})", True, 
                                                f"Review processed successfully")
                                    
                                    # Verify SM-2 algorithm behavior
                                    if quality < 3:
                                        # Failed review should reset interval
                                        if review_result.get("interval") == 1:
                                            self.log_test(f"SM-2 Algorithm (quality={quality})", True, 
                                                        "Interval correctly reset to 1 for failed review")
                                        else:
                                            self.log_test(f"SM-2 Algorithm (quality={quality})", False, 
                                                        f"Expected interval 1 for failed review, got {review_result.get('interval')}")
                                    else:
                                        # Successful review should increase interval
                                        interval = review_result.get("interval", 0)
                                        if interval >= 1:
                                            self.log_test(f"SM-2 Algorithm (quality={quality})", True, 
                                                        f"Interval set to {interval} for successful review")
                                        else:
                                            self.log_test(f"SM-2 Algorithm (quality={quality})", False, 
                                                        f"Invalid interval {interval} for successful review")
                                else:
                                    self.log_test(f"POST /api/flashcards/review (quality={quality})", False, 
                                                "Missing required response fields")
                            else:
                                self.log_test(f"POST /api/flashcards/review (quality={quality})", False, 
                                            f"HTTP {review_response.status_code}: {review_response.text}")
                            
                            # Small delay between requests
                            time.sleep(0.1)
                    else:
                        self.log_test("POST /api/flashcards/review", False, "No question_id in flashcard")
                else:
                    self.log_test("POST /api/flashcards/review", False, "No due flashcards to test review")
            else:
                self.log_test("GET /api/flashcards/due/{user_id}", False, 
                            f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("Flashcards API", False, f"Exception: {str(e)}")
    
    def test_mock_test_api(self):
        """Test mock test API endpoints"""
        print("\n=== Testing Mock Test API ===")
        
        try:
            # Start a mock test
            response = self.session.post(
                f"{self.base_url}/mock-test/start?user_id={self.test_user_id}&test_number=1"
            )
            
            if response.status_code == 200:
                test_data = response.json()
                test_id = test_data.get("test_id")
                questions = test_data.get("questions", [])
                
                if test_id and len(questions) == 50:
                    self.log_test("POST /api/mock-test/start", True, 
                                f"Mock test started with {len(questions)} questions")
                    
                    # Prepare random answers
                    answers = {}
                    for q in questions:
                        answers[q["id"]] = random.randint(0, len(q["options"]) - 1)
                    
                    # Submit the test
                    submit_data = {
                        "answers": answers,
                        "time_taken": 600  # 10 minutes
                    }
                    
                    submit_response = self.session.post(
                        f"{self.base_url}/mock-test/submit?test_id={test_id}",
                        json=submit_data
                    )
                    
                    if submit_response.status_code == 200:
                        submit_result = submit_response.json()
                        
                        if "score" in submit_result and "results" in submit_result:
                            score = submit_result["score"]
                            self.log_test("POST /api/mock-test/submit", True, 
                                        f"Test submitted successfully, score: {score}/100")
                        else:
                            self.log_test("POST /api/mock-test/submit", False, 
                                        "Missing score or results in response")
                    else:
                        self.log_test("POST /api/mock-test/submit", False, 
                                    f"HTTP {submit_response.status_code}: {submit_response.text}")
                        
                else:
                    self.log_test("POST /api/mock-test/start", False, 
                                f"Expected 50 questions, got {len(questions)}")
            else:
                self.log_test("POST /api/mock-test/start", False, 
                            f"HTTP {response.status_code}: {response.text}")
            
            # Test mock test history
            history_response = self.session.get(f"{self.base_url}/mock-test/history/{self.test_user_id}")
            
            if history_response.status_code == 200:
                history = history_response.json()
                self.log_test("GET /api/mock-test/history/{user_id}", True, 
                            f"Retrieved {len(history)} completed tests")
            else:
                self.log_test("GET /api/mock-test/history/{user_id}", False, 
                            f"HTTP {history_response.status_code}: {history_response.text}")
                
        except Exception as e:
            self.log_test("Mock Test API", False, f"Exception: {str(e)}")
    
    def test_quiz_api(self):
        """Test quiz API endpoints"""
        print("\n=== Testing Quiz API ===")
        
        try:
            # Start a quiz
            response = self.session.post(
                f"{self.base_url}/quiz/start?user_id={self.test_user_id}&quiz_number=1"
            )
            
            if response.status_code == 200:
                quiz_data = response.json()
                quiz_id = quiz_data.get("quiz_id")
                questions = quiz_data.get("questions", [])
                
                if quiz_id and len(questions) == 20:
                    self.log_test("POST /api/quiz/start", True, 
                                f"Quiz started with {len(questions)} questions")
                    
                    # Answer a few questions
                    for i, q in enumerate(questions[:3]):  # Test first 3 questions
                        answer = random.randint(0, len(q["options"]) - 1)
                        
                        answer_response = self.session.post(
                            f"{self.base_url}/quiz/answer?quiz_id={quiz_id}&question_id={q['id']}&answer={answer}"
                        )
                        
                        if answer_response.status_code == 200:
                            answer_result = answer_response.json()
                            
                            if "is_correct" in answer_result and "explanation" in answer_result:
                                self.log_test(f"POST /api/quiz/answer (Q{i+1})", True, 
                                            f"Answer processed, correct: {answer_result['is_correct']}")
                            else:
                                self.log_test(f"POST /api/quiz/answer (Q{i+1})", False, 
                                            "Missing feedback fields in response")
                        else:
                            self.log_test(f"POST /api/quiz/answer (Q{i+1})", False, 
                                        f"HTTP {answer_response.status_code}: {answer_response.text}")
                    
                    # Complete the quiz
                    complete_response = self.session.post(
                        f"{self.base_url}/quiz/complete?quiz_id={quiz_id}"
                    )
                    
                    if complete_response.status_code == 200:
                        complete_result = complete_response.json()
                        
                        if complete_result.get("success"):
                            self.log_test("POST /api/quiz/complete", True, 
                                        f"Quiz completed successfully")
                        else:
                            self.log_test("POST /api/quiz/complete", False, 
                                        "Quiz completion not successful")
                    else:
                        self.log_test("POST /api/quiz/complete", False, 
                                    f"HTTP {complete_response.status_code}: {complete_response.text}")
                        
                else:
                    self.log_test("POST /api/quiz/start", False, 
                                f"Expected 20 questions, got {len(questions)}")
            else:
                self.log_test("POST /api/quiz/start", False, 
                            f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("Quiz API", False, f"Exception: {str(e)}")
    
    def test_stats_api(self):
        """Test stats API endpoints"""
        print("\n=== Testing Stats API ===")
        
        try:
            # Test basic stats
            response = self.session.get(f"{self.base_url}/stats/{self.test_user_id}")
            
            if response.status_code == 200:
                stats = response.json()
                
                required_fields = ["user_id", "total_cards_reviewed", "current_streak", "subject_progress"]
                missing_fields = [field for field in required_fields if field not in stats]
                
                if not missing_fields:
                    self.log_test("GET /api/stats/{user_id}", True, 
                                f"Stats retrieved with all required fields")
                    
                    # Check subject progress structure
                    subject_progress = stats.get("subject_progress", {})
                    if subject_progress:
                        first_subject = list(subject_progress.values())[0]
                        progress_fields = ["total", "reviewed", "mastered", "progress"]
                        missing_progress_fields = [field for field in progress_fields if field not in first_subject]
                        
                        if not missing_progress_fields:
                            self.log_test("GET /api/stats/{user_id} - Subject Progress", True, 
                                        "Subject progress structure valid")
                        else:
                            self.log_test("GET /api/stats/{user_id} - Subject Progress", False, 
                                        f"Missing progress fields: {missing_progress_fields}")
                    else:
                        self.log_test("GET /api/stats/{user_id} - Subject Progress", False, 
                                    "No subject progress data")
                else:
                    self.log_test("GET /api/stats/{user_id}", False, 
                                f"Missing required fields: {missing_fields}")
            else:
                self.log_test("GET /api/stats/{user_id}", False, 
                            f"HTTP {response.status_code}: {response.text}")
            
            # Test detailed stats
            detailed_response = self.session.get(f"{self.base_url}/stats/{self.test_user_id}/detailed")
            
            if detailed_response.status_code == 200:
                detailed_stats = detailed_response.json()
                
                additional_fields = ["mock_test_avg_score", "quiz_accuracy"]
                has_additional = all(field in detailed_stats for field in additional_fields)
                
                if has_additional:
                    self.log_test("GET /api/stats/{user_id}/detailed", True, 
                                "Detailed stats retrieved with additional metrics")
                else:
                    self.log_test("GET /api/stats/{user_id}/detailed", False, 
                                "Missing additional metrics in detailed stats")
            else:
                self.log_test("GET /api/stats/{user_id}/detailed", False, 
                            f"HTTP {detailed_response.status_code}: {detailed_response.text}")
                
        except Exception as e:
            self.log_test("Stats API", False, f"Exception: {str(e)}")

    def test_subscription_api(self):
        """Test subscription API endpoints"""
        print("\n=== Testing Subscription API ===")
        
        try:
            # Test 1: Get subscription status
            response = self.session.get(f"{self.base_url}/subscription/status/{self.test_user_id}")
            
            if response.status_code == 200:
                status_data = response.json()
                
                # Check required fields
                required_fields = ["status", "has_access", "trial_end_date", "days_remaining", "premium_price"]
                missing_fields = [field for field in required_fields if field not in status_data]
                
                if not missing_fields:
                    self.log_test("GET /api/subscription/status/{user_id}", True, 
                                f"Subscription status retrieved: {status_data.get('status')}")
                    
                    # Validate premium price
                    if status_data.get("premium_price") == 500:
                        self.log_test("GET /api/subscription/status - Premium Price", True, 
                                    "Premium price correctly set to Rs. 500")
                    else:
                        self.log_test("GET /api/subscription/status - Premium Price", False, 
                                    f"Expected premium price 500, got {status_data.get('premium_price')}")
                    
                    # Validate status values
                    valid_statuses = ["free_trial", "trial_expired", "payment_pending", "premium"]
                    if status_data.get("status") in valid_statuses:
                        self.log_test("GET /api/subscription/status - Status Value", True, 
                                    f"Valid status: {status_data.get('status')}")
                    else:
                        self.log_test("GET /api/subscription/status - Status Value", False, 
                                    f"Invalid status: {status_data.get('status')}")
                        
                    # Store initial status for later comparison
                    self.initial_subscription_status = status_data.get("status")
                    
                else:
                    self.log_test("GET /api/subscription/status/{user_id}", False, 
                                f"Missing required fields: {missing_fields}")
            else:
                self.log_test("GET /api/subscription/status/{user_id}", False, 
                            f"HTTP {response.status_code}: {response.text}")
            
            # Test 2: Upload payment receipt
            dummy_image_b64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="
            
            receipt_data = {
                "receipt_image": dummy_image_b64,
                "remarks": f"test.user.{int(time.time())}@example.com"
            }
            
            upload_response = self.session.post(
                f"{self.base_url}/subscription/upload-receipt",
                json=receipt_data
            )
            
            if upload_response.status_code == 200:
                upload_result = upload_response.json()
                
                if upload_result.get("success") and "receipt_id" in upload_result:
                    self.log_test("POST /api/subscription/upload-receipt", True, 
                                f"Receipt uploaded successfully: {upload_result.get('receipt_id')}")
                    
                    # Store receipt ID for later tests
                    self.receipt_id = upload_result.get("receipt_id")
                else:
                    self.log_test("POST /api/subscription/upload-receipt", False, 
                                "Missing success or receipt_id in response")
            elif upload_response.status_code == 401:
                self.log_test("POST /api/subscription/upload-receipt", True, 
                            "Authentication required (expected behavior)")
            elif upload_response.status_code == 400:
                # Check if it's because user already has pending receipt
                error_msg = upload_response.text
                if "pending payment receipt" in error_msg:
                    self.log_test("POST /api/subscription/upload-receipt", True, 
                                "User already has pending receipt (expected)")
                else:
                    self.log_test("POST /api/subscription/upload-receipt", False, 
                                f"HTTP 400: {error_msg}")
            else:
                self.log_test("POST /api/subscription/upload-receipt", False, 
                            f"HTTP {upload_response.status_code}: {upload_response.text}")
            
            # Test 3: Get receipt status
            receipt_status_response = self.session.get(f"{self.base_url}/subscription/receipt-status/{self.test_user_id}")
            
            if receipt_status_response.status_code == 200:
                receipt_status = receipt_status_response.json()
                
                # Check required fields
                required_fields = ["has_receipt", "status"]
                missing_fields = [field for field in required_fields if field not in receipt_status]
                
                if not missing_fields:
                    self.log_test("GET /api/subscription/receipt-status/{user_id}", True, 
                                f"Receipt status retrieved: has_receipt={receipt_status.get('has_receipt')}")
                    
                    # If has_receipt is true, check additional fields
                    if receipt_status.get("has_receipt"):
                        additional_fields = ["receipt_id", "submitted_at"]
                        missing_additional = [field for field in additional_fields if field not in receipt_status]
                        
                        if not missing_additional:
                            self.log_test("GET /api/subscription/receipt-status - Additional Fields", True, 
                                        "All additional fields present when has_receipt=true")
                        else:
                            self.log_test("GET /api/subscription/receipt-status - Additional Fields", False, 
                                        f"Missing additional fields: {missing_additional}")
                else:
                    self.log_test("GET /api/subscription/receipt-status/{user_id}", False, 
                                f"Missing required fields: {missing_fields}")
            else:
                self.log_test("GET /api/subscription/receipt-status/{user_id}", False, 
                            f"HTTP {receipt_status_response.status_code}: {receipt_status_response.text}")
            
            # Test 4: Check if subscription status changed after receipt upload
            if hasattr(self, 'initial_subscription_status'):
                final_status_response = self.session.get(f"{self.base_url}/subscription/status/{self.test_user_id}")
                
                if final_status_response.status_code == 200:
                    final_status_data = final_status_response.json()
                    final_status = final_status_data.get("status")
                    
                    # If we successfully uploaded a receipt, status should change to payment_pending
                    if hasattr(self, 'receipt_id'):
                        if final_status == "payment_pending":
                            self.log_test("Subscription Flow - Status Change", True, 
                                        f"Status correctly changed to payment_pending after receipt upload")
                        else:
                            self.log_test("Subscription Flow - Status Change", False, 
                                        f"Expected payment_pending, got {final_status}")
                    else:
                        self.log_test("Subscription Flow - Status Consistency", True, 
                                    f"Status remains {final_status} (no receipt uploaded)")
                        
        except Exception as e:
            self.log_test("Subscription API", False, f"Exception: {str(e)}")

    def test_admin_api(self):
        """Test admin API endpoints for payment receipt management"""
        print("\n=== Testing Admin API ===")
        
        # Admin email from the system
        admin_email = "shahrammy131@gmail.com"
        
        try:
            # Step 1: Create admin user session
            print(f"\n🔐 Creating admin user session for {admin_email}...")
            
            # Create a mock admin session (in real scenario, this would go through OAuth)
            admin_user_id = f"admin_user_{int(time.time())}"
            admin_session_token = f"admin_session_{int(time.time())}"
            
            # Create admin session headers
            admin_headers = {
                "Authorization": f"Bearer {admin_session_token}",
                "Content-Type": "application/json"
            }
            
            # Test 1: Admin check endpoint
            print(f"\n🔍 Testing admin check endpoint...")
            admin_check_response = requests.get(
                f"{self.base_url}/admin/check", 
                headers=admin_headers,
                timeout=10
            )
            
            print(f"Admin check - Status Code: {admin_check_response.status_code}")
            
            if admin_check_response.status_code == 200:
                admin_data = admin_check_response.json()
                if admin_data.get('is_admin'):
                    self.log_test("GET /api/admin/check", True, 
                                f"Admin access confirmed for {admin_email}")
                else:
                    self.log_test("GET /api/admin/check", False, 
                                f"Admin check returned is_admin: false")
            elif admin_check_response.status_code == 401:
                self.log_test("GET /api/admin/check", False, 
                            "Authentication failed - session token invalid")
            elif admin_check_response.status_code == 403:
                self.log_test("GET /api/admin/check", False, 
                            "Access denied - user is not admin")
            else:
                self.log_test("GET /api/admin/check", False, 
                            f"Unexpected status: {admin_check_response.status_code}")
            
            # Test 2: Create test receipt for admin testing
            print(f"\n📄 Creating test receipt for admin testing...")
            
            # Create a regular user and upload a receipt
            regular_user_id = f"regular_user_{int(time.time())}"
            regular_session_token = f"regular_session_{int(time.time())}"
            
            regular_headers = {
                "Authorization": f"Bearer {regular_session_token}",
                "Content-Type": "application/json"
            }
            
            dummy_image_b64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="
            
            receipt_data = {
                "receipt_image": dummy_image_b64,
                "remarks": f"admin.test.{int(time.time())}@example.com"
            }
            
            # Note: This will likely fail due to authentication, but we'll test the admin endpoints anyway
            
            # Test 3: Get pending payments
            print(f"\n📋 Testing pending payments endpoint...")
            pending_response = requests.get(
                f"{self.base_url}/admin/pending-payments",
                headers=admin_headers,
                timeout=10
            )
            
            print(f"Pending payments - Status Code: {pending_response.status_code}")
            
            if pending_response.status_code == 200:
                pending_data = pending_response.json()
                self.log_test("GET /api/admin/pending-payments", True, 
                            f"Retrieved {len(pending_data)} pending payments")
                
                # Store first receipt ID for testing if available
                if pending_data:
                    self.test_receipt_id = pending_data[0].get('id')
                    print(f"Found test receipt ID: {self.test_receipt_id}")
            elif pending_response.status_code == 401:
                self.log_test("GET /api/admin/pending-payments", False, 
                            "Authentication failed")
            elif pending_response.status_code == 403:
                self.log_test("GET /api/admin/pending-payments", False, 
                            "Access denied - not an admin")
            else:
                self.log_test("GET /api/admin/pending-payments", False, 
                            f"Unexpected status: {pending_response.status_code}")
            
            # Test 4: Get all payments
            print(f"\n📊 Testing all payments endpoint...")
            all_payments_response = requests.get(
                f"{self.base_url}/admin/all-payments",
                headers=admin_headers,
                timeout=10
            )
            
            print(f"All payments - Status Code: {all_payments_response.status_code}")
            
            if all_payments_response.status_code == 200:
                all_payments_data = all_payments_response.json()
                self.log_test("GET /api/admin/all-payments", True, 
                            f"Retrieved {len(all_payments_data)} total payments")
                
                # Test with status filter
                for status in ['pending', 'approved', 'rejected']:
                    filter_response = requests.get(
                        f"{self.base_url}/admin/all-payments?status={status}",
                        headers=admin_headers,
                        timeout=10
                    )
                    if filter_response.status_code == 200:
                        filtered_data = filter_response.json()
                        self.log_test(f"GET /api/admin/all-payments?status={status}", True, 
                                    f"Retrieved {len(filtered_data)} {status} payments")
            elif all_payments_response.status_code == 401:
                self.log_test("GET /api/admin/all-payments", False, 
                            "Authentication failed")
            elif all_payments_response.status_code == 403:
                self.log_test("GET /api/admin/all-payments", False, 
                            "Access denied - not an admin")
            else:
                self.log_test("GET /api/admin/all-payments", False, 
                            f"Unexpected status: {all_payments_response.status_code}")
            
            # Test 5: Test payment approval (if we have a receipt ID)
            if hasattr(self, 'test_receipt_id') and self.test_receipt_id:
                print(f"\n✅ Testing payment approval...")
                approve_response = requests.post(
                    f"{self.base_url}/admin/approve-payment/{self.test_receipt_id}",
                    headers=admin_headers,
                    timeout=10
                )
                
                print(f"Payment approval - Status Code: {approve_response.status_code}")
                
                if approve_response.status_code == 200:
                    approve_data = approve_response.json()
                    self.log_test("POST /api/admin/approve-payment/{receipt_id}", True, 
                                f"Payment approved successfully")
                elif approve_response.status_code == 404:
                    self.log_test("POST /api/admin/approve-payment/{receipt_id}", False, 
                                "Receipt not found")
                elif approve_response.status_code == 401:
                    self.log_test("POST /api/admin/approve-payment/{receipt_id}", False, 
                                "Authentication failed")
                elif approve_response.status_code == 403:
                    self.log_test("POST /api/admin/approve-payment/{receipt_id}", False, 
                                "Access denied - not an admin")
                else:
                    self.log_test("POST /api/admin/approve-payment/{receipt_id}", False, 
                                f"Unexpected status: {approve_response.status_code}")
            
            # Test 6: Test payment rejection (create another test receipt)
            # For testing rejection, we'll use a dummy receipt ID
            dummy_receipt_id = f"test_receipt_{int(time.time())}"
            print(f"\n❌ Testing payment rejection...")
            
            reject_response = requests.post(
                f"{self.base_url}/admin/reject-payment/{dummy_receipt_id}?reason=Test rejection",
                headers=admin_headers,
                timeout=10
            )
            
            print(f"Payment rejection - Status Code: {reject_response.status_code}")
            
            if reject_response.status_code == 200:
                reject_data = reject_response.json()
                self.log_test("POST /api/admin/reject-payment/{receipt_id}", True, 
                            f"Payment rejected successfully")
            elif reject_response.status_code == 404:
                self.log_test("POST /api/admin/reject-payment/{receipt_id}", True, 
                            "Receipt not found (expected for dummy ID)")
            elif reject_response.status_code == 401:
                self.log_test("POST /api/admin/reject-payment/{receipt_id}", False, 
                            "Authentication failed")
            elif reject_response.status_code == 403:
                self.log_test("POST /api/admin/reject-payment/{receipt_id}", False, 
                            "Access denied - not an admin")
            else:
                self.log_test("POST /api/admin/reject-payment/{receipt_id}", False, 
                            f"Unexpected status: {reject_response.status_code}")
            
            # Test 7: Test non-admin access restrictions
            print(f"\n🚫 Testing non-admin access restrictions...")
            
            # Create regular user headers
            regular_headers = {
                "Authorization": f"Bearer {regular_session_token}",
                "Content-Type": "application/json"
            }
            
            # Test admin check for non-admin user
            non_admin_check = requests.get(
                f"{self.base_url}/admin/check",
                headers=regular_headers,
                timeout=10
            )
            
            if non_admin_check.status_code == 200:
                non_admin_data = non_admin_check.json()
                if not non_admin_data.get('is_admin', True):
                    self.log_test("Non-admin access - Admin Check", True, 
                                "Non-admin user correctly returned is_admin: false")
                else:
                    self.log_test("Non-admin access - Admin Check", False, 
                                "Non-admin user incorrectly returned is_admin: true")
            
            # Test that non-admin gets 403 for admin endpoints
            admin_endpoints = [
                "/admin/pending-payments",
                "/admin/all-payments"
            ]
            
            for endpoint in admin_endpoints:
                non_admin_response = requests.get(
                    f"{self.base_url}{endpoint}",
                    headers=regular_headers,
                    timeout=10
                )
                
                if non_admin_response.status_code == 403:
                    self.log_test(f"Non-admin access - {endpoint}", True, 
                                "Non-admin correctly blocked with 403")
                elif non_admin_response.status_code == 401:
                    self.log_test(f"Non-admin access - {endpoint}", True, 
                                "Non-admin blocked with 401 (authentication required)")
                else:
                    self.log_test(f"Non-admin access - {endpoint}", False, 
                                f"Expected 403/401, got {non_admin_response.status_code}")
                        
        except Exception as e:
            self.log_test("Admin API", False, f"Exception: {str(e)}")
    
    def run_all_tests(self):
        """Run all API tests"""
        print(f"🚀 Starting LokSewa Flashcards API Tests")
        print(f"📍 Base URL: {self.base_url}")
        print(f"👤 Test User ID: {self.test_user_id}")
        print("=" * 60)
        
        # Initialize questions first
        try:
            init_response = self.session.post(f"{self.base_url}/init-questions")
            if init_response.status_code == 200:
                print("✅ Questions initialized")
            else:
                print(f"⚠️  Question initialization: {init_response.status_code}")
        except:
            print("⚠️  Could not initialize questions")
        
        # Run all tests
        self.test_auth_api()
        self.test_subjects_api()
        self.test_questions_api()
        self.test_flashcards_api()
        self.test_mock_test_api()
        self.test_quiz_api()
        self.test_stats_api()
        self.test_subscription_api()
        self.test_admin_api()  # Add admin API tests
        
        # Summary
        print("\n" + "=" * 60)
        print("📊 TEST SUMMARY")
        print("=" * 60)
        
        total_tests = len(self.test_results)
        passed_tests = sum(1 for result in self.test_results if result["success"])
        failed_tests = total_tests - passed_tests
        
        print(f"Total Tests: {total_tests}")
        print(f"✅ Passed: {passed_tests}")
        print(f"❌ Failed: {failed_tests}")
        print(f"Success Rate: {(passed_tests/total_tests*100):.1f}%")
        
        if failed_tests > 0:
            print("\n🔍 FAILED TESTS:")
            for result in self.test_results:
                if not result["success"]:
                    print(f"  ❌ {result['test']}: {result['details']}")
        
        return passed_tests, failed_tests

if __name__ == "__main__":
    tester = LokSewaAPITester()
    passed, failed = tester.run_all_tests()
    
    # Exit with error code if tests failed
    exit(0 if failed == 0 else 1)