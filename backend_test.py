#!/usr/bin/env python3
"""
CIVU Backend API Test Suite
Tests all endpoints for the CIVU urban issues platform
"""

import requests
import json
import sys
from datetime import datetime

# Base URL for the API
BASE_URL = "https://civu-urban.preview.emergentagent.com/api"

# Test data storage
test_data = {
    "users": [],
    "issues": []
}

def print_test(name, passed, details=""):
    """Print test result"""
    status = "✅ PASS" if passed else "❌ FAIL"
    print(f"{status}: {name}")
    if details:
        print(f"   Details: {details}")
    if not passed:
        print()

def test_health():
    """Test 1: Health check endpoint"""
    print("\n=== Test 1: Health Check ===")
    try:
        response = requests.get(f"{BASE_URL}/health", timeout=10)
        data = response.json()
        
        passed = (
            response.status_code == 200 and
            data.get("ok") == True and
            data.get("service") == "CIVU API"
        )
        
        print_test(
            "GET /api/health",
            passed,
            f"Status: {response.status_code}, Response: {data}"
        )
        return passed
    except Exception as e:
        print_test("GET /api/health", False, f"Exception: {str(e)}")
        return False

def test_register_users():
    """Test 2: User registration"""
    print("\n=== Test 2: User Registration ===")
    
    # Generate unique emails using timestamp
    timestamp = datetime.now().strftime("%Y%m%d%H%M%S%f")
    
    users_to_create = [
        {
            "name": "Maria Silva",
            "email": f"maria.silva.{timestamp}@example.com",
            "phone": "11987654321",
            "city": "São Paulo",
            "state": "SP",
            "password": "senha123"
        },
        {
            "name": "João Santos",
            "email": f"joao.santos.{timestamp}@example.com",
            "phone": "21987654321",
            "city": "Rio de Janeiro",
            "state": "RJ",
            "password": "senha456"
        }
    ]
    
    all_passed = True
    
    for user_data in users_to_create:
        try:
            response = requests.post(
                f"{BASE_URL}/auth/register",
                json=user_data,
                timeout=10
            )
            data = response.json()
            
            if response.status_code == 200:
                user = data.get("user", {})
                passed = (
                    "id" in user and
                    user.get("email") == user_data["email"].lower() and
                    user.get("name") == user_data["name"] and
                    user.get("points") == 0 and
                    "password" not in user
                )
                
                if passed:
                    # Store user data for later tests
                    test_data["users"].append({
                        "id": user["id"],
                        "email": user_data["email"],
                        "password": user_data["password"],
                        "name": user["name"]
                    })
                
                print_test(
                    f"POST /api/auth/register - {user_data['name']}",
                    passed,
                    f"User ID: {user.get('id')}, Points: {user.get('points')}"
                )
                all_passed = all_passed and passed
            else:
                print_test(
                    f"POST /api/auth/register - {user_data['name']}",
                    False,
                    f"Status: {response.status_code}, Response: {data}"
                )
                all_passed = False
                
        except Exception as e:
            print_test(
                f"POST /api/auth/register - {user_data['name']}",
                False,
                f"Exception: {str(e)}"
            )
            all_passed = False
    
    # Test duplicate email (409)
    if test_data["users"]:
        try:
            duplicate_data = users_to_create[0].copy()
            response = requests.post(
                f"{BASE_URL}/auth/register",
                json=duplicate_data,
                timeout=10
            )
            
            passed = response.status_code == 409
            print_test(
                "POST /api/auth/register - Duplicate email check",
                passed,
                f"Expected 409, Got: {response.status_code}"
            )
            all_passed = all_passed and passed
            
        except Exception as e:
            print_test(
                "POST /api/auth/register - Duplicate email check",
                False,
                f"Exception: {str(e)}"
            )
            all_passed = False
    
    return all_passed

