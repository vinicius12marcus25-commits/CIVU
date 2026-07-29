#!/usr/bin/env python3
"""
CIVU Phase 2 Backend API Test Suite
Tests all Phase 2 endpoints with comprehensive flow
"""
import requests
import json
import time
from datetime import datetime

BASE_URL = "https://civu-urban.preview.emergentagent.com/api"

def log(msg):
    print(f"[{datetime.now().strftime('%H:%M:%S')}] {msg}")

def test_phase2_complete_flow():
    """Test complete Phase 2 flow as specified in review request"""
    
    log("=" * 80)
    log("CIVU PHASE 2 BACKEND API TEST - COMPLETE FLOW")
    log("=" * 80)
    
    # Generate unique emails for this test run
    timestamp = int(time.time())
    email_a = f"userA_{timestamp}@test.com"
    email_b = f"userB_{timestamp}@test.com"
    
    user_a_id = None
    user_b_id = None
    issue_id = None
    
    try:
        # ========== TEST 1: Register User A ==========
        log("\n[TEST 1] POST /api/auth/register - User A")
        response = requests.post(f"{BASE_URL}/auth/register", json={
            "name": "Maria Silva",
            "email": email_a,
            "phone": "11987654321",
            "city": "São Paulo",
            "state": "SP",
            "password": "senha123"
        })
        log(f"Status: {response.status_code}")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert "user" in data, "Response missing 'user' field"
        user_a = data["user"]
        user_a_id = user_a["id"]
        
        # Verify level object is present
        assert "level" in user_a, "User missing 'level' object"
        assert "name" in user_a["level"], "Level missing 'name'"
        assert "tier" in user_a["level"], "Level missing 'tier'"
        assert "color" in user_a["level"], "Level missing 'color'"
        assert user_a["level"]["name"] == "Cidadão Iniciante", f"Expected 'Cidadão Iniciante', got {user_a['level']['name']}"
        assert user_a["points"] == 0, f"Expected 0 points, got {user_a['points']}"
        
        log(f"✅ User A registered: {user_a_id}, level: {user_a['level']['name']}")
        
        # ========== TEST 2: Register User B ==========
        log("\n[TEST 2] POST /api/auth/register - User B")
        response = requests.post(f"{BASE_URL}/auth/register", json={
            "name": "João Santos",
            "email": email_b,
            "phone": "11912345678",
            "city": "São Paulo",
            "state": "SP",
            "password": "senha456"
        })
        log(f"Status: {response.status_code}")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        user_b = data["user"]
        user_b_id = user_b["id"]
        
        assert "level" in user_b, "User B missing 'level' object"
        assert user_b["level"]["name"] == "Cidadão Iniciante", f"Expected 'Cidadão Iniciante', got {user_b['level']['name']}"
        
        log(f"✅ User B registered: {user_b_id}, level: {user_b['level']['name']}")
        
        # ========== TEST 3: Login User A (verify level in login response) ==========
        log("\n[TEST 3] POST /api/auth/login - User A (verify level returned)")
        response = requests.post(f"{BASE_URL}/auth/login", json={
            "email": email_a,
            "password": "senha123"
        })
        log(f"Status: {response.status_code}")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert "user" in data, "Login response missing 'user'"
        assert "level" in data["user"], "Login response missing 'level' object"
        
        log(f"✅ Login returns level object: {data['user']['level']['name']}")
        
        # ========== TEST 4: User A creates issue with photos array ==========
        log("\n[TEST 4] POST /api/issues - User A creates issue with photos array")
        response = requests.post(f"{BASE_URL}/issues", json={
            "userId": user_a_id,
            "userName": "Maria Silva",
            "title": "Buraco grande na Avenida Paulista",
            "description": "Buraco perigoso causando acidentes",
            "category": "Buracos",
            "address": "Av. Paulista, 1000",
            "city": "São Paulo",
            "state": "SP",
            "lat": -23.561684,
            "lng": -46.655981,
            "photos": [
                "data:image/png;base64,photo1",
                "data:image/png;base64,photo2",
                "data:image/png;base64,photo3"
            ]
        })
        log(f"Status: {response.status_code}")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert "issue" in data, "Response missing 'issue'"
        issue = data["issue"]
        issue_id = issue["id"]
        
        # Verify photos array
        assert "photos" in issue, "Issue missing 'photos' array"
        assert isinstance(issue["photos"], list), "photos should be an array"
        assert len(issue["photos"]) == 3, f"Expected 3 photos, got {len(issue['photos'])}"
        
        # Verify other Phase 2 fields
        assert "photosAfter" in issue, "Issue missing 'photosAfter'"
        assert "likedBy" in issue, "Issue missing 'likedBy'"
        assert "comments" in issue, "Issue missing 'comments'"
        assert issue["likes"] == 0, f"Expected 0 likes, got {issue['likes']}"
        assert len(issue["likedBy"]) == 0, f"Expected empty likedBy, got {len(issue['likedBy'])}"
        assert len(issue["comments"]) == 0, f"Expected empty comments, got {len(issue['comments'])}"
        
        log(f"✅ Issue created: {issue_id}, photos: {len(issue['photos'])}")
        
        # ========== TEST 5: User B likes the issue (first time) ==========
        log("\n[TEST 5] POST /api/issues/:id/like - User B likes (toggle on)")
        response = requests.post(f"{BASE_URL}/issues/{issue_id}/like", json={
            "userId": user_b_id
        })
        log(f"Status: {response.status_code}")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert "liked" in data, "Response missing 'liked'"
        assert "likes" in data, "Response missing 'likes'"
        assert data["liked"] == True, f"Expected liked=True, got {data['liked']}"
        assert data["likes"] == 1, f"Expected 1 like, got {data['likes']}"
        
        log(f"✅ User B liked issue: liked={data['liked']}, total likes={data['likes']}")
        
        # ========== TEST 6: User B unlikes the issue (toggle off) ==========
        log("\n[TEST 6] POST /api/issues/:id/like - User B unlikes (toggle off)")
        response = requests.post(f"{BASE_URL}/issues/{issue_id}/like", json={
            "userId": user_b_id
        })
        log(f"Status: {response.status_code}")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert data["liked"] == False, f"Expected liked=False, got {data['liked']}"
        assert data["likes"] == 0, f"Expected 0 likes, got {data['likes']}"
        
        log(f"✅ User B unliked issue: liked={data['liked']}, total likes={data['likes']}")
        
        # ========== TEST 7: User B likes again (toggle on again) ==========
        log("\n[TEST 7] POST /api/issues/:id/like - User B likes again")
        response = requests.post(f"{BASE_URL}/issues/{issue_id}/like", json={
            "userId": user_b_id
        })
        log(f"Status: {response.status_code}")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert data["liked"] == True, f"Expected liked=True, got {data['liked']}"
        assert data["likes"] == 1, f"Expected 1 like, got {data['likes']}"
        
        log(f"✅ Toggle tested successfully: final state liked={data['liked']}, likes={data['likes']}")
        
        # ========== TEST 8: User B comments on the issue ==========
        log("\n[TEST 8] POST /api/issues/:id/comment - User B comments")
        response = requests.post(f"{BASE_URL}/issues/{issue_id}/comment", json={
            "userId": user_b_id,
            "userName": "João Santos",
            "text": "Esse buraco é muito perigoso! Já vi vários acidentes aqui."
        })
        log(f"Status: {response.status_code}")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert "comment" in data, "Response missing 'comment'"
        comment = data["comment"]
        assert "id" in comment, "Comment missing 'id'"
        assert comment["userId"] == user_b_id, f"Comment userId mismatch"
        assert comment["text"] == "Esse buraco é muito perigoso! Já vi vários acidentes aqui.", "Comment text mismatch"
        
        log(f"✅ User B commented: {comment['id']}")
        
        # ========== TEST 9: GET /api/issues/:id - Verify issue details ==========
        log("\n[TEST 9] GET /api/issues/:id - Get single issue detail")
        response = requests.get(f"{BASE_URL}/issues/{issue_id}")
        log(f"Status: {response.status_code}")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert "issue" in data, "Response missing 'issue'"
        issue = data["issue"]
        
        # Verify comments array has 1 comment
        assert len(issue["comments"]) == 1, f"Expected 1 comment, got {len(issue['comments'])}"
        assert issue["comments"][0]["userId"] == user_b_id, "Comment userId mismatch"
        
        # Verify likes
        assert issue["likes"] == 1, f"Expected 1 like, got {issue['likes']}"
        assert user_b_id in issue["likedBy"], "User B should be in likedBy array"
        
        log(f"✅ Issue details correct: {len(issue['comments'])} comments, {issue['likes']} likes")
        
        # ========== TEST 10: GET /api/notifications - User A gets notifications ==========
        log("\n[TEST 10] GET /api/notifications?userId=A - User A checks notifications")
        response = requests.get(f"{BASE_URL}/notifications?userId={user_a_id}")
        log(f"Status: {response.status_code}")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert "notifications" in data, "Response missing 'notifications'"
        notifications = data["notifications"]
        
        # Should have at least 1 notification (B's comment)
        assert len(notifications) > 0, f"Expected notifications, got {len(notifications)}"
        
        # Find comment notification from User B
        comment_notif = None
        for n in notifications:
            if n["type"] == "comment" and "João Santos" in n["text"]:
                comment_notif = n
                break
        
        assert comment_notif is not None, "User A should have notification about User B's comment"
        assert comment_notif["issueId"] == issue_id, "Notification issueId mismatch"
        
        log(f"✅ User A has {len(notifications)} notifications, including B's comment")
        
        # ========== TEST 11: User A resolves the issue ==========
        log("\n[TEST 11] POST /api/issues/:id/resolve - User A resolves issue")
        response = requests.post(f"{BASE_URL}/issues/{issue_id}/resolve", json={
            "photosAfter": [
                "data:image/png;base64,after1",
                "data:image/png;base64,after2"
            ],
            "resolvedBy": "Prefeitura de São Paulo",
            "note": "Buraco foi tapado pela equipe de manutenção"
        })
        log(f"Status: {response.status_code}")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert "issue" in data, "Response missing 'issue'"
        issue = data["issue"]
        
        # Verify resolution fields
        assert issue["status"] == "Resolvido", f"Expected status 'Resolvido', got {issue['status']}"
        assert "photosAfter" in issue, "Issue missing 'photosAfter'"
        assert len(issue["photosAfter"]) == 2, f"Expected 2 photosAfter, got {len(issue['photosAfter'])}"
        assert issue["resolvedBy"] == "Prefeitura de São Paulo", f"resolvedBy mismatch"
        assert issue["resolvedAt"] is not None, "resolvedAt should be set"
        
        # Verify history was updated
        assert len(issue["history"]) >= 2, f"Expected at least 2 history entries, got {len(issue['history'])}"
        last_history = issue["history"][-1]
        assert last_history["status"] == "Resolvido", "Last history entry should be 'Resolvido'"
        
        log(f"✅ Issue resolved: status={issue['status']}, photosAfter={len(issue['photosAfter'])}, resolvedBy={issue['resolvedBy']}")
        
        # ========== TEST 12: Verify User A points (10 create + 25 resolve = 35) ==========
        log("\n[TEST 12] GET /api/users/:id - Verify User A points and achievements")
        response = requests.get(f"{BASE_URL}/users/{user_a_id}")
        log(f"Status: {response.status_code}")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert "user" in data, "Response missing 'user'"
        assert "achievements" in data, "Response missing 'achievements'"
        assert "stats" in data, "Response missing 'stats'"
        
        user_a = data["user"]
        achievements = data["achievements"]
        stats = data["stats"]
        
        # Verify points: 10 (create) + 25 (resolve) = 35
        assert user_a["points"] == 35, f"Expected 35 points for User A, got {user_a['points']}"
        
        # Verify level updated
        assert user_a["level"]["name"] == "Cidadão Iniciante", f"User A should still be 'Cidadão Iniciante' with 35 points"
        
        # Verify achievements: 'first' (1 issue) and 'transform' (1 resolved) should be unlocked
        first_ach = next((a for a in achievements if a["id"] == "first"), None)
        transform_ach = next((a for a in achievements if a["id"] == "transform"), None)
        
        assert first_ach is not None, "Achievement 'first' not found"
        assert first_ach["unlocked"] == True, f"Achievement 'first' should be unlocked, got {first_ach['unlocked']}"
        
        assert transform_ach is not None, "Achievement 'transform' not found"
        assert transform_ach["unlocked"] == True, f"Achievement 'transform' should be unlocked, got {transform_ach['unlocked']}"
        
        # Verify stats
        assert stats["total"] == 1, f"Expected 1 total issue, got {stats['total']}"
        assert stats["resolved"] == 1, f"Expected 1 resolved issue, got {stats['resolved']}"
        assert stats["commentsMade"] == 0, f"Expected 0 comments made by A, got {stats['commentsMade']}"
        
        log(f"✅ User A: points={user_a['points']}, level={user_a['level']['name']}")
        log(f"   Achievements: first={first_ach['unlocked']}, transform={transform_ach['unlocked']}")
        log(f"   Stats: total={stats['total']}, resolved={stats['resolved']}")
        
        # ========== TEST 13: Verify User B points (2 for comment) ==========
        log("\n[TEST 13] GET /api/users/:id - Verify User B points")
        response = requests.get(f"{BASE_URL}/users/{user_b_id}")
        log(f"Status: {response.status_code}")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        user_b = data["user"]
        stats_b = data["stats"]
        
        # Verify points: 2 (comment)
        assert user_b["points"] == 2, f"Expected 2 points for User B, got {user_b['points']}"
        
        # Verify stats
        assert stats_b["total"] == 0, f"Expected 0 total issues for B, got {stats_b['total']}"
        assert stats_b["commentsMade"] == 1, f"Expected 1 comment made by B, got {stats_b['commentsMade']}"
        
        log(f"✅ User B: points={user_b['points']}, commentsMade={stats_b['commentsMade']}")
        
        # ========== TEST 14: PATCH /api/users/:id - Update User A profile ==========
        log("\n[TEST 14] PATCH /api/users/:id - Update User A profile")
        response = requests.patch(f"{BASE_URL}/users/{user_a_id}", json={
            "name": "Maria Silva Santos",
            "phone": "11999999999",
            "city": "São Paulo - Centro"
        })
        log(f"Status: {response.status_code}")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert "user" in data, "Response missing 'user'"
        user_a = data["user"]
        
        assert user_a["name"] == "Maria Silva Santos", f"Name not updated"
        assert user_a["phone"] == "11999999999", f"Phone not updated"
        assert user_a["city"] == "São Paulo - Centro", f"City not updated"
        assert user_a["points"] == 35, f"Points should remain 35, got {user_a['points']}"
        
        log(f"✅ User A profile updated: name={user_a['name']}, phone={user_a['phone']}")
        
        # ========== TEST 15: GET /api/issues?status=Resolvido - Filter by status ==========
        log("\n[TEST 15] GET /api/issues?status=Resolvido - Filter resolved issues")
        response = requests.get(f"{BASE_URL}/issues?status=Resolvido")
        log(f"Status: {response.status_code}")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert "issues" in data, "Response missing 'issues'"
        issues = data["issues"]
        
        # Should include our resolved issue
        found = False
        for iss in issues:
            if iss["id"] == issue_id:
                found = True
                assert iss["status"] == "Resolvido", f"Issue status should be 'Resolvido'"
                break
        
        assert found, f"Resolved issue {issue_id} not found in filtered list"
        
        log(f"✅ Filter by status works: found {len(issues)} resolved issues, including our test issue")
        
        # ========== TEST 16: GET /api/notifications - User A gets resolution notification ==========
        log("\n[TEST 16] GET /api/notifications?userId=A - Verify resolution notification")
        response = requests.get(f"{BASE_URL}/notifications?userId={user_a_id}")
        log(f"Status: {response.status_code}")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        notifications = data["notifications"]
        
        # Should have status change notification for resolution
        status_notif = None
        for n in notifications:
            if n["type"] == "status" and n["status"] == "Resolvido":
                status_notif = n
                break
        
        assert status_notif is not None, "User A should have notification about issue resolution"
        
        log(f"✅ User A has resolution notification in feed")
        
        log("\n" + "=" * 80)
        log("ALL PHASE 2 TESTS PASSED ✅")
        log("=" * 80)
        log("\nSUMMARY:")
        log(f"  • User A: {user_a_id}, points=35, achievements: first + transform unlocked")
        log(f"  • User B: {user_b_id}, points=2, commentsMade=1")
        log(f"  • Issue: {issue_id}, status=Resolvido, 3 photos, 2 photosAfter")
        log(f"  • Likes: toggle tested (on/off/on)")
        log(f"  • Comments: 1 comment from User B")
        log(f"  • Notifications: working for both status changes and comments")
        log(f"  • Profile updates: working correctly")
        log(f"  • Status filter: working correctly")
        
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
    success = test_phase2_complete_flow()
    exit(0 if success else 1)
