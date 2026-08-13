#!/usr/bin/env python3
"""
CIVU Phase 5 (LGPD + UX) Backend API Test Suite
Tests all Phase 5 endpoints with comprehensive flow
"""
import requests
import json
import time
from datetime import datetime

BASE_URL = "https://civu-urban.preview.emergentagent.com/api"

def log(msg):
    print(f"[{datetime.now().strftime('%H:%M:%S')}] {msg}")

def test_phase5_complete_flow():
    """Test complete Phase 5 flow as specified in review request"""
    
    log("=" * 80)
    log("CIVU PHASE 5 (LGPD + UX) BACKEND API TEST - COMPLETE FLOW")
    log("=" * 80)
    
    # Generate unique emails for this test run
    timestamp = int(time.time())
    email_a = f"userA_{timestamp}@test.com"
    email_b = f"userB_{timestamp}@test.com"
    
    user_a_id = None
    user_b_id = None
    issue_ids = []
    
    try:
        # ========== TEST 1: Password validation on register (< 6 chars) ==========
        log("\n[TEST 1] POST /api/auth/register - Password < 6 chars should fail")
        response = requests.post(f"{BASE_URL}/auth/register", json={
            "name": "Test User",
            "email": f"test_{timestamp}_short@test.com",
            "password": "12345"
        })
        log(f"Status: {response.status_code}")
        assert response.status_code == 400, f"Expected 400, got {response.status_code}"
        data = response.json()
        assert "error" in data, "Response missing 'error' field"
        assert "mínimo 6 caracteres" in data["error"].lower() or "6 caracteres" in data["error"], f"Expected password length error, got: {data['error']}"
        log(f"✅ Password < 6 chars rejected: {data['error']}")
        
        # ========== TEST 2: Password validation on register (no number) ==========
        log("\n[TEST 2] POST /api/auth/register - Password without number should fail")
        response = requests.post(f"{BASE_URL}/auth/register", json={
            "name": "Test User",
            "email": f"test_{timestamp}_nonum@test.com",
            "password": "abcdef"
        })
        log(f"Status: {response.status_code}")
        assert response.status_code == 400, f"Expected 400, got {response.status_code}"
        data = response.json()
        assert "error" in data, "Response missing 'error' field"
        assert "número" in data["error"].lower() or "numero" in data["error"].lower(), f"Expected number requirement error, got: {data['error']}"
        log(f"✅ Password without number rejected: {data['error']}")
        
        # ========== TEST 3: Password validation on register (no letter) ==========
        log("\n[TEST 3] POST /api/auth/register - Password without letter should fail")
        response = requests.post(f"{BASE_URL}/auth/register", json={
            "name": "Test User",
            "email": f"test_{timestamp}_noletter@test.com",
            "password": "123456"
        })
        log(f"Status: {response.status_code}")
        assert response.status_code == 400, f"Expected 400, got {response.status_code}"
        data = response.json()
        assert "error" in data, "Response missing 'error' field"
        assert "letra" in data["error"].lower(), f"Expected letter requirement error, got: {data['error']}"
        log(f"✅ Password without letter rejected: {data['error']}")
        
        # ========== TEST 4: Register User A with valid password ==========
        log("\n[TEST 4] POST /api/auth/register - User A with valid password 'civu2025'")
        response = requests.post(f"{BASE_URL}/auth/register", json={
            "name": "Maria Silva",
            "email": email_a,
            "phone": "11987654321",
            "city": "São Paulo",
            "state": "SP",
            "password": "civu2025"
        })
        log(f"Status: {response.status_code}")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert "user" in data, "Response missing 'user' field"
        user_a = data["user"]
        user_a_id = user_a["id"]
        
        log(f"✅ User A registered: {user_a_id}")
        
        # ========== TEST 5: Register User B with valid password ==========
        log("\n[TEST 5] POST /api/auth/register - User B with valid password 'civu2025'")
        response = requests.post(f"{BASE_URL}/auth/register", json={
            "name": "João Santos",
            "email": email_b,
            "phone": "11912345678",
            "city": "São Paulo",
            "state": "SP",
            "password": "civu2025"
        })
        log(f"Status: {response.status_code}")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        user_b = data["user"]
        user_b_id = user_b["id"]
        
        log(f"✅ User B registered: {user_b_id}")
        
        # ========== TEST 6: User A creates 3 issues in valid categories ==========
        log("\n[TEST 6] POST /api/issues - User A creates 3 issues in valid categories")
        
        valid_issues = [
            {"category": "buraco", "title": "Buraco na rua", "lat": -23.561684, "lng": -46.655981},
            {"category": "iluminacao", "title": "Poste queimado", "lat": -23.562, "lng": -46.656},
            {"category": "lixo", "title": "Lixo acumulado", "lat": -23.563, "lng": -46.657}
        ]
        
        for issue_data in valid_issues:
            response = requests.post(f"{BASE_URL}/issues", json={
                "userId": user_a_id,
                "userName": "Maria Silva",
                "title": issue_data["title"],
                "description": "Descrição do problema",
                "category": issue_data["category"],
                "address": "Av. Paulista, 1000",
                "city": "São Paulo",
                "state": "SP",
                "lat": issue_data["lat"],
                "lng": issue_data["lng"]
            })
            log(f"  Creating issue with category '{issue_data['category']}': Status {response.status_code}")
            assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
            data = response.json()
            issue_ids.append(data["issue"]["id"])
        
        log(f"✅ User A created 3 issues: {len(issue_ids)} issues")
        
        # ========== TEST 7: Try to create issue with invalid category ==========
        log("\n[TEST 7] POST /api/issues - Invalid category should fail")
        response = requests.post(f"{BASE_URL}/issues", json={
            "userId": user_a_id,
            "userName": "Maria Silva",
            "title": "Teste categoria inválida",
            "description": "Teste",
            "category": "invalid_cat",
            "address": "Av. Paulista, 1000",
            "city": "São Paulo",
            "state": "SP",
            "lat": -23.561684,
            "lng": -46.655981
        })
        log(f"Status: {response.status_code}")
        assert response.status_code == 400, f"Expected 400, got {response.status_code}"
        data = response.json()
        assert "error" in data, "Response missing 'error' field"
        assert "categoria inválida" in data["error"].lower() or "categoria invalida" in data["error"].lower(), f"Expected category error, got: {data['error']}"
        log(f"✅ Invalid category rejected: {data['error']}")
        
        # ========== TEST 8: Cancel one of A's issues ==========
        log("\n[TEST 8] PATCH /api/issues/:id/status - Cancel one issue")
        response = requests.patch(f"{BASE_URL}/issues/{issue_ids[0]}/status", json={
            "status": "Cancelado",
            "note": "Cancelado para teste"
        })
        log(f"Status: {response.status_code}")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        log(f"✅ Issue {issue_ids[0]} cancelled")
        
        # ========== TEST 9: Verify /api/stats excludes Cancelado from total ==========
        log("\n[TEST 9] GET /api/stats - Verify total excludes Cancelado")
        response = requests.get(f"{BASE_URL}/stats")
        log(f"Status: {response.status_code}")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert "total" in data, "Response missing 'total'"
        assert "analysis" in data, "Response missing 'analysis'"
        assert "inProgress" in data, "Response missing 'inProgress'"
        assert "resolved" in data, "Response missing 'resolved'"
        
        # Verify formula: total = analysis + inProgress + resolved (excludes Cancelado)
        calculated_total = data["analysis"] + data["inProgress"] + data["resolved"]
        assert data["total"] == calculated_total, f"Total should equal analysis+inProgress+resolved. Got total={data['total']}, calculated={calculated_total}"
        
        log(f"✅ Stats correct: total={data['total']}, analysis={data['analysis']}, inProgress={data['inProgress']}, resolved={data['resolved']}")
        log(f"   Formula verified: total ({data['total']}) = analysis ({data['analysis']}) + inProgress ({data['inProgress']}) + resolved ({data['resolved']})")
        
        # ========== TEST 10: User B comments on User A's issue ==========
        log("\n[TEST 10] POST /api/issues/:id/comment - User B comments on A's issue")
        response = requests.post(f"{BASE_URL}/issues/{issue_ids[1]}/comment", json={
            "userId": user_b_id,
            "userName": "João Santos",
            "text": "Esse problema é muito sério!"
        })
        log(f"Status: {response.status_code}")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        log(f"✅ User B commented on issue {issue_ids[1]}")
        
        # ========== TEST 11: Export User A's data ==========
        log("\n[TEST 11] GET /api/users/:id/export - Export User A's data")
        response = requests.get(f"{BASE_URL}/users/{user_a_id}/export")
        log(f"Status: {response.status_code}")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert "exportedAt" in data, "Response missing 'exportedAt'"
        assert "user" in data, "Response missing 'user'"
        assert "issues" in data, "Response missing 'issues'"
        assert "redemptions" in data, "Response missing 'redemptions'"
        
        # Verify no password field in user
        assert "password" not in data["user"], "User data should NOT contain password field"
        
        # Verify issues array
        assert isinstance(data["issues"], list), "issues should be an array"
        assert len(data["issues"]) >= 3, f"Expected at least 3 issues, got {len(data['issues'])}"
        
        log(f"✅ User A data exported: {len(data['issues'])} issues, no password field")
        
        # ========== TEST 12: Forgot password - request code ==========
        log("\n[TEST 12] POST /api/auth/forgot-password - Request password reset code")
        response = requests.post(f"{BASE_URL}/auth/forgot-password", json={
            "email": email_a
        })
        log(f"Status: {response.status_code}")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert "mockCode" in data, "Response missing 'mockCode'"
        assert "mocked" in data, "Response missing 'mocked'"
        assert data["mocked"] == True, f"Expected mocked=True, got {data['mocked']}"
        
        mock_code = data["mockCode"]
        log(f"✅ Password reset code generated: {mock_code}")
        
        # ========== TEST 13: Forgot password - non-existent email should fail ==========
        log("\n[TEST 13] POST /api/auth/forgot-password - Non-existent email should fail")
        response = requests.post(f"{BASE_URL}/auth/forgot-password", json={
            "email": f"nonexistent_{timestamp}@test.com"
        })
        log(f"Status: {response.status_code}")
        assert response.status_code == 404, f"Expected 404, got {response.status_code}"
        data = response.json()
        assert "error" in data, "Response missing 'error' field"
        log(f"✅ Non-existent email rejected: {data['error']}")
        
        # ========== TEST 14: Reset password with invalid code ==========
        log("\n[TEST 14] POST /api/auth/reset-password - Invalid code should fail")
        response = requests.post(f"{BASE_URL}/auth/reset-password", json={
            "email": email_a,
            "code": "999999",
            "newPassword": "newpass1"
        })
        log(f"Status: {response.status_code}")
        assert response.status_code == 400, f"Expected 400, got {response.status_code}"
        data = response.json()
        assert "error" in data, "Response missing 'error' field"
        assert "código inválido" in data["error"].lower() or "codigo invalido" in data["error"].lower(), f"Expected invalid code error, got: {data['error']}"
        log(f"✅ Invalid code rejected: {data['error']}")
        
        # ========== TEST 15: Reset password with valid code but weak password ==========
        log("\n[TEST 15] POST /api/auth/reset-password - Weak password should fail")
        response = requests.post(f"{BASE_URL}/auth/reset-password", json={
            "email": email_a,
            "code": mock_code,
            "newPassword": "abc"
        })
        log(f"Status: {response.status_code}")
        assert response.status_code == 400, f"Expected 400, got {response.status_code}"
        data = response.json()
        assert "error" in data, "Response missing 'error' field"
        assert "6 caracteres" in data["error"] or "letra" in data["error"].lower() or "número" in data["error"].lower(), f"Expected password validation error, got: {data['error']}"
        log(f"✅ Weak password rejected: {data['error']}")
        
        # ========== TEST 16: Reset password with valid code and strong password ==========
        log("\n[TEST 16] POST /api/auth/reset-password - Valid code and strong password")
        response = requests.post(f"{BASE_URL}/auth/reset-password", json={
            "email": email_a,
            "code": mock_code,
            "newPassword": "newpass1"
        })
        log(f"Status: {response.status_code}")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert "success" in data, "Response missing 'success' field"
        assert data["success"] == True, f"Expected success=True, got {data['success']}"
        log(f"✅ Password reset successful")
        
        # ========== TEST 17: Try to reset password again with same code (should fail - already used) ==========
        log("\n[TEST 17] POST /api/auth/reset-password - Same code should not work twice")
        response = requests.post(f"{BASE_URL}/auth/reset-password", json={
            "email": email_a,
            "code": mock_code,
            "newPassword": "anotherpass1"
        })
        log(f"Status: {response.status_code}")
        assert response.status_code == 400, f"Expected 400 (code already used), got {response.status_code}"
        data = response.json()
        assert "error" in data, "Response missing 'error' field"
        assert "código inválido" in data["error"].lower() or "codigo invalido" in data["error"].lower(), f"Expected invalid code error, got: {data['error']}"
        log(f"✅ Same code rejected on second use: {data['error']}")
        
        # ========== TEST 18: Login with new password ==========
        log("\n[TEST 18] POST /api/auth/login - Login with new password")
        response = requests.post(f"{BASE_URL}/auth/login", json={
            "email": email_a,
            "password": "newpass1"
        })
        log(f"Status: {response.status_code}")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert "user" in data, "Response missing 'user'"
        assert data["user"]["id"] == user_a_id, "User ID mismatch"
        log(f"✅ Login with new password successful")
        
        # ========== TEST 19: Verify old password doesn't work ==========
        log("\n[TEST 19] POST /api/auth/login - Old password should fail")
        response = requests.post(f"{BASE_URL}/auth/login", json={
            "email": email_a,
            "password": "civu2025"
        })
        log(f"Status: {response.status_code}")
        assert response.status_code == 401, f"Expected 401, got {response.status_code}"
        log(f"✅ Old password correctly rejected")
        
        # ========== TEST 20: Verify /api/trend filters invalid categories ==========
        log("\n[TEST 20] GET /api/trend?days=30 - Verify byCategory filters invalid categories")
        response = requests.get(f"{BASE_URL}/trend?days=30")
        log(f"Status: {response.status_code}")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert "byCategory" in data, "Response missing 'byCategory'"
        assert isinstance(data["byCategory"], list), "byCategory should be an array"
        
        valid_categories = ['buraco', 'iluminacao', 'lixo', 'vazamento', 'arvore', 'sinalizacao', 'outro']
        for cat_entry in data["byCategory"]:
            assert "category" in cat_entry, "Category entry missing 'category' field"
            assert cat_entry["category"] in valid_categories, f"Invalid category '{cat_entry['category']}' found in byCategory"
        
        log(f"✅ Trend byCategory filters correctly: {len(data['byCategory'])} valid categories")
        
        # ========== TEST 21: Delete User B's account ==========
        log("\n[TEST 21] DELETE /api/users/:id - Delete User B's account")
        response = requests.delete(f"{BASE_URL}/users/{user_b_id}")
        log(f"Status: {response.status_code}")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert "deleted" in data, "Response missing 'deleted' field"
        assert data["deleted"] == True, f"Expected deleted=True, got {data['deleted']}"
        assert "message" in data, "Response missing 'message' field"
        
        log(f"✅ User B deleted: {data['message']}")
        
        # ========== TEST 22: Verify User B cannot be fetched ==========
        log("\n[TEST 22] GET /api/users/:id - Deleted user should return 404")
        response = requests.get(f"{BASE_URL}/users/{user_b_id}")
        log(f"Status: {response.status_code}")
        assert response.status_code == 404, f"Expected 404, got {response.status_code}"
        log(f"✅ Deleted user returns 404")
        
        # ========== TEST 23: Verify User B's comment was removed from A's issue ==========
        log("\n[TEST 23] GET /api/issues/:id - Verify B's comment removed from A's issue")
        response = requests.get(f"{BASE_URL}/issues/{issue_ids[1]}")
        log(f"Status: {response.status_code}")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert "issue" in data, "Response missing 'issue'"
        issue = data["issue"]
        
        # Verify B's comment is removed
        comments = issue.get("comments", [])
        for comment in comments:
            assert comment["userId"] != user_b_id, f"User B's comment should be removed, but found comment from {comment['userId']}"
        
        log(f"✅ User B's comment removed from issue {issue_ids[1]}")
        
        log("\n" + "=" * 80)
        log("ALL PHASE 5 (LGPD + UX) TESTS PASSED ✅")
        log("=" * 80)
        log("\nSUMMARY:")
        log(f"  • Password validation: ✅ (< 6 chars, no letter, no number all rejected)")
        log(f"  • Valid password 'civu2025': ✅ (accepted)")
        log(f"  • Category validation: ✅ (invalid categories rejected)")
        log(f"  • Stats total excludes Cancelado: ✅ (formula verified)")
        log(f"  • Password reset flow: ✅ (6-digit code, one-time use, validation)")
        log(f"  • LGPD export: ✅ (no password field, includes issues and redemptions)")
        log(f"  • LGPD delete: ✅ (user deleted, comments removed)")
        log(f"  • Trend filters invalid categories: ✅")
        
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
    success = test_phase5_complete_flow()
    exit(0 if success else 1)