def test_login():
    """Test 3: User login"""
    print("\n=== Test 3: User Login ===")
    
    if not test_data["users"]:
        print_test("Login tests", False, "No users available for testing")
        return False
    
    all_passed = True
    user = test_data["users"][0]
    
    # Test valid login
    try:
        response = requests.post(
            f"{BASE_URL}/auth/login",
            json={"email": user["email"], "password": user["password"]},
            timeout=10
        )
        data = response.json()
        
        if response.status_code == 200:
            returned_user = data.get("user", {})
            passed = (
                returned_user.get("id") == user["id"] and
                returned_user.get("email") == user["email"].lower() and
                "password" not in returned_user
            )
            print_test(
                "POST /api/auth/login - Valid credentials",
                passed,
                f"User ID: {returned_user.get('id')}"
            )
            all_passed = all_passed and passed
        else:
            print_test(
                "POST /api/auth/login - Valid credentials",
                False,
                f"Status: {response.status_code}, Response: {data}"
            )
            all_passed = False
            
    except Exception as e:
        print_test(
            "POST /api/auth/login - Valid credentials",
            False,
            f"Exception: {str(e)}"
        )
        all_passed = False
    
    # Test invalid login (401)
    try:
        response = requests.post(
            f"{BASE_URL}/auth/login",
            json={"email": user["email"], "password": "wrongpassword"},
            timeout=10
        )
        
        passed = response.status_code == 401
        print_test(
            "POST /api/auth/login - Invalid credentials",
            passed,
            f"Expected 401, Got: {response.status_code}"
        )
        all_passed = all_passed and passed
        
    except Exception as e:
        print_test(
            "POST /api/auth/login - Invalid credentials",
            False,
            f"Exception: {str(e)}"
        )
        all_passed = False
    
    return all_passed

def test_create_issues():
    """Test 4: Create issues"""
    print("\n=== Test 4: Create Issues ===")
    
    if not test_data["users"]:
        print_test("Create issues", False, "No users available for testing")
        return False
    
    issues_to_create = [
        {
            "userId": test_data["users"][0]["id"],
            "userName": test_data["users"][0]["name"],
            "title": "Buraco grande na Avenida Paulista",
            "category": "buraco",
            "description": "Buraco profundo causando acidentes",
            "address": "Av. Paulista, 1000",
            "city": "São Paulo",
            "state": "SP",
            "lat": -23.561684,
            "lng": -46.655981,
            "photo": None
        },
        {
            "userId": test_data["users"][0]["id"],
            "userName": test_data["users"][0]["name"],
            "title": "Iluminação pública queimada",
            "category": "iluminacao",
            "description": "Poste sem luz há 2 semanas",
            "address": "Rua Augusta, 500",
            "city": "São Paulo",
            "state": "SP",
            "lat": -23.556858,
            "lng": -46.662742,
            "photo": None
        },
        {
            "userId": test_data["users"][1]["id"],
            "userName": test_data["users"][1]["name"],
            "title": "Lixo acumulado na calçada",
            "category": "lixo",
            "description": "Lixo não coletado há dias",
            "address": "Av. Atlântica, 2000",
            "city": "Rio de Janeiro",
            "state": "RJ",
            "lat": -22.971177,
            "lng": -43.182543,
            "photo": None
        },
        {
            "userId": test_data["users"][1]["id"],
            "userName": test_data["users"][1]["name"],
            "title": "Vazamento de água na rua",
            "category": "vazamento",
            "description": "Vazamento grande desperdiçando água",
            "address": "Rua das Laranjeiras, 100",
            "city": "Rio de Janeiro",
            "state": "RJ",
            "lat": -22.933889,
            "lng": -43.181389,
            "photo": None
        }
    ]
    
    all_passed = True
    
    for issue_data in issues_to_create:
        try:
            response = requests.post(
                f"{BASE_URL}/issues",
                json=issue_data,
                timeout=10
            )
            data = response.json()
            
            if response.status_code == 200:
                issue = data.get("issue", {})
                passed = (
                    "id" in issue and
                    issue.get("status") == "Em análise" and
                    issue.get("userId") == issue_data["userId"] and
                    len(issue.get("history", [])) == 1 and
                    issue["history"][0]["status"] == "Em análise"
                )
                
                if passed:
                    test_data["issues"].append(issue)
                
                print_test(
                    f"POST /api/issues - {issue_data['title'][:40]}",
                    passed,
                    f"Issue ID: {issue.get('id')}, Status: {issue.get('status')}"
                )
                all_passed = all_passed and passed
            else:
                print_test(
                    f"POST /api/issues - {issue_data['title'][:40]}",
                    False,
                    f"Status: {response.status_code}, Response: {data}"
                )
                all_passed = False
                
        except Exception as e:
            print_test(
                f"POST /api/issues - {issue_data['title'][:40]}",
                False,
                f"Exception: {str(e)}"
            )
            all_passed = False
    
    # Test missing required fields (400)
    try:
        response = requests.post(
            f"{BASE_URL}/issues",
            json={"title": "Test", "category": "buraco"},  # Missing userId, lat, lng
            timeout=10
        )
        
        passed = response.status_code == 400
        print_test(
            "POST /api/issues - Missing required fields",
            passed,
            f"Expected 400, Got: {response.status_code}"
        )
        all_passed = all_passed and passed
        
    except Exception as e:
        print_test(
            "POST /api/issues - Missing required fields",
            False,
            f"Exception: {str(e)}"
        )
        all_passed = False
    
    return all_passed

