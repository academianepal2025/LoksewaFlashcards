#!/usr/bin/env python3
"""
Debug mock test submit issue
"""

import requests
import json

BASE_URL = "https://loksewa-prep-3.preview.emergentagent.com/api"

def debug_mock_test_submit():
    print("🔍 Debugging Mock Test Submit Issue")
    
    session = requests.Session()
    test_user = "debug_submit_user"
    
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
            # Prepare answers for ALL questions
            answers = {}
            for q in questions:
                answers[q["id"]] = 0  # Answer 0 for all questions
            
            submit_data = {
                "answers": answers,
                "time_taken": 600
            }
            
            print(f"2. Submitting {len(answers)} answers...")
            print(f"Sample answer keys: {list(answers.keys())[:3]}...")
            
            # Submit test
            submit_resp = session.post(
                f"{BASE_URL}/mock-test/submit?test_id={test_id}",
                json=submit_data
            )
            
            print(f"Submit response status: {submit_resp.status_code}")
            
            if submit_resp.status_code == 200:
                result = submit_resp.json()
                print(f"✅ Submit successful: Score {result.get('score', 'N/A')}")
            else:
                print(f"❌ Submit failed: {submit_resp.text}")
                
                # Try with different data format
                print("\n3. Trying alternative submit format...")
                alt_submit_resp = session.post(
                    f"{BASE_URL}/mock-test/submit",
                    params={"test_id": test_id},
                    json=submit_data
                )
                
                print(f"Alternative submit status: {alt_submit_resp.status_code}")
                if alt_submit_resp.status_code != 200:
                    print(f"Alternative submit failed: {alt_submit_resp.text}")
        else:
            print("❌ No questions in mock test")
    else:
        print(f"❌ Mock test start failed: {mock_resp.status_code} - {mock_resp.text}")

if __name__ == "__main__":
    debug_mock_test_submit()