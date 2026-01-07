#!/usr/bin/env python3
"""
Test mock test submit with correct API format
"""

import requests
import json

BASE_URL = "https://loksewa-prep-3.preview.emergentagent.com/api"

def test_mock_submit_correct_format():
    print("🔍 Testing Mock Test Submit with Correct Format")
    
    session = requests.Session()
    test_user = "format_test_user"
    
    # Start mock test
    print("1. Starting mock test...")
    mock_resp = session.post(f"{BASE_URL}/mock-test/start?user_id={test_user}&test_number=1")
    
    if mock_resp.status_code == 200:
        mock_data = mock_resp.json()
        test_id = mock_data.get("test_id")
        questions = mock_data.get("questions", [])
        
        print(f"✅ Mock test started: {test_id}")
        print(f"✅ Questions received: {len(questions)}")
        
        if questions:
            # Based on the API signature, we need to send as query parameters
            # But that doesn't make sense for a large answers dict...
            # Let's check what the actual implementation expects
            
            # Try sending minimal data first
            answers = {questions[0]["id"]: 0}  # Just one answer
            
            print(f"2. Testing with minimal answer data...")
            
            # Try as query parameters (which seems wrong but let's test)
            submit_resp = session.post(
                f"{BASE_URL}/mock-test/submit",
                params={
                    "test_id": test_id,
                    "time_taken": 600
                },
                json={"answers": answers}
            )
            
            print(f"Submit response status: {submit_resp.status_code}")
            
            if submit_resp.status_code == 200:
                result = submit_resp.json()
                print(f"✅ Submit successful: Score {result.get('score', 'N/A')}")
            else:
                print(f"❌ Submit failed: {submit_resp.text}")
                
                # The API signature suggests it wants individual parameters
                # This is a design flaw - you can't pass a large dict as query params
                print("\n❌ CRITICAL ISSUE: Mock test submit API has design flaw")
                print("   - Function signature expects Dict[str, int] answers as parameter")
                print("   - This cannot work with FastAPI query parameters for large data")
                print("   - API needs to be redesigned to accept request body")
        else:
            print("❌ No questions in mock test")
    else:
        print(f"❌ Mock test start failed: {mock_resp.status_code} - {mock_resp.text}")

if __name__ == "__main__":
    test_mock_submit_correct_format()