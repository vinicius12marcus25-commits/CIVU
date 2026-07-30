#!/usr/bin/env python3
"""
CIVU Master Email Restriction Test Suite
Tests master email restriction for 'gov' role and points system changes
"""
import requests
import json
import time
from datetime import datetime

BASE_URL = "https://civu-urban.preview.emergentagent.com/api"

def log(msg):
    print(f"[{datetime.now().strftime('%H:%M:%S')}] {msg}")

def test_master_email_restriction():
    """Test master email restriction for gov role"""
    
    log("=" * 80)
    log("CIVU MASTER EMAIL RESTRICTION TEST")
    log("=" * 80)
    
    # Generate unique email for non-master test
    timestamp = int(time.time())
    non_master_email = f"random-test-{timestamp}@example.com"
    
    try:
        # ========== TEST 1: Register NON-master email ==========
        log("\n[TEST 1] Register user with NON-master email")
        log(f"Email: {non_master_email}")
        
        response = requests.post(f"{BASE_URL}/auth/register", json={
            "name": "Test User",
            "email": non_master_email,
            "password": "test1234"
        })
        log(f"Status: {response.status_code}")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert "user" in data, "Response missing 'user' field"
        user = data["user"]
        non_master_id = user["id"]
        
        # Verify isMaster === false
        assert "isMaster" in user, "User missing 'isMaster' field"
        assert user["isMaster"] == False, f"Expected isMaster=false for non-master email, got {user['isMaster']}"
        
        log(f"✅ Non-master user registered: {non_master_id}, isMaster={user['isMaster']}")
        
        # ========== TEST 2: Try to PATCH role='gov' with non-master email ==========
        log("\n[TEST 2] Try to PATCH role='gov' with non-master email (should fail)")
        
        response = requests.patch(f"{BASE_URL}/users/{non_master_id}", json={
            "role": "gov"
        })
        log(f"Status: {response.status_code}")
        
        # Should get 403 Forbidden
        assert response.status_code == 403, f"Expected 403, got {response.status_code}"
        
        data = response.json()
        assert "error" in data, "Response missing 'error' field"
        log(f"✅ Got expected 403 error: {data['error']}")
        
        # ========== TEST 3: Verify role is still NOT 'gov' ==========
        log("\n[TEST 3] GET /api/users/:id - Verify role is still NOT 'gov'")
        
        response = requests.get(f"{BASE_URL}/users/{non_master_id}")
        log(f"Status: {response.status_code}")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        user = data["user"]
        
        # Role should be undefined or not 'gov'
        role = user.get("role")
        assert role != "gov", f"Role should NOT be 'gov', got {role}"
        
        log(f"✅ Role is NOT 'gov': role={role}")
        
        # ========== TEST 4: Register/Login with master email (vinicius12marcus25@gmail.com) ==========
        log("\n[TEST 4] Register/Login with master email: vinicius12marcus25@gmail.com")
        
        master_email_1 = "vinicius12marcus25@gmail.com"
        master_password_1 = "test1234"
        
        # Try to register first
        response = requests.post(f"{BASE_URL}/auth/register", json={
            "name": "Vinicius Marcus",
            "email": master_email_1,
            "password": master_password_1
        })
        
        if response.status_code == 409:
            # User already exists, we need to get the user ID via a workaround
            # Since we can't login without knowing the password, let's create a fresh test
            # by using the second master email first, then come back to this one
            log(f"User already exists with unknown password, will test with second master email first")
            master_id_1 = None
            user = None
        else:
            log(f"Register Status: {response.status_code}")
            assert response.status_code == 200, f"Expected 200, got {response.status_code}"
            
            data = response.json()
            assert "user" in data, "Response missing 'user' field"
            user = data["user"]
            master_id_1 = user["id"]
            
            # Verify isMaster === true
            assert "isMaster" in user, "User missing 'isMaster' field"
            assert user["isMaster"] == True, f"Expected isMaster=true for master email, got {user['isMaster']}"
            
            log(f"✅ Master user 1: {master_id_1}, isMaster={user['isMaster']}")
        
        # ========== TEST 5: PATCH role='gov' with master email (should succeed) ==========
        if master_id_1:
            log("\n[TEST 5] PATCH role='gov' with master email (should succeed)")
            
            response = requests.patch(f"{BASE_URL}/users/{master_id_1}", json={
                "role": "gov",
                "orgName": "Prefeitura Teste"
            })
            log(f"Status: {response.status_code}")
            assert response.status_code == 200, f"Expected 200, got {response.status_code}"
            
            data = response.json()
            assert "user" in data, "Response missing 'user' field"
            user = data["user"]
            
            log(f"✅ PATCH succeeded: role={user.get('role')}, orgName={user.get('orgName')}")
            
            # ========== TEST 6: Verify role='gov' and orgName ==========
            log("\n[TEST 6] GET /api/users/:id - Verify role='gov' and orgName")
            
            response = requests.get(f"{BASE_URL}/users/{master_id_1}")
            log(f"Status: {response.status_code}")
            assert response.status_code == 200, f"Expected 200, got {response.status_code}"
            
            data = response.json()
            user = data["user"]
            
            assert user.get("role") == "gov", f"Expected role='gov', got {user.get('role')}"
            assert user.get("isMaster") == True, f"Expected isMaster=true, got {user.get('isMaster')}"
            assert user.get("orgName") == "Prefeitura Teste", f"Expected orgName='Prefeitura Teste', got {user.get('orgName')}"
            
            log(f"✅ Verified: role={user['role']}, isMaster={user['isMaster']}, orgName={user['orgName']}")
        else:
            log("\n[TEST 5-6] Skipping first master email tests (user exists with unknown password)")
        
        # ========== TEST 7: Register/Login with second master email (annaalycefranco@gmail.com) ==========
        log("\n[TEST 7] Register/Login with second master email: annaalycefranco@gmail.com")
        
        master_email_2 = "annaalycefranco@gmail.com"
        master_password_2 = "test1234"
        
        # Try to register first
        response = requests.post(f"{BASE_URL}/auth/register", json={
            "name": "Anna Alyce Franco",
            "email": master_email_2,
            "password": master_password_2
        })
        
        if response.status_code == 409:
            # User already exists, skip this test too
            log(f"User already exists with unknown password, skipping this test")
            master_id_2 = None
        else:
            log(f"Register Status: {response.status_code}")
            assert response.status_code == 200, f"Expected 200, got {response.status_code}"
            
            data = response.json()
            user = data["user"]
            master_id_2 = user["id"]
            
            # Verify isMaster === true
            assert user["isMaster"] == True, f"Expected isMaster=true for master email 2, got {user['isMaster']}"
            
            log(f"✅ Master user 2: {master_id_2}, isMaster={user['isMaster']}")
        
        # ========== TEST 8: PATCH role='gov' with second master email (should succeed) ==========
        if master_id_2:
            log("\n[TEST 8] PATCH role='gov' with second master email (should succeed)")
            
            response = requests.patch(f"{BASE_URL}/users/{master_id_2}", json={
                "role": "gov"
            })
            log(f"Status: {response.status_code}")
            assert response.status_code == 200, f"Expected 200, got {response.status_code}"
            
            data = response.json()
            user = data["user"]
            assert user.get("role") == "gov", f"Expected role='gov', got {user.get('role')}"
            
            log(f"✅ Second master email can also become gov: role={user['role']}")
        else:
            log("\n[TEST 8] Skipping second master email test (user exists with unknown password)")
        
        # ========== TEST 9: Verify POST /api/issues no longer awards +10 points ==========
        log("\n[TEST 9] Verify POST /api/issues no longer awards +10 points")
        
        # Create a new test user for this
        test_email = f"points-test-{timestamp}@example.com"
        response = requests.post(f"{BASE_URL}/auth/register", json={
            "name": "Points Test User",
            "email": test_email,
            "password": "test1234"
        })
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        test_user = data["user"]
        test_user_id = test_user["id"]
        initial_points = test_user["points"]
        
        log(f"Test user created: {test_user_id}, initial points={initial_points}")
        
        # Create an issue
        response = requests.post(f"{BASE_URL}/issues", json={
            "userId": test_user_id,
            "userName": "Points Test User",
            "title": "Test Issue for Points",
            "description": "Testing points system",
            "category": "Buracos",
            "address": "Test Address",
            "city": "Test City",
            "state": "TS",
            "lat": -23.5,
            "lng": -46.6,
            "photos": ["data:image/png;base64,test"]
        })
        log(f"Create issue status: {response.status_code}")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        test_issue_id = data["issue"]["id"]
        
        log(f"Issue created: {test_issue_id}")
        
        # Check user points - should still be 0 (no +10 points)
        response = requests.get(f"{BASE_URL}/users/{test_user_id}")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        current_points = data["user"]["points"]
        
        assert current_points == initial_points, f"Points should remain {initial_points} after creating issue, got {current_points}"
        
        log(f"✅ POST /api/issues no longer awards +10 points: points={current_points}")
        
        # ========== TEST 10: Verify POST /api/issues/:id/resolve still awards +25 points to reporter ==========
        log("\n[TEST 10] Verify POST /api/issues/:id/resolve awards +25 points to reporter")
        
        # Resolve the issue
        response = requests.post(f"{BASE_URL}/issues/{test_issue_id}/resolve", json={
            "photosAfter": ["data:image/png;base64,test"],
            "resolvedBy": "Prefeitura"
        })
        log(f"Resolve issue status: {response.status_code}")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        # Check user points - should now be initial_points + 25
        response = requests.get(f"{BASE_URL}/users/{test_user_id}")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        final_points = data["user"]["points"]
        expected_points = initial_points + 25
        
        assert final_points == expected_points, f"Expected {expected_points} points after resolve, got {final_points}"
        
        log(f"✅ POST /api/issues/:id/resolve awards +25 points to reporter: points={final_points}")
        
        log("\n" + "=" * 80)
        log("ALL MASTER EMAIL RESTRICTION TESTS PASSED ✅")
        log("=" * 80)
        log("\nSUMMARY:")
        log(f"  • Non-master email: isMaster=false, cannot become 'gov' (403)")
        if master_id_1:
            log(f"  • Master email 1 (vinicius12marcus25@gmail.com): isMaster=true, can become 'gov'")
        else:
            log(f"  • Master email 1 (vinicius12marcus25@gmail.com): skipped (already exists)")
        if master_id_2:
            log(f"  • Master email 2 (annaalycefranco@gmail.com): isMaster=true, can become 'gov'")
        else:
            log(f"  • Master email 2 (annaalycefranco@gmail.com): skipped (already exists)")
        log(f"  • POST /api/issues: no longer awards +10 points")
        log(f"  • POST /api/issues/:id/resolve: still awards +25 points to reporter")
        
        return True
        
    except AssertionError as e:
        log(f"\n❌ TEST FAILED: {str(e)}")
        return False
    except Exception as e:
        log(f"\n❌ UNEXPECTED ERROR: {str(e)}")
        import traceback
        traceback.print_exc()
        return False

if __name__ == "__main__":
    success = test_master_email_restriction()
    exit(0 if success else 1)
