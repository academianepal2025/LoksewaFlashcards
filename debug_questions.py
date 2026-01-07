#!/usr/bin/env python3
"""
Debug script to check question distribution and mock test logic
"""

import requests
import json

BASE_URL = "https://loksewa-prep-3.preview.emergentagent.com/api"

def debug_questions():
    print("=== Debugging Question Distribution ===")
    
    # Get all subjects
    subjects_response = requests.get(f"{BASE_URL}/subjects")
    subjects = subjects_response.json()
    
    total_questions = 0
    expected_questions = 0
    
    for subject in subjects:
        # Get questions for this subject
        questions_response = requests.get(f"{BASE_URL}/questions?subject_id={subject['id']}")
        questions = questions_response.json()
        
        marks = subject['marks']
        expected_for_subject = marks // 2  # 2 marks per question
        actual_count = len(questions)
        
        print(f"{subject['name']}: {actual_count} questions (expected: {expected_for_subject} for {marks} marks)")
        
        total_questions += actual_count
        expected_questions += expected_for_subject
    
    print(f"\nTotal questions available: {total_questions}")
    print(f"Expected questions for mock test: {expected_questions}")
    
    # Test mock test start
    print("\n=== Testing Mock Test Start ===")
    response = requests.post(f"{BASE_URL}/mock-test/start?user_id=debug_user&test_number=999")
    
    if response.status_code == 200:
        data = response.json()
        questions = data.get("questions", [])
        print(f"Mock test returned: {len(questions)} questions")
        
        # Count by subject
        subject_counts = {}
        for q in questions:
            subject_id = q.get("subject_id")
            subject_counts[subject_id] = subject_counts.get(subject_id, 0) + 1
        
        print("\nQuestions by subject in mock test:")
        for subject_id, count in subject_counts.items():
            subject_name = next((s['name'] for s in subjects if s['id'] == subject_id), subject_id)
            print(f"  {subject_name}: {count} questions")
    else:
        print(f"Mock test failed: {response.status_code} - {response.text}")

if __name__ == "__main__":
    debug_questions()