def test_points_increment():
    """Test 5: Verify points increment after issue creation"""
    print("\n=== Test 5: Points Increment Verification ===")
    
    if not test_data["users"]:
        print_test("Points increment", False, "No users available for testing")
        return False
    
    user = test_data["users"][0]
    
    try:
        # Login to get current points
        response = requests.post(
            f"{BASE_URL}/auth/login",
            json={"email": user["email"], "password": user["password"]},
            timeout=10
        )
        data = response.json()
        
        if response.status_code == 200:
            current_points = data.get("user", {}).get("points", 0)
            # User created 2 issues, should have 20 points
            expected_points = 20
            passed = current_points == expected_points
            
            print_test(
                "Points increment after issue creation",
                passed,
                f"Expected: {expected_points}, Got: {current_points}"
            )
            return passed
        else:
            print_test(
                "Points increment after issue creation",
                False,
                f"Failed to login: {response.status_code}"
            )
            return False
            
    except Exception as e:
        print_test(
            "Points increment after issue creation",
            False,
            f"Exception: {str(e)}"
        )
        return False

def test_list_issues():
    """Test 6: List issues with filters"""
    print("\n=== Test 6: List Issues ===")
    
    all_passed = True
    
    # Test 6a: Get all issues
    try:
        response = requests.get(f"{BASE_URL}/issues", timeout=10)
        data = response.json()
        
        if response.status_code == 200:
            issues = data.get("issues", [])
            passed = len(issues) >= len(test_data["issues"])
            print_test(
                "GET /api/issues - All issues",
                passed,
                f"Found {len(issues)} issues"
            )
            all_passed = all_passed and passed
        else:
            print_test(
                "GET /api/issues - All issues",
                False,
                f"Status: {response.status_code}"
            )
            all_passed = False
            
    except Exception as e:
        print_test(
            "GET /api/issues - All issues",
            False,
            f"Exception: {str(e)}"
        )
        all_passed = False
    
    # Test 6b: Filter by category
    try:
        response = requests.get(f"{BASE_URL}/issues?category=buraco", timeout=10)
        data = response.json()
        
        if response.status_code == 200:
            issues = data.get("issues", [])
            passed = all(issue.get("category") == "buraco" for issue in issues)
            print_test(
                "GET /api/issues?category=buraco",
                passed,
                f"Found {len(issues)} issues with category 'buraco'"
            )
            all_passed = all_passed and passed
        else:
            print_test(
                "GET /api/issues?category=buraco",
                False,
                f"Status: {response.status_code}"
            )
            all_passed = False
            
    except Exception as e:
        print_test(
            "GET /api/issues?category=buraco",
            False,
            f"Exception: {str(e)}"
        )
        all_passed = False
    
    # Test 6c: Filter by city
    try:
        response = requests.get(f"{BASE_URL}/issues?city=São Paulo", timeout=10)
        data = response.json()
        
        if response.status_code == 200:
            issues = data.get("issues", [])
            passed = all("são paulo" in issue.get("city", "").lower() for issue in issues)
            print_test(
                "GET /api/issues?city=São Paulo",
                passed,
                f"Found {len(issues)} issues in São Paulo"
            )
            all_passed = all_passed and passed
        else:
            print_test(
                "GET /api/issues?city=São Paulo",
                False,
                f"Status: {response.status_code}"
            )
            all_passed = False
            
    except Exception as e:
        print_test(
            "GET /api/issues?city=São Paulo",
            False,
            f"Exception: {str(e)}"
        )
        all_passed = False
    
    # Test 6d: Search by query
    try:
        response = requests.get(f"{BASE_URL}/issues?q=buraco", timeout=10)
        data = response.json()
        
        if response.status_code == 200:
            issues = data.get("issues", [])
            passed = len(issues) > 0
            print_test(
                "GET /api/issues?q=buraco",
                passed,
                f"Found {len(issues)} issues matching 'buraco'"
            )
            all_passed = all_passed and passed
        else:
            print_test(
                "GET /api/issues?q=buraco",
                False,
                f"Status: {response.status_code}"
            )
            all_passed = False
            
    except Exception as e:
        print_test(
            "GET /api/issues?q=buraco",
            False,
            f"Exception: {str(e)}"
        )
        all_passed = False
    
    return all_passed

