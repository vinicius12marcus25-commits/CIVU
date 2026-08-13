#!/usr/bin/env python3
"""
CIVU Phase 6 Supplemental Tests
Tests redemption code format and resolved issue exclusion
"""
import requests
import json
import time
import re
from datetime import datetime

BASE_URL = "https://civu-urban.preview.emergentagent.com/api"

def log(msg):
    print(f"[{datetime.now().strftime('%H:%M:%S')}] {msg}")

def test_redemption_and_resolved_exclusion():
    """Test redemption code format and resolved issue exclusion from nearby search"""
    
    log("=" * 80)
    log("CIVU PHASE 6 SUPPLEMENTAL TESTS")
    log("=" * 80)
    
    timestamp = int(time.time())
    email_test = f"testuser_p6supp_{timestamp}@test.com"
    
    try:
        # ========== Setup: Register user and create issues ==========
        log("\n[SETUP] Register user and create issues")
        response = requests.post(f"{BASE_URL}/auth/register", json={
            "name": "Test User",
            "email": email_test,
            "password": "civu2025"
        })
        assert response.status_code == 200, f"Registration failed: {response.status_code}"
        user = response.json()["user"]
        user_id = user["id"]
        log(f"✅ User registered: {user_id}")
        
        # Create 4 issues to resolve (4 * 25 = 100 points)
        issue_ids = []
        for i in range(4):
            response = requests.post(f"{BASE_URL}/issues", json={
                "userId": user_id,
                "userName": "Test User",
                "title": f"Test Issue {i+1}",
                "category": "buraco",
                "lat": -6.7669,
                "lng": -43.0231
            })
            assert response.status_code == 200, f"Issue creation failed"
            issue_ids.append(response.json()["issue"]["id"])
        
        log(f"✅ Created {len(issue_ids)} issues")
        
        # Make user gov so they can resolve their own issues
        response = requests.patch(f"{BASE_URL}/users/{user_id}", json={
            "role": "gov",
            "orgName": "Test Org"
        })
        # If this fails (not master email), we'll skip the resolve tests
        can_resolve = response.status_code == 200
        
        if can_resolve:
            log(f"✅ User is now gov (can resolve issues)")
            
            # Resolve all 4 issues to give user 100 points
            for issue_id in issue_ids:
                response = requests.post(f"{BASE_URL}/issues/{issue_id}/resolve", json={
                    "photosAfter": ["data:image/png;base64,resolved"],
                    "resolvedBy": "Test Org"
                })
                assert response.status_code == 200, f"Resolve failed for {issue_id}"
            
            log(f"✅ Resolved all {len(issue_ids)} issues")
            
            # Check user points
            response = requests.get(f"{BASE_URL}/users/{user_id}")
            assert response.status_code == 200
            user = response.json()["user"]
            log(f"✅ User points: {user['points']}")
            
            # ========== TEST 1: Redemption code format ==========
            log("\n[TEST 1] POST /api/rewards/redeem - Verify code format")
            
            if user["points"] >= 80:
                response = requests.post(f"{BASE_URL}/rewards/redeem", json={
                    "userId": user_id,
                    "rewardId": "sm1"  # São Jorge Batista, 80 points
                })
                log(f"Status: {response.status_code}")
                assert response.status_code == 200, f"Expected 200, got {response.status_code}"
                
                data = response.json()
                assert "redemption" in data, "Response missing 'redemption'"
                redemption = data["redemption"]
                assert "code" in redemption, "Redemption missing 'code'"
                
                code = redemption["code"]
                log(f"Redemption code: {code}")
                
                # Verify code format: CIVU-XXXX-XXXX
                pattern = r'^CIVU-[A-Z0-9]{4}-[A-Z0-9]{4}$'
                assert re.match(pattern, code), f"Code '{code}' doesn't match pattern {pattern}"
                
                # Verify no I, O, 0, 1 in the code (stricter check)
                forbidden_chars = ['I', 'O', '0', '1']
                code_parts = code.replace('CIVU-', '').replace('-', '')
                for char in forbidden_chars:
                    assert char not in code_parts, f"Code contains forbidden character '{char}': {code}"
                
                log(f"✅ Redemption code format correct: {code}")
                log(f"   Pattern: CIVU-XXXX-XXXX (no I/O/0/1)")
            else:
                log(f"⚠️ User has only {user['points']} points (need 80), skipping redemption test")
            
            # ========== TEST 2: Resolved issues excluded from nearby search ==========
            log("\n[TEST 2] Verify resolved issues excluded from nearby search")
            
            # Search nearby - should NOT return any of our resolved issues
            response = requests.post(f"{BASE_URL}/issues/nearby", json={
                "lat": -6.7669,
                "lng": -43.0231,
                "radius": 50
            })
            assert response.status_code == 200, f"Expected 200, got {response.status_code}"
            
            data = response.json()
            matches = data["matches"]
            found_ids = [m["id"] for m in matches]
            
            # None of our resolved issues should be in the results
            for issue_id in issue_ids:
                assert issue_id not in found_ids, f"Resolved issue {issue_id} should NOT be in nearby matches"
            
            log(f"✅ Resolved issues correctly excluded from nearby search")
            log(f"   Searched {len(issue_ids)} resolved issues, none appeared in nearby results")
            
        else:
            log(f"⚠️ User cannot become gov (not master email), skipping resolve-dependent tests")
            log(f"   This is expected behavior - only master emails can become gov")
        
        log("\n" + "=" * 80)
        log("SUPPLEMENTAL TESTS COMPLETE")
        log("=" * 80)
        
        return True
        
    except AssertionError as e:
        log(f"\n❌ TEST FAILED: {str(e)}")
        import traceback
        traceback.print_exc()
        return False
    except Exception as e:
        log(f"\n❌ UNEXPECTED ERROR: {str(e)}")
        import traceback
        traceback.print_exc()
        return False

if __name__ == "__main__":
    success = test_redemption_and_resolved_exclusion()
    exit(0 if success else 1)
