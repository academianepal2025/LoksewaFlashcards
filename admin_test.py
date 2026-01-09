#!/usr/bin/env python3
"""
Admin Endpoints Testing Script for LokSewa Flashcards
Tests admin payment receipt management functionality with proper authentication
"""

import requests
import json
import uuid
import time
from datetime import datetime, timezone, timedelta
from pymongo import MongoClient
import os
from dotenv import load_dotenv

# Load environment variables
load_dotenv('/app/backend/.env')
load_dotenv('/app/frontend/.env')

# Database connection
MONGO_URL = os.getenv('MONGO_URL', 'mongodb://localhost:27017')
DB_NAME = os.getenv('DB_NAME', 'test_database')

# Backend URL
BACKEND_URL = os.getenv('EXPO_PUBLIC_BACKEND_URL', 'https://loksewa-prep-3.preview.emergentagent.com')
API_BASE = f"{BACKEND_URL}/api"

print(f"🔗 Testing Admin API at: {API_BASE}")
print(f"🗄️  Database: {MONGO_URL}/{DB_NAME}")
print("=" * 80)

class AdminAPITester:
    def __init__(self):
        self.admin_email = "shahrammy131@gmail.com"
        self.admin_user_id = None
        self.admin_session_token = None
        self.regular_user_id = None
        self.regular_session_token = None
        self.test_receipt_id = None
        
        # Connect to MongoDB
        try:
            self.client = MongoClient(MONGO_URL)
            self.db = self.client[DB_NAME]
            print("✅ Connected to MongoDB")
        except Exception as e:
            print(f"❌ Failed to connect to MongoDB: {e}")
            self.db = None
    
    def create_admin_user_and_session(self):
        """Create admin user and session directly in database"""
        print(f"\n🔧 Creating admin user and session for {self.admin_email}...")
        
        if self.db is None:
            print("❌ No database connection")
            return False
        
        try:
            # Generate admin user data
            self.admin_user_id = f"admin_user_{uuid.uuid4().hex[:12]}"
            self.admin_session_token = f"admin_session_{uuid.uuid4().hex[:16]}"
            
            now = datetime.now(timezone.utc)
            trial_end = now + timedelta(days=3)
            
            # Create admin user
            admin_user = {
                "user_id": self.admin_user_id,
                "email": self.admin_email,
                "name": "Admin User",
                "picture": "https://example.com/admin.jpg",
                "created_at": now,
                "subscription_status": "premium",
                "trial_end_date": trial_end,
                "premium_activated_at": now
            }
            
            # Insert or update admin user
            self.db.users.update_one(
                {"email": self.admin_email},
                {"$set": admin_user},
                upsert=True
            )
            
            # Create admin session
            expires_at = now + timedelta(days=7)
            admin_session = {
                "user_id": self.admin_user_id,
                "session_token": self.admin_session_token,
                "expires_at": expires_at,
                "created_at": now
            }
            
            # Delete old sessions and create new one
            self.db.user_sessions.delete_many({"user_id": self.admin_user_id})
            self.db.user_sessions.insert_one(admin_session)
            
            print(f"✅ Created admin user: {self.admin_user_id}")
            print(f"✅ Created admin session: {self.admin_session_token[:20]}...")
            return True
            
        except Exception as e:
            print(f"❌ Failed to create admin user/session: {e}")
            return False
    
    def create_regular_user_and_session(self):
        """Create regular user and session for testing non-admin access"""
        print(f"\n🔧 Creating regular user and session...")
        
        if self.db is None:
            print("❌ No database connection")
            return False
        
        try:
            # Generate regular user data
            self.regular_user_id = f"regular_user_{uuid.uuid4().hex[:12]}"
            self.regular_session_token = f"regular_session_{uuid.uuid4().hex[:16]}"
            
            now = datetime.now(timezone.utc)
            trial_end = now + timedelta(days=3)
            
            # Create regular user
            regular_user = {
                "user_id": self.regular_user_id,
                "email": "regular@example.com",
                "name": "Regular User",
                "picture": "https://example.com/regular.jpg",
                "created_at": now,
                "subscription_status": "free_trial",
                "trial_end_date": trial_end,
                "premium_activated_at": None
            }
            
            # Insert regular user
            self.db.users.insert_one(regular_user)
            
            # Create regular session
            expires_at = now + timedelta(days=7)
            regular_session = {
                "user_id": self.regular_user_id,
                "session_token": self.regular_session_token,
                "expires_at": expires_at,
                "created_at": now
            }
            
            self.db.user_sessions.insert_one(regular_session)
            
            print(f"✅ Created regular user: {self.regular_user_id}")
            print(f"✅ Created regular session: {self.regular_session_token[:20]}...")
            return True
            
        except Exception as e:
            print(f"❌ Failed to create regular user/session: {e}")
            return False
    
    def create_test_receipt(self):
        """Create a test payment receipt in database"""
        print(f"\n📄 Creating test payment receipt...")
        
        if self.db is None or not self.regular_user_id:
            print("❌ No database connection or regular user")
            return None
        
        try:
            # Create test receipt
            receipt_id = str(uuid.uuid4())
            receipt = {
                "id": receipt_id,
                "user_id": self.regular_user_id,
                "email": "regular@example.com",
                "receipt_image": "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
                "remarks": "Test payment receipt for admin testing",
                "status": "pending",
                "submitted_at": datetime.now(timezone.utc),
                "reviewed_at": None,
                "reviewed_by": None
            }
            
            self.db.payment_receipts.insert_one(receipt)
            self.test_receipt_id = receipt_id
            
            print(f"✅ Created test receipt: {receipt_id}")
            return receipt_id
            
        except Exception as e:
            print(f"❌ Failed to create test receipt: {e}")
            return None
    
    def test_admin_check(self):
        """Test admin check endpoint"""
        print(f"\n🔍 Testing admin check endpoint...")
        
        try:
            headers = {"Authorization": f"Bearer {self.admin_session_token}"}
            response = requests.get(f"{API_BASE}/admin/check", headers=headers, timeout=10)
            
            print(f"Status Code: {response.status_code}")
            
            if response.status_code == 200:
                data = response.json()
                print(f"Response: {json.dumps(data, indent=2)}")
                
                if data.get('is_admin'):
                    print("✅ Admin check passed - user has admin access")
                    return True
                else:
                    print("❌ Admin check failed - user is not admin")
                    return False
            else:
                print(f"❌ Admin check failed: {response.status_code} - {response.text}")
                return False
                
        except Exception as e:
            print(f"❌ Admin check request failed: {str(e)}")
            return False
    
    def test_pending_payments(self):
        """Test pending payments endpoint"""
        print(f"\n📋 Testing pending payments endpoint...")
        
        try:
            headers = {"Authorization": f"Bearer {self.admin_session_token}"}
            response = requests.get(f"{API_BASE}/admin/pending-payments", headers=headers, timeout=10)
            
            print(f"Status Code: {response.status_code}")
            
            if response.status_code == 200:
                data = response.json()
                print(f"Found {len(data)} pending payments")
                
                if data:
                    print("Sample pending payment:")
                    sample = data[0]
                    # Don't print the full receipt image
                    sample_clean = {k: v for k, v in sample.items() if k != 'receipt_image'}
                    print(json.dumps(sample_clean, indent=2, default=str))
                else:
                    print("No pending payments found")
                
                print("✅ Pending payments endpoint working")
                return True
            else:
                print(f"❌ Pending payments failed: {response.status_code} - {response.text}")
                return False
                
        except Exception as e:
            print(f"❌ Pending payments request failed: {str(e)}")
            return False
    
    def test_all_payments(self):
        """Test all payments endpoint with optional status filter"""
        print(f"\n📊 Testing all payments endpoint...")
        
        try:
            headers = {"Authorization": f"Bearer {self.admin_session_token}"}
            
            # Test without filter
            response = requests.get(f"{API_BASE}/admin/all-payments", headers=headers, timeout=10)
            print(f"All payments - Status Code: {response.status_code}")
            
            if response.status_code == 200:
                data = response.json()
                print(f"Found {len(data)} total payments")
                
                # Test with status filter
                for status in ['pending', 'approved', 'rejected']:
                    response = requests.get(f"{API_BASE}/admin/all-payments?status={status}", 
                                         headers=headers, timeout=10)
                    if response.status_code == 200:
                        filtered_data = response.json()
                        print(f"Found {len(filtered_data)} {status} payments")
                
                print("✅ All payments endpoint working")
                return True
            else:
                print(f"❌ All payments failed: {response.status_code} - {response.text}")
                return False
                
        except Exception as e:
            print(f"❌ All payments request failed: {str(e)}")
            return False
    
    def test_approve_payment(self):
        """Test payment approval endpoint"""
        if not self.test_receipt_id:
            print("❌ No test receipt ID available for approval test")
            return False
            
        print(f"\n✅ Testing payment approval for receipt: {self.test_receipt_id}...")
        
        try:
            headers = {"Authorization": f"Bearer {self.admin_session_token}"}
            response = requests.post(f"{API_BASE}/admin/approve-payment/{self.test_receipt_id}", 
                                   headers=headers, timeout=10)
            
            print(f"Status Code: {response.status_code}")
            
            if response.status_code == 200:
                data = response.json()
                print(f"Response: {json.dumps(data, indent=2)}")
                print("✅ Payment approval successful")
                return True
            else:
                print(f"❌ Payment approval failed: {response.status_code} - {response.text}")
                return False
                
        except Exception as e:
            print(f"❌ Payment approval request failed: {str(e)}")
            return False
    
    def test_reject_payment(self):
        """Test payment rejection endpoint"""
        # Create another test receipt for rejection
        rejection_receipt_id = self.create_test_receipt()
        if not rejection_receipt_id:
            print("❌ Could not create test receipt for rejection test")
            return False
            
        print(f"\n❌ Testing payment rejection for receipt: {rejection_receipt_id}...")
        
        try:
            headers = {"Authorization": f"Bearer {self.admin_session_token}"}
            params = {"reason": "Test rejection - invalid receipt format"}
            response = requests.post(f"{API_BASE}/admin/reject-payment/{rejection_receipt_id}", 
                                   headers=headers, params=params, timeout=10)
            
            print(f"Status Code: {response.status_code}")
            
            if response.status_code == 200:
                data = response.json()
                print(f"Response: {json.dumps(data, indent=2)}")
                print("✅ Payment rejection successful")
                return True
            else:
                print(f"❌ Payment rejection failed: {response.status_code} - {response.text}")
                return False
                
        except Exception as e:
            print(f"❌ Payment rejection request failed: {str(e)}")
            return False
    
    def test_non_admin_access(self):
        """Test that non-admin users get 403 when accessing admin endpoints"""
        print(f"\n🚫 Testing non-admin access restrictions...")
        
        if not self.regular_session_token:
            print("❌ No regular user session available")
            return False
        
        endpoints_to_test = [
            "/admin/check",
            "/admin/pending-payments", 
            "/admin/all-payments"
        ]
        
        all_blocked = True
        
        for endpoint in endpoints_to_test:
            try:
                headers = {"Authorization": f"Bearer {self.regular_session_token}"}
                response = requests.get(f"{API_BASE}{endpoint}", headers=headers, timeout=10)
                
                print(f"{endpoint} - Status: {response.status_code}")
                
                if endpoint == "/admin/check":
                    # Admin check should return is_admin: false for non-admin
                    if response.status_code == 200:
                        data = response.json()
                        if not data.get('is_admin', True):
                            print(f"✅ {endpoint} correctly returned is_admin: false")
                        else:
                            print(f"❌ {endpoint} incorrectly returned is_admin: true")
                            all_blocked = False
                    else:
                        print(f"❌ {endpoint} returned unexpected status")
                        all_blocked = False
                else:
                    # Other admin endpoints should return 403
                    if response.status_code == 403:
                        print(f"✅ {endpoint} correctly blocked with 403")
                    else:
                        print(f"❌ {endpoint} should return 403 but got {response.status_code}")
                        all_blocked = False
                        
            except Exception as e:
                print(f"❌ Error testing {endpoint}: {str(e)}")
                all_blocked = False
        
        return all_blocked
    
    def run_all_tests(self):
        """Run all admin endpoint tests"""
        print("🚀 Starting Admin Endpoints Testing")
        print("=" * 80)
        
        results = {
            'database_setup': False,
            'admin_user_created': False,
            'regular_user_created': False,
            'test_receipt_created': False,
            'admin_check_passed': False,
            'pending_payments_working': False,
            'all_payments_working': False,
            'payment_approval_working': False,
            'payment_rejection_working': False,
            'non_admin_blocked': False
        }
        
        # Step 1: Database setup
        if self.db is not None:
            results['database_setup'] = True
            print("✅ Database connection established")
        else:
            print("❌ Database connection failed")
            return results
        
        # Step 2: Create admin user and session
        print("\n🔐 STEP 1: Creating admin user and session")
        results['admin_user_created'] = self.create_admin_user_and_session()
        
        if not results['admin_user_created']:
            print("❌ Cannot proceed without admin user")
            return results
        
        # Step 3: Create regular user and session
        print("\n👤 STEP 2: Creating regular user and session")
        results['regular_user_created'] = self.create_regular_user_and_session()
        
        # Step 4: Create test receipt
        print("\n📄 STEP 3: Creating test receipt")
        if self.create_test_receipt():
            results['test_receipt_created'] = True
        
        # Step 5: Test admin check
        print("\n🔍 STEP 4: Testing admin access verification")
        results['admin_check_passed'] = self.test_admin_check()
        
        # Step 6: Test pending payments
        print("\n📋 STEP 5: Testing pending payments list")
        results['pending_payments_working'] = self.test_pending_payments()
        
        # Step 7: Test all payments
        print("\n📊 STEP 6: Testing all payments with filters")
        results['all_payments_working'] = self.test_all_payments()
        
        # Step 8: Test payment approval
        print("\n✅ STEP 7: Testing payment approval")
        results['payment_approval_working'] = self.test_approve_payment()
        
        # Step 9: Test payment rejection
        print("\n❌ STEP 8: Testing payment rejection")
        results['payment_rejection_working'] = self.test_reject_payment()
        
        # Step 10: Test non-admin access restrictions
        print("\n🚫 STEP 9: Testing non-admin access restrictions")
        if results['regular_user_created']:
            results['non_admin_blocked'] = self.test_non_admin_access()
        
        return results
    
    def cleanup(self):
        """Clean up test data"""
        print("\n🧹 Cleaning up test data...")
        
        if self.db is not None:
            try:
                # Remove test users
                if self.admin_user_id:
                    self.db.users.delete_many({"user_id": self.admin_user_id})
                    self.db.user_sessions.delete_many({"user_id": self.admin_user_id})
                
                if self.regular_user_id:
                    self.db.users.delete_many({"user_id": self.regular_user_id})
                    self.db.user_sessions.delete_many({"user_id": self.regular_user_id})
                
                # Remove test receipts
                self.db.payment_receipts.delete_many({"remarks": {"$regex": "Test payment receipt"}})
                
                print("✅ Test data cleaned up")
            except Exception as e:
                print(f"⚠️  Cleanup error: {e}")
        
        if self.client:
            self.client.close()

def main():
    """Main test execution"""
    tester = AdminAPITester()
    
    try:
        results = tester.run_all_tests()
        
        # Print summary
        print("\n" + "=" * 80)
        print("📊 ADMIN API TEST RESULTS SUMMARY")
        print("=" * 80)
        
        total_tests = len(results)
        passed_tests = sum(1 for result in results.values() if result)
        
        for test_name, passed in results.items():
            status = "✅ PASS" if passed else "❌ FAIL"
            print(f"{test_name.replace('_', ' ').title()}: {status}")
        
        print(f"\nOverall: {passed_tests}/{total_tests} tests passed")
        
        if passed_tests == total_tests:
            print("🎉 All admin endpoint tests PASSED!")
            return True
        else:
            print("⚠️  Some admin endpoint tests FAILED!")
            return False
            
    finally:
        tester.cleanup()

if __name__ == "__main__":
    success = main()
    exit(0 if success else 1)