def test_my_issues():
    """Test 7: Get user's issues"""
    print("\n=== Test 7: My Issues ===")
    
    if not test_data["users"]:
        print_test("My issues", False, "No users available for testing")
        return False
    
    user = test_data["users"][0]
    
    try:
        response = requests.get(
            f"{BASE_URL}/issues/mine?userId={user['id']}",
            timeout=10
        )
        data = response.json()
        
        if response.status_code == 200:
            issues = data.get("issues", [])
            passed = (
                len(issues) == 2 and  # User 0 created 2 issues
                all(issue.get("userId") == user["id"] for issue in issues)
            )
            print_test(
                f"GET /api/issues/mine?userId={user['id']}",
                passed,
                f"Found {len(issues)} issues for user"
            )
            return passed
        else:
            print_test(
                f"GET /api/issues/mine?userId={user['id']}",
                False,
                f"Status: {response.status_code}"
            )
            return False
            
    except Exception as e:
        print_test(
            f"GET /api/issues/mine?userId={user['id']}",
            False,
            f"Exception: {str(e)}"
        )
        return False

def test_update_status():
    """Test 8: Update issue status"""
    print("\n=== Test 8: Update Issue Status ===")
    
    if not test_data["issues"]:
        print_test("Update status", False, "No issues available for testing")
        return False
    
    all_passed = True
    issue = test_data["issues"][0]
    
    # Test valid status update
    try:
        response = requests.patch(
            f"{BASE_URL}/issues/{issue['id']}/status",
            json={"status": "Em andamento", "note": "Equipe enviada ao local"},
            timeout=10
        )
        data = response.json()
        
        if response.status_code == 200:
            updated_issue = data.get("issue", {})
            passed = (
                updated_issue.get("status") == "Em andamento" and
                len(updated_issue.get("history", [])) == 2 and
                updated_issue["history"][-1]["status"] == "Em andamento"
            )
            print_test(
                f"PATCH /api/issues/{issue['id']}/status - Valid transition",
                passed,
                f"Status: {updated_issue.get('status')}, History entries: {len(updated_issue.get('history', []))}"
            )
            all_passed = all_passed and passed
        else:
            print_test(
                f"PATCH /api/issues/{issue['id']}/status - Valid transition",
                False,
                f"Status: {response.status_code}, Response: {data}"
            )
            all_passed = False
            
    except Exception as e:
        print_test(
            f"PATCH /api/issues/{issue['id']}/status - Valid transition",
            False,
            f"Exception: {str(e)}"
        )
        all_passed = False
    
    # Test another valid status update
    try:
        response = requests.patch(
            f"{BASE_URL}/issues/{issue['id']}/status",
            json={"status": "Resolvido", "note": "Problema corrigido"},
            timeout=10
        )
        data = response.json()
        
        if response.status_code == 200:
            updated_issue = data.get("issue", {})
            passed = (
                updated_issue.get("status") == "Resolvido" and
                len(updated_issue.get("history", [])) == 3
            )
            print_test(
                f"PATCH /api/issues/{issue['id']}/status - Resolved",
                passed,
                f"Status: {updated_issue.get('status')}"
            )
            all_passed = all_passed and passed
        else:
            print_test(
                f"PATCH /api/issues/{issue['id']}/status - Resolved",
                False,
                f"Status: {response.status_code}"
            )
            all_passed = False
            
    except Exception as e:
        print_test(
            f"PATCH /api/issues/{issue['id']}/status - Resolved",
            False,
            f"Exception: {str(e)}"
        )
        all_passed = False
    
    # Test invalid status value (400)
    try:
        response = requests.patch(
            f"{BASE_URL}/issues/{issue['id']}/status",
            json={"status": "InvalidStatus", "note": "Test"},
            timeout=10
        )
        
        passed = response.status_code == 400
        print_test(
            f"PATCH /api/issues/{issue['id']}/status - Invalid status",
            passed,
            f"Expected 400, Got: {response.status_code}"
        )
        all_passed = all_passed and passed
        
    except Exception as e:
        print_test(
            f"PATCH /api/issues/{issue['id']}/status - Invalid status",
            False,
            f"Exception: {str(e)}"
        )
        all_passed = False
    
    return all_passed

