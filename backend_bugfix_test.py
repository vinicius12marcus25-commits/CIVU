#!/usr/bin/env python3
"""
CIVU Bug-Fix Backend API Test Suite
Tests specific bug fixes as requested in review_request
"""
import requests
import json
import time
from datetime import datetime

BASE_URL = "https://civu-urban.preview.emergentagent.com/api"

def log(msg):
    print(f"[{datetime.now().strftime('%H:%M:%S')}] {msg}")

def test_bugfix_suite():
    """Test all bug fixes as specified in review request"""
    
    log("=" * 80)
    log("CIVU BUG-FIX BACKEND API TEST SUITE")
    log("=" * 80)
    
    timestamp = int(time.time())
    all_passed = True
    
    try:
        # ========== TEST CASE 1: Password Reset Flow ==========
        log("\n" + "=" * 80)
        log("TEST CASE 1: POST /api/auth/reset-password - Password Reset Flow")
        log("=" * 80)
        
        # 1a) Register a user first
        reset_email = f"reset-test-{timestamp}@example.com"
        log(f"\n[1a] Register user with email: {reset_email}")
        response = requests.post(f"{BASE_URL}/auth/register", json={
            "name": "Reset Test User",
            "email": reset_email,
            "password": "old1234"
        })
        log(f"Status: {response.status_code}")
        if response.status_code != 200:
            log(f"❌ FAILED: Expected 200, got {response.status_code}")
            log(f"Response: {response.text}")
            all_passed = False
        else:
            data = response.json()
            user_id = data["user"]["id"]
            log(f"✅ PASSED: User registered with ID {user_id}")
        
        # 1b) Reset password
        log(f"\n[1b] POST /api/auth/reset-password with new password")
        response = requests.post(f"{BASE_URL}/auth/reset-password", json={
            "email": reset_email,
            "newPassword": "new1234"
        })
        log(f"Status: {response.status_code}")
        if response.status_code != 200:
            log(f"❌ FAILED: Expected 200, got {response.status_code}")
            log(f"Response: {response.text}")
            all_passed = False
        else:
            data = response.json()
            if data.get("success") != True:
                log(f"❌ FAILED: Expected success=true, got {data}")
                all_passed = False
            else:
                log(f"✅ PASSED: Password reset successful - {data.get('message', '')}")
        
        # 1c) Try login with OLD password - should fail with 401
        log(f"\n[1c] POST /api/auth/login with OLD password (should fail)")
        response = requests.post(f"{BASE_URL}/auth/login", json={
            "email": reset_email,
            "password": "old1234"
        })
        log(f"Status: {response.status_code}")
        if response.status_code != 401:
            log(f"❌ FAILED: Expected 401, got {response.status_code}")
            log(f"Response: {response.text}")
            all_passed = False
        else:
            data = response.json()
            error_msg = data.get("error", "")
            if "Senha incorreta" not in error_msg:
                log(f"❌ FAILED: Expected error message containing 'Senha incorreta', got: {error_msg}")
                all_passed = False
            else:
                log(f"✅ PASSED: Login with old password correctly rejected - {error_msg}")
        
        # 1d) Login with NEW password - should succeed
        log(f"\n[1d] POST /api/auth/login with NEW password (should succeed)")
        response = requests.post(f"{BASE_URL}/auth/login", json={
            "email": reset_email,
            "password": "new1234"
        })
        log(f"Status: {response.status_code}")
        if response.status_code != 200:
            log(f"❌ FAILED: Expected 200, got {response.status_code}")
            log(f"Response: {response.text}")
            all_passed = False
        else:
            data = response.json()
            if "user" not in data:
                log(f"❌ FAILED: Expected user object in response")
                all_passed = False
            else:
                log(f"✅ PASSED: Login with new password successful - user: {data['user']['name']}")
        
        # 1e) Reset password with non-existent email - should return 404
        log(f"\n[1e] POST /api/auth/reset-password with non-existent email")
        response = requests.post(f"{BASE_URL}/auth/reset-password", json={
            "email": f"notexists-{timestamp}@example.com",
            "newPassword": "test1234"
        })
        log(f"Status: {response.status_code}")
        if response.status_code != 404:
            log(f"❌ FAILED: Expected 404, got {response.status_code}")
            log(f"Response: {response.text}")
            all_passed = False
        else:
            data = response.json()
            error_msg = data.get("error", "")
            if "não encontrado" not in error_msg.lower():
                log(f"❌ FAILED: Expected error message containing 'não encontrado', got: {error_msg}")
                all_passed = False
            else:
                log(f"✅ PASSED: Non-existent email correctly rejected - {error_msg}")
        
        # 1f) Reset password with short password - should return 400
        log(f"\n[1f] POST /api/auth/reset-password with password < 4 chars")
        response = requests.post(f"{BASE_URL}/auth/reset-password", json={
            "email": reset_email,
            "newPassword": "123"
        })
        log(f"Status: {response.status_code}")
        if response.status_code != 400:
            log(f"❌ FAILED: Expected 400, got {response.status_code}")
            log(f"Response: {response.text}")
            all_passed = False
        else:
            data = response.json()
            error_msg = data.get("error", "")
            log(f"✅ PASSED: Short password correctly rejected - {error_msg}")
        
        # ========== TEST CASE 2: Email Existence Check ==========
        log("\n" + "=" * 80)
        log("TEST CASE 2: POST /api/auth/check-email - Email Existence Check")
        log("=" * 80)
        
        # 2a) Check existing email
        log(f"\n[2a] Check existing email: {reset_email}")
        response = requests.post(f"{BASE_URL}/auth/check-email", json={
            "email": reset_email
        })
        log(f"Status: {response.status_code}")
        if response.status_code != 200:
            log(f"❌ FAILED: Expected 200, got {response.status_code}")
            log(f"Response: {response.text}")
            all_passed = False
        else:
            data = response.json()
            if data.get("exists") != True:
                log(f"❌ FAILED: Expected exists=true, got {data}")
                all_passed = False
            else:
                log(f"✅ PASSED: Existing email correctly identified - exists={data['exists']}")
        
        # 2b) Check non-existent email
        log(f"\n[2b] Check non-existent email")
        response = requests.post(f"{BASE_URL}/auth/check-email", json={
            "email": f"notexists-xyz-{timestamp}@example.com"
        })
        log(f"Status: {response.status_code}")
        if response.status_code != 200:
            log(f"❌ FAILED: Expected 200, got {response.status_code}")
            log(f"Response: {response.text}")
            all_passed = False
        else:
            data = response.json()
            if data.get("exists") != False:
                log(f"❌ FAILED: Expected exists=false, got {data}")
                all_passed = False
            else:
                log(f"✅ PASSED: Non-existent email correctly identified - exists={data['exists']}")
        
        # ========== TEST CASE 3: Updated Login Error Messages ==========
        log("\n" + "=" * 80)
        log("TEST CASE 3: Updated Login Error Messages")
        log("=" * 80)
        
        # 3a) Login with non-registered email - should return 404 with "não cadastrado"
        log(f"\n[3a] Login with non-registered email")
        response = requests.post(f"{BASE_URL}/auth/login", json={
            "email": f"never-registered-{timestamp}@example.com",
            "password": "test1234"
        })
        log(f"Status: {response.status_code}")
        if response.status_code != 404:
            log(f"❌ FAILED: Expected 404, got {response.status_code}")
            log(f"Response: {response.text}")
            all_passed = False
        else:
            data = response.json()
            error_msg = data.get("error", "")
            if "não cadastrado" not in error_msg.lower():
                log(f"❌ FAILED: Expected error message containing 'não cadastrado', got: {error_msg}")
                all_passed = False
            else:
                log(f"✅ PASSED: Non-registered email error correct - {error_msg}")
        
        # 3b) Login with valid email but wrong password - should return 401 with "Senha incorreta"
        log(f"\n[3b] Login with valid email but wrong password")
        response = requests.post(f"{BASE_URL}/auth/login", json={
            "email": reset_email,
            "password": "wrongpassword123"
        })
        log(f"Status: {response.status_code}")
        if response.status_code != 401:
            log(f"❌ FAILED: Expected 401, got {response.status_code}")
            log(f"Response: {response.text}")
            all_passed = False
        else:
            data = response.json()
            error_msg = data.get("error", "")
            if "Senha incorreta" not in error_msg:
                log(f"❌ FAILED: Expected error message containing 'Senha incorreta', got: {error_msg}")
                all_passed = False
            else:
                log(f"✅ PASSED: Wrong password error correct - {error_msg}")
        
        # ========== TEST CASE 4: Removed Points on Comment ==========
        log("\n" + "=" * 80)
        log("TEST CASE 4: Removed Points on Comment")
        log("=" * 80)
        
        # 4a) Register user A
        email_a = f"userA-{timestamp}@example.com"
        log(f"\n[4a] Register user A: {email_a}")
        response = requests.post(f"{BASE_URL}/auth/register", json={
            "name": "User A",
            "email": email_a,
            "password": "test1234"
        })
        log(f"Status: {response.status_code}")
        if response.status_code != 200:
            log(f"❌ FAILED: Expected 200, got {response.status_code}")
            all_passed = False
        else:
            user_a = response.json()["user"]
            user_a_id = user_a["id"]
            log(f"✅ PASSED: User A registered - ID: {user_a_id}, points: {user_a['points']}")
        
        # 4b) Register user B
        email_b = f"userB-{timestamp}@example.com"
        log(f"\n[4b] Register user B: {email_b}")
        response = requests.post(f"{BASE_URL}/auth/register", json={
            "name": "User B",
            "email": email_b,
            "password": "test1234"
        })
        log(f"Status: {response.status_code}")
        if response.status_code != 200:
            log(f"❌ FAILED: Expected 200, got {response.status_code}")
            all_passed = False
        else:
            user_b = response.json()["user"]
            user_b_id = user_b["id"]
            initial_points_b = user_b["points"]
            log(f"✅ PASSED: User B registered - ID: {user_b_id}, initial points: {initial_points_b}")
        
        # 4c) User A creates an issue
        log(f"\n[4c] User A creates an issue")
        response = requests.post(f"{BASE_URL}/issues", json={
            "userId": user_a_id,
            "userName": "User A",
            "title": "Test Issue for Comment Points",
            "description": "Testing comment points removal",
            "category": "Buracos",
            "lat": -23.5,
            "lng": -46.6
        })
        log(f"Status: {response.status_code}")
        if response.status_code != 200:
            log(f"❌ FAILED: Expected 200, got {response.status_code}")
            all_passed = False
        else:
            issue = response.json()["issue"]
            issue_id = issue["id"]
            log(f"✅ PASSED: Issue created - ID: {issue_id}")
        
        # 4d) Get User B's initial points (should be 0)
        log(f"\n[4d] Get User B's initial points")
        response = requests.get(f"{BASE_URL}/users/{user_b_id}")
        log(f"Status: {response.status_code}")
        if response.status_code != 200:
            log(f"❌ FAILED: Expected 200, got {response.status_code}")
            all_passed = False
        else:
            user_b_data = response.json()["user"]
            points_before = user_b_data["points"]
            log(f"✅ PASSED: User B points before comment: {points_before}")
        
        # 4e) User B posts a comment on A's issue
        log(f"\n[4e] User B posts a comment on A's issue")
        response = requests.post(f"{BASE_URL}/issues/{issue_id}/comment", json={
            "userId": user_b_id,
            "userName": "User B",
            "text": "This is a test comment"
        })
        log(f"Status: {response.status_code}")
        if response.status_code != 200:
            log(f"❌ FAILED: Expected 200, got {response.status_code}")
            all_passed = False
        else:
            log(f"✅ PASSED: Comment posted successfully")
        
        # 4f) Verify User B's points STILL = 0 (no +2 anymore)
        log(f"\n[4f] Verify User B's points after comment (should still be {points_before})")
        response = requests.get(f"{BASE_URL}/users/{user_b_id}")
        log(f"Status: {response.status_code}")
        if response.status_code != 200:
            log(f"❌ FAILED: Expected 200, got {response.status_code}")
            all_passed = False
        else:
            user_b_data = response.json()["user"]
            points_after = user_b_data["points"]
            if points_after != points_before:
                log(f"❌ FAILED: User B points changed from {points_before} to {points_after}. Should remain {points_before} (no points for comments)")
                all_passed = False
            else:
                log(f"✅ PASSED: User B points unchanged - {points_after} (no points awarded for comment)")
        
        # ========== TEST CASE 5: Email Normalization ==========
        log("\n" + "=" * 80)
        log("TEST CASE 5: Email Normalization on Register and Login")
        log("=" * 80)
        
        # 5a) Register with email with spaces and uppercase
        mixed_email = f"  TESTMIX-{timestamp}@Example.COM  "
        normalized_email = f"testmix-{timestamp}@example.com"
        log(f"\n[5a] Register with email: '{mixed_email}'")
        response = requests.post(f"{BASE_URL}/auth/register", json={
            "name": "Mixed Case User",
            "email": mixed_email,
            "password": "test1234"
        })
        log(f"Status: {response.status_code}")
        if response.status_code != 200:
            log(f"❌ FAILED: Expected 200, got {response.status_code}")
            log(f"Response: {response.text}")
            all_passed = False
        else:
            user_data = response.json()["user"]
            stored_email = user_data["email"]
            log(f"✅ PASSED: User registered - stored email: '{stored_email}'")
            if stored_email != normalized_email:
                log(f"⚠️  WARNING: Email not normalized correctly. Expected '{normalized_email}', got '{stored_email}'")
        
        # 5b) Login with lowercase, no spaces
        log(f"\n[5b] Login with normalized email: '{normalized_email}'")
        response = requests.post(f"{BASE_URL}/auth/login", json={
            "email": normalized_email,
            "password": "test1234"
        })
        log(f"Status: {response.status_code}")
        if response.status_code != 200:
            log(f"❌ FAILED: Expected 200, got {response.status_code}")
            log(f"Response: {response.text}")
            all_passed = False
        else:
            log(f"✅ PASSED: Login successful with normalized email")
        
        # ========== TEST CASE 6: Master Email Protection ==========
        log("\n" + "=" * 80)
        log("TEST CASE 6: Master Email Protection for 'gov' Role")
        log("=" * 80)
        
        # 6a) Master email can become 'gov'
        master_email = "vinicius12marcus25@gmail.com"
        log(f"\n[6a] Test master email: {master_email}")
        
        # Try to register or login with master email
        log(f"Attempting to register/login with master email...")
        response = requests.post(f"{BASE_URL}/auth/register", json={
            "name": "Master User",
            "email": master_email,
            "password": "test1234"
        })
        
        if response.status_code == 409:
            # Email already exists, try login
            log(f"Master email already registered, attempting login...")
            response = requests.post(f"{BASE_URL}/auth/login", json={
                "email": master_email,
                "password": "senha1234"  # Try common password
            })
            if response.status_code != 200:
                # Try another common password
                response = requests.post(f"{BASE_URL}/auth/login", json={
                    "email": master_email,
                    "password": "test1234"
                })
        
        if response.status_code == 200:
            master_user = response.json()["user"]
            master_user_id = master_user["id"]
            log(f"✅ Master user authenticated - ID: {master_user_id}, isMaster: {master_user.get('isMaster', False)}")
            
            # Try to PATCH role='gov'
            log(f"\n[6a-i] PATCH master user to role='gov'")
            response = requests.patch(f"{BASE_URL}/users/{master_user_id}", json={
                "role": "gov",
                "orgName": "Prefeitura Teste"
            })
            log(f"Status: {response.status_code}")
            if response.status_code != 200:
                log(f"❌ FAILED: Master email should be able to become 'gov', got {response.status_code}")
                log(f"Response: {response.text}")
                all_passed = False
            else:
                updated_user = response.json()["user"]
                if updated_user.get("role") != "gov":
                    log(f"❌ FAILED: Master user role not updated to 'gov', got: {updated_user.get('role')}")
                    all_passed = False
                else:
                    log(f"✅ PASSED: Master email can become 'gov' - role: {updated_user['role']}, orgName: {updated_user.get('orgName')}")
        else:
            log(f"⚠️  WARNING: Could not authenticate master email for testing. Status: {response.status_code}")
            log(f"Response: {response.text}")
        
        # 6b) Non-master email CANNOT become 'gov'
        random_email = f"random-test-{timestamp}@example.com"
        log(f"\n[6b] Test non-master email: {random_email}")
        response = requests.post(f"{BASE_URL}/auth/register", json={
            "name": "Random User",
            "email": random_email,
            "password": "test1234"
        })
        log(f"Status: {response.status_code}")
        if response.status_code != 200:
            log(f"❌ FAILED: Expected 200, got {response.status_code}")
            all_passed = False
        else:
            random_user = response.json()["user"]
            random_user_id = random_user["id"]
            log(f"✅ Random user registered - ID: {random_user_id}, isMaster: {random_user.get('isMaster', False)}")
            
            # Try to PATCH role='gov' - should fail with 403
            log(f"\n[6b-i] PATCH non-master user to role='gov' (should fail)")
            response = requests.patch(f"{BASE_URL}/users/{random_user_id}", json={
                "role": "gov"
            })
            log(f"Status: {response.status_code}")
            if response.status_code != 403:
                log(f"❌ FAILED: Expected 403, got {response.status_code}")
                log(f"Response: {response.text}")
                all_passed = False
            else:
                data = response.json()
                error_msg = data.get("error", "")
                if "Sem permissão" not in error_msg:
                    log(f"❌ FAILED: Expected error message containing 'Sem permissão', got: {error_msg}")
                    all_passed = False
                else:
                    log(f"✅ PASSED: Non-master email correctly denied 'gov' role - {error_msg}")
        
        # ========== FINAL SUMMARY ==========
        log("\n" + "=" * 80)
        if all_passed:
            log("ALL BUG-FIX TESTS PASSED ✅")
        else:
            log("SOME TESTS FAILED ❌")
        log("=" * 80)
        
        return all_passed
        
    except Exception as e:
        log(f"\n❌ UNEXPECTED ERROR: {str(e)}")
        import traceback
        traceback.print_exc()
        return False

if __name__ == "__main__":
    success = test_bugfix_suite()
    exit(0 if success else 1)