def test_stats():
    """Test 9: Get statistics"""
    print("\n=== Test 9: Statistics ===")
    
    all_passed = True
    
    # Test global stats
    try:
        response = requests.get(f"{BASE_URL}/stats", timeout=10)
        data = response.json()
        
        if response.status_code == 200:
            passed = (
                "total" in data and
                "resolved" in data and
                "inProgress" in data and
                "analysis" in data and
                data["total"] >= 4  # We created 4 issues
            )
            print_test(
                "GET /api/stats - Global stats",
                passed,
                f"Total: {data.get('total')}, Resolved: {data.get('resolved')}, In Progress: {data.get('inProgress')}, Analysis: {data.get('analysis')}"
            )
            all_passed = all_passed and passed
        else:
            print_test(
                "GET /api/stats - Global stats",
                False,
                f"Status: {response.status_code}"
            )
            all_passed = False
            
    except Exception as e:
        print_test(
            "GET /api/stats - Global stats",
            False,
            f"Exception: {str(e)}"
        )
        all_passed = False
    
    # Test user-specific stats
    if test_data["users"]:
        user = test_data["users"][0]
        try:
            response = requests.get(
                f"{BASE_URL}/stats?userId={user['id']}",
                timeout=10
            )
            data = response.json()
            
            if response.status_code == 200:
                mine = data.get("mine", {})
                passed = (
                    mine is not None and
                    "total" in mine and
                    "resolved" in mine and
                    mine["total"] == 2  # User 0 created 2 issues
                )
                print_test(
                    f"GET /api/stats?userId={user['id']} - User stats",
                    passed,
                    f"User's total: {mine.get('total')}, User's resolved: {mine.get('resolved')}"
                )
                all_passed = all_passed and passed
            else:
                print_test(
                    f"GET /api/stats?userId={user['id']} - User stats",
                    False,
                    f"Status: {response.status_code}"
                )
                all_passed = False
                
        except Exception as e:
            print_test(
                f"GET /api/stats?userId={user['id']} - User stats",
                False,
                f"Exception: {str(e)}"
            )
            all_passed = False
    
    return all_passed

def main():
    """Run all tests"""
    print("=" * 70)
    print("CIVU Backend API Test Suite")
    print("=" * 70)
    print(f"Base URL: {BASE_URL}")
    print(f"Started at: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    print("=" * 70)
    
    results = {}
    
    # Run all tests in sequence
    results["Health Check"] = test_health()
    results["User Registration"] = test_register_users()
    results["User Login"] = test_login()
    results["Create Issues"] = test_create_issues()
    results["Points Increment"] = test_points_increment()
    results["List Issues"] = test_list_issues()
    results["My Issues"] = test_my_issues()
    results["Update Status"] = test_update_status()
    results["Statistics"] = test_stats()
    
    # Print summary
    print("\n" + "=" * 70)
    print("TEST SUMMARY")
    print("=" * 70)
    
    passed_count = sum(1 for v in results.values() if v)
    total_count = len(results)
    
    for test_name, passed in results.items():
        status = "✅ PASSED" if passed else "❌ FAILED"
        print(f"{status}: {test_name}")
    
    print("=" * 70)
    print(f"Total: {passed_count}/{total_count} test suites passed")
    print(f"Completed at: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    print("=" * 70)
    
    # Exit with appropriate code
    sys.exit(0 if passed_count == total_count else 1)

if __name__ == "__main__":
    main()
