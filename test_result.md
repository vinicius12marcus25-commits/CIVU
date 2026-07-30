#====================================================================================================
# START - Testing Protocol - DO NOT EDIT OR REMOVE THIS SECTION
#====================================================================================================

# THIS SECTION CONTAINS CRITICAL TESTING INSTRUCTIONS FOR BOTH AGENTS
# BOTH MAIN_AGENT AND TESTING_AGENT MUST PRESERVE THIS ENTIRE BLOCK

# Communication Protocol:
# If the `testing_agent` is available, main agent should delegate all testing tasks to it.
#
# You have access to a file called `test_result.md`. This file contains the complete testing state
# and history, and is the primary means of communication between main and the testing agent.
#
# Main and testing agents must follow this exact format to maintain testing data. 
# The testing data must be entered in yaml format Below is the data structure:
# 
## user_problem_statement: {problem_statement}
## backend:
##   - task: "Task name"
##     implemented: true
##     working: true  # or false or "NA"
##     file: "file_path.py"
##     stuck_count: 0
##     priority: "high"  # or "medium" or "low"
##     needs_retesting: false
##     status_history:
##         -working: true  # or false or "NA"
##         -agent: "main"  # or "testing" or "user"
##         -comment: "Detailed comment about status"
##
## frontend:
##   - task: "Task name"
##     implemented: true
##     working: true  # or false or "NA"
##     file: "file_path.js"
##     stuck_count: 0
##     priority: "high"  # or "medium" or "low"
##     needs_retesting: false
##     status_history:
##         -working: true  # or false or "NA"
##         -agent: "main"  # or "testing" or "user"
##         -comment: "Detailed comment about status"
##
## metadata:
##   created_by: "main_agent"
##   version: "1.0"
##   test_sequence: 0
##   run_ui: false
##
## test_plan:
##   current_focus:
##     - "Task name 1"
##     - "Task name 2"
##   stuck_tasks:
##     - "Task name with persistent issues"
##   test_all: false
##   test_priority: "high_first"  # or "sequential" or "stuck_first"
##
## agent_communication:
##     -agent: "main"  # or "testing" or "user"
##     -message: "Communication message between agents"

# Protocol Guidelines for Main agent
#
# 1. Update Test Result File Before Testing:
#    - Main agent must always update the `test_result.md` file before calling the testing agent
#    - Add implementation details to the status_history
#    - Set `needs_retesting` to true for tasks that need testing
#    - Update the `test_plan` section to guide testing priorities
#    - Add a message to `agent_communication` explaining what you've done
#
# 2. Incorporate User Feedback:
#    - When a user provides feedback that something is or isn't working, add this information to the relevant task's status_history
#    - Update the working status based on user feedback
#    - If a user reports an issue with a task that was marked as working, increment the stuck_count
#    - Whenever user reports issue in the app, if we have testing agent and task_result.md file so find the appropriate task for that and append in status_history of that task to contain the user concern and problem as well 
#
# 3. Track Stuck Tasks:
#    - Monitor which tasks have high stuck_count values or where you are fixing same issue again and again, analyze that when you read task_result.md
#    - For persistent issues, use websearch tool to find solutions
#    - Pay special attention to tasks in the stuck_tasks list
#    - When you fix an issue with a stuck task, don't reset the stuck_count until the testing agent confirms it's working
#
# 4. Provide Context to Testing Agent:
#    - When calling the testing agent, provide clear instructions about:
#      - Which tasks need testing (reference the test_plan)
#      - Any authentication details or configuration needed
#      - Specific test scenarios to focus on
#      - Any known issues or edge cases to verify
#
# 5. Call the testing agent with specific instructions referring to test_result.md
#
# IMPORTANT: Main agent must ALWAYS update test_result.md BEFORE calling the testing agent, as it relies on this file to understand what to test next.

#====================================================================================================
# END - Testing Protocol - DO NOT EDIT OR REMOVE THIS SECTION
#====================================================================================================



#====================================================================================================
# Testing Data - Main Agent and testing sub agent both should log testing data below this section
#====================================================================================================

user_problem_statement: |
  Build CIVU - a collaborative platform for citizens to register, track and share urban issues
  (potholes, lighting, garbage, leaks, fallen trees, signaling, etc). Phase 1 MVP focuses on:
  simple auth, new-issue creation with photo + map location, my-issues list with status,
  and community feed with interactive Leaflet map.

backend:
  - task: "Auth register + login (MongoDB)"
    implemented: true
    working: true
    file: "/app/app/api/[[...path]]/route.js"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: "POST /api/auth/register creates user in Mongo with UUID. POST /api/auth/login validates email+password (plaintext for MVP)."
      - working: true
        agent: "testing"
        comment: "✅ All auth endpoints working correctly. POST /api/auth/register creates users with UUID and points=0, returns 409 for duplicate emails. POST /api/auth/login validates credentials correctly (200 for valid, 401 for invalid). Password not exposed in responses."
  - task: "Issues CRUD (create, list, mine, status update)"
    implemented: true
    working: true
    file: "/app/app/api/[[...path]]/route.js"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: "POST /api/issues, GET /api/issues (with filters), GET /api/issues/mine?userId, PATCH /api/issues/:id/status. Includes history log and +10 points on create."
      - working: true
        agent: "testing"
        comment: "✅ All issue endpoints working perfectly. POST /api/issues creates issues with UUID, status='Em análise', history array, and increments user points by +10. GET /api/issues returns all issues with filters (category, city, q) working correctly. GET /api/issues/mine?userId returns only user's issues. PATCH /api/issues/:id/status updates status, appends history entry, returns 400 for invalid status values."
  - task: "Stats endpoint"
    implemented: true
    working: true
    file: "/app/app/api/[[...path]]/route.js"
    stuck_count: 0
    priority: "medium"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: "GET /api/stats?userId returns totals per status + mine subtotals"
      - working: true
        agent: "testing"
        comment: "✅ Stats endpoint working correctly. GET /api/stats returns global stats (total, resolved, inProgress, analysis). With userId parameter, also returns user-specific stats (mine.total, mine.resolved). All counts accurate."

  - task: "Auth endpoints return user with level object (Phase 2)"
    implemented: true
    working: true
    file: "/app/app/api/[[...path]]/route.js"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: true
        agent: "testing"
        comment: "✅ POST /api/auth/register and POST /api/auth/login both return user object with level {name, tier, color} based on points. Tested with 0 points returning 'Cidadão Iniciante' level. Level calculation working correctly."

  - task: "GET /api/users/:id endpoint (Phase 2)"
    implemented: true
    working: true
    file: "/app/app/api/[[...path]]/route.js"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: true
        agent: "testing"
        comment: "✅ GET /api/users/:id returns complete user profile with level object, 7 achievements array (first, active, activist, transform, chat, popular, hero) with unlocked status, and stats object (total, resolved, commentsMade, likesReceived). Verified achievements 'first' and 'transform' unlock correctly after creating and resolving 1 issue."

  - task: "PATCH /api/users/:id endpoint (Phase 2)"
    implemented: true
    working: true
    file: "/app/app/api/[[...path]]/route.js"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: true
        agent: "testing"
        comment: "✅ PATCH /api/users/:id updates user fields (name, phone, city, state, password). Only provided fields are updated. Returns updated user with level object. Points remain unchanged after profile update. Tested updating name, phone, and city successfully."

  - task: "POST /api/issues with photos array (Phase 2)"
    implemented: true
    working: true
    file: "/app/app/api/[[...path]]/route.js"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: true
        agent: "testing"
        comment: "✅ POST /api/issues now accepts 'photos' array (up to 5 items) in addition to legacy 'photo' field. Returns issue with photos array, photosAfter array (empty initially), likedBy array, comments array, likes count. Tested with 3 photos successfully. Backward compatible with single photo field."

  - task: "POST /api/issues/:id/like endpoint (Phase 2)"
    implemented: true
    working: true
    file: "/app/app/api/[[...path]]/route.js"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: true
        agent: "testing"
        comment: "✅ POST /api/issues/:id/like with body {userId} toggles like status. Returns {liked: bool, likes: number}. Tested toggle twice: first like (liked=true, likes=1), unlike (liked=false, likes=0), like again (liked=true, likes=1). Toggle logic working perfectly."

  - task: "POST /api/issues/:id/comment endpoint (Phase 2)"
    implemented: true
    working: true
    file: "/app/app/api/[[...path]]/route.js"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: true
        agent: "testing"
        comment: "✅ POST /api/issues/:id/comment with body {userId, userName, text} appends comment to issue. Returns comment object with id, userId, userName, text, at timestamp. User receives +2 points for commenting. Verified points increment from 0 to 2 after one comment."

  - task: "POST /api/issues/:id/resolve endpoint (Phase 2)"
    implemented: true
    working: true
    file: "/app/app/api/[[...path]]/route.js"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: true
        agent: "testing"
        comment: "✅ POST /api/issues/:id/resolve with body {photosAfter (array), resolvedBy (string), note} sets status='Resolvido', populates photosAfter array (up to 5), sets resolvedBy and resolvedAt timestamp, appends history entry. Original reporter receives +25 points. Verified User A points: 10 (create) + 25 (resolve) = 35 total."

  - task: "GET /api/issues/:id endpoint (Phase 2)"
    implemented: true
    working: true
    file: "/app/app/api/[[...path]]/route.js"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: true
        agent: "testing"
        comment: "✅ GET /api/issues/:id returns single issue detail with all fields including photos array, photosAfter, likedBy array, comments array, likes count, history. Verified issue details after like and comment operations show correct data."

  - task: "GET /api/notifications endpoint (Phase 2)"
    implemented: true
    working: true
    file: "/app/app/api/[[...path]]/route.js"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: true
        agent: "testing"
        comment: "✅ GET /api/notifications?userId=... returns array of notifications derived from: 1) status changes in history (excluding initial 'Em análise'), 2) comments from OTHER users on my issues. Notifications sorted by date desc. Verified User A receives notification for User B's comment and for issue resolution status change."

  - task: "GET /api/issues?status filter (Phase 2)"
    implemented: true
    working: true
    file: "/app/app/api/[[...path]]/route.js"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: true
        agent: "testing"
        comment: "✅ GET /api/issues?status=Resolvido filter works correctly. Returns only issues with matching status. Verified resolved issue appears in filtered results with status='Resolvido'."

  - task: "DELETE /api/issues/:id?userId=USER_ID endpoint (Phase 4)"
    implemented: true
    working: true
    file: "/app/app/api/[[...path]]/route.js"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: true
        agent: "testing"
        comment: "✅ DELETE /api/issues/:id?userId=USER_ID works correctly with permission checks. Owner can delete their own issue (200 {deleted: true}). Non-owner regular user gets 403 'Sem permissão'. Gov user (role='gov') can delete ANY issue (200). Missing userId query param returns 400 'userId obrigatório'. After delete, GET /api/issues correctly excludes deleted issues."

  - task: "PATCH /api/users/:id with role and orgName fields (Phase 4)"
    implemented: true
    working: true
    file: "/app/app/api/[[...path]]/route.js"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: true
        agent: "testing"
        comment: "✅ PATCH /api/users/:id now accepts 'role' and 'orgName' fields. Tested with body {role: 'gov', orgName: 'Prefeitura Teste'} returns 200 with updated user. GET /api/users/:id correctly returns role='gov' and orgName='Prefeitura Teste' after update."

  - task: "GET /api/notifications with read field and unread count (Phase 4)"
    implemented: true
    working: true
    file: "/app/app/api/[[...path]]/route.js"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: true
        agent: "testing"
        comment: "✅ GET /api/notifications?userId=... now returns {notifications, unread} structure. Each notification has 'read: boolean' field. 'unread' is the count of unread notifications. Newly-generated notifications are read=false initially. Tested with 2 notifications, both initially unread."

  - task: "POST /api/notifications/mark-read endpoint (Phase 4)"
    implemented: true
    working: true
    file: "/app/app/api/[[...path]]/route.js"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: true
        agent: "testing"
        comment: "✅ POST /api/notifications/mark-read with body {userId, ids: [id1, id2]} works correctly. After calling, specified notifications have read=true. Unread count decreases accordingly. Tested marking 1 notification as read, unread count decreased from 2 to 1."

  - task: "GET /api/trend?days=30 endpoint (Phase 4)"
    implemented: true
    working: true
    file: "/app/app/api/[[...path]]/route.js"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: true
        agent: "testing"
        comment: "✅ GET /api/trend?days=30 returns correct structure: 'series' array with 30 items, each having {date: 'YYYY-MM-DD', criadas: number, resolvidas: number}. 'byCategory' array with {category: string, count: number}. Verified creating issues bumps 'criadas' for today (tested with 4 criadas). Verified resolving issues bumps 'resolvidas' for today (tested with 2 resolvidas)."

  - task: "Master email restriction for 'gov' role and points system changes"
    implemented: true
    working: true
    file: "/app/app/api/[[...path]]/route.js"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: true
        agent: "testing"
        comment: "✅ Master email restriction working correctly. Only vinicius12marcus25@gmail.com and annaalycefranco@gmail.com can become 'gov' role. Non-master emails get 403 'Sem permissão para ativar Modo Órgão nesta conta' when trying to PATCH role='gov'. Both master emails verified: isMaster=true in auth responses, can successfully PATCH role='gov' with orgName. Points system changes verified: POST /api/issues no longer awards +10 points (user stays at 0 points after creating issue), POST /api/issues/:id/resolve still awards +25 points to the original reporter. All 10 test cases passed."

  - task: "POST /api/auth/reset-password endpoint (Bug-fix)"
    implemented: true
    working: true
    file: "/app/app/api/[[...path]]/route.js"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: true
        agent: "testing"
        comment: "✅ Password reset endpoint working correctly. POST /api/auth/reset-password with body {email, newPassword} successfully updates password. Returns 200 with {success: true, message}. Returns 404 'E-mail não encontrado' for non-existent email. Returns 400 'Senha deve ter pelo menos 4 caracteres' for passwords < 4 chars. After reset, old password fails with 401, new password works with 200. All 6 sub-tests passed."

  - task: "POST /api/auth/check-email endpoint (Bug-fix)"
    implemented: true
    working: true
    file: "/app/app/api/[[...path]]/route.js"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: true
        agent: "testing"
        comment: "✅ Email existence check endpoint working correctly. POST /api/auth/check-email with body {email} returns {exists: true} for registered emails and {exists: false} for non-existent emails. Both test cases passed."

  - task: "Updated login error messages (Bug-fix)"
    implemented: true
    working: true
    file: "/app/app/api/[[...path]]/route.js"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: true
        agent: "testing"
        comment: "✅ Login error messages updated correctly. POST /api/auth/login returns 404 with message 'E-mail não cadastrado. Faça o cadastro primeiro.' for non-registered emails. Returns 401 with message 'Senha incorreta. Use \"Esqueceu a senha?\" para redefinir.' for wrong passwords. Both error messages contain expected Portuguese text. All tests passed."

  - task: "Removed points on comment (Bug-fix)"
    implemented: true
    working: true
    file: "/app/app/api/[[...path]]/route.js"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: true
        agent: "testing"
        comment: "✅ Points on comment correctly removed. POST /api/issues/:id/comment no longer awards +2 points to commenter. Tested with User B commenting on User A's issue - User B's points remained at 0 before and after commenting. Points system change verified successfully."

  - task: "Email normalization on register and login (Bug-fix)"
    implemented: true
    working: true
    file: "/app/app/api/[[...path]]/route.js"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: true
        agent: "testing"
        comment: "✅ Email normalization working correctly. Emails are normalized using .toLowerCase().trim() on both register and login. Tested registering with '  TESTMIX-{ts}@Example.COM  ' (spaces + uppercase) and successfully logging in with 'testmix-{ts}@example.com' (lowercase, no spaces). Email stored in database is correctly normalized. Both tests passed."

  - task: "Master email protection verification (Bug-fix)"
    implemented: true
    working: true
    file: "/app/app/api/[[...path]]/route.js"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: true
        agent: "testing"
        comment: "✅ Master email protection still active and working correctly. Master email vinicius12marcus25@gmail.com has isMaster=true, can successfully PATCH role='gov' with orgName='Prefeitura Teste' (returns 200). Non-master random email has isMaster=false, attempting PATCH role='gov' returns 403 'Sem permissão para ativar Modo Órgão nesta conta'. Both test cases passed."


frontend:
  - task: "Auth screen + Dashboard + New Issue + My Issues + Feed with map"
    implemented: true
    working: "NA"
    file: "/app/app/page.js"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: "Full UI implemented. Leaflet map (OpenStreetMap) via dynamic import. Awaiting user decision to run frontend testing."

metadata:
  created_by: "main_agent"
  version: "4.0"
  test_sequence: 5
  run_ui: false

test_plan:
  current_focus:
    - "Bug-fix testing complete - all 6 features verified"
  stuck_tasks: []
  test_all: false
  test_priority: "high_first"

agent_communication:
  - agent: "main"
    message: "Phase 1 MVP complete. Please test all backend endpoints under /api. Use unique emails per test run. Photos come as base64 data URLs but for test purposes null is fine."
  - agent: "main"
    message: |
      Bug fix batch. Please test these specific changes:
      1) NEW: POST /api/auth/reset-password body {email, newPassword} - should update the password for that email. If email doesn't exist -> 404. If newPassword < 4 chars -> 400. After success -> user should be able to login with new password.
      2) NEW: POST /api/auth/check-email body {email} -> returns {exists: bool}
      3) UPDATED: POST /api/auth/login now returns better errors: 404 "E-mail não cadastrado" when email not found; 401 "Senha incorreta" when password wrong.
      4) UPDATED: POST /api/issues/:id/comment NO LONGER awards +2 points. Create a comment and verify commenter's points did NOT increase.
      5) VERIFY: emails are normalized (lowercase + trim) on register and login. Test registering "  User@Example.com  " and then logging in with "user@example.com".
      6) VERIFY existing master-email protection still works: only vinicius12marcus25@gmail.com and annaalycefranco@gmail.com can PATCH role='gov'.
      Report any failures.
  - agent: "testing"
    message: "✅ BACKEND TESTING COMPLETE - ALL TESTS PASSED (9/9 test suites). Comprehensive testing performed on all endpoints: Health check, Auth (register with duplicate check, login with valid/invalid credentials), Issues CRUD (create with points increment, list with filters, mine, status updates with history), and Stats (global and user-specific). All endpoints returning correct status codes, data structures, and business logic working as expected. Backend is production-ready."
  - agent: "testing"
    message: "✅ PHASE 2 BACKEND TESTING COMPLETE - ALL 16 TESTS PASSED. Comprehensive flow testing performed: Auth endpoints now return level object based on points. New endpoints tested: GET /api/users/:id (returns user with level, 7 achievements, stats), PATCH /api/users/:id (profile updates), POST /api/issues with photos array (up to 5), POST /api/issues/:id/like (toggle tested), POST /api/issues/:id/comment (+2 points), POST /api/issues/:id/resolve (+25 points to reporter, photosAfter array), GET /api/issues/:id (single issue detail), GET /api/notifications (status changes + comments from others), GET /api/issues?status=Resolvido (filter working). Points system verified: User A got 35 points (10 create + 25 resolve), User B got 2 points (comment). Achievements system verified: 'first' and 'transform' unlocked correctly. All Phase 2 features working perfectly."
  - agent: "testing"
    message: "✅ PHASE 4 BACKEND TESTING COMPLETE - ALL 18 TESTS PASSED. Comprehensive testing of NEW/UPDATED endpoints: 1) DELETE /api/issues/:id?userId=USER_ID - Owner can delete (200), non-owner denied (403 'Sem permissão'), gov user can delete any issue (200), missing userId returns 400. Deleted issues correctly excluded from GET /api/issues. 2) PATCH /api/users/:id - Now accepts 'role' and 'orgName' fields, verified with role='gov' and orgName='Prefeitura Teste'. 3) GET /api/notifications?userId=... - Returns {notifications, unread} structure, each notification has 'read: boolean' field, newly-generated notifications are read=false initially. 4) POST /api/notifications/mark-read - Marks specific notifications as read, unread count decreases correctly (tested 2→1). 5) GET /api/trend?days=30 - Returns 'series' array (30 items with date, criadas, resolvidas) and 'byCategory' array. Verified creating issues bumps criadas (4 tested), resolving issues bumps resolvidas (2 tested). Complete test flow executed: User A (regular) and User B (gov) created, A created 2 issues, trend verified, A deleted 1 issue, B (gov) deleted A's other issue, notifications tested with read/unread functionality. All Phase 4 features working perfectly."
  - agent: "testing"
    message: "✅ MASTER EMAIL RESTRICTION TESTING COMPLETE - ALL 10 TESTS PASSED. Verified master email restriction for 'gov' role: 1) Non-master emails (random-test@example.com) have isMaster=false in auth responses, attempting PATCH /api/users/:id with role='gov' returns 403 'Sem permissão para ativar Modo Órgão nesta conta', role remains undefined/not 'gov' after failed PATCH. 2) Master email vinicius12marcus25@gmail.com has isMaster=true, can successfully PATCH role='gov' with orgName='Prefeitura Teste', GET /api/users/:id confirms role='gov', isMaster=true, orgName set correctly. 3) Master email annaalycefranco@gmail.com also has isMaster=true and can become 'gov'. 4) Points system changes verified: POST /api/issues no longer awards +10 points (user stays at 0 points after creating issue), POST /api/issues/:id/resolve still awards +25 points to the original reporter (verified 0→25 points). All master email restriction and points system requirements working correctly."
  - agent: "testing"
    message: |
      ✅ BUG-FIX TESTING COMPLETE - ALL 6 TEST CASES PASSED (100% success rate)
      
      Comprehensive testing of all requested bug fixes at https://civu-urban.preview.emergentagent.com/api:
      
      1. ✅ POST /api/auth/reset-password - Password reset flow (6/6 sub-tests passed)
         - User registration and password reset successful
         - Old password correctly rejected with 401 "Senha incorreta..."
         - New password login successful with 200
         - Non-existent email returns 404 "E-mail não encontrado"
         - Short password (<4 chars) returns 400 with validation message
      
      2. ✅ POST /api/auth/check-email - Email existence check (2/2 tests passed)
         - Existing email returns {exists: true}
         - Non-existent email returns {exists: false}
      
      3. ✅ Updated login error messages (2/2 tests passed)
         - Non-registered email returns 404 "E-mail não cadastrado. Faça o cadastro primeiro."
         - Wrong password returns 401 "Senha incorreta. Use 'Esqueceu a senha?' para redefinir."
      
      4. ✅ Removed points on comment (6/6 tests passed)
         - User A and B registered successfully
         - User A created issue
         - User B's points before comment: 0
         - User B posted comment successfully
         - User B's points after comment: 0 (NO +2 points awarded - bug fix verified)
      
      5. ✅ Email normalization (2/2 tests passed)
         - Registered with "  TESTMIX-{ts}@Example.COM  " (spaces + uppercase)
         - Stored as "testmix-{ts}@example.com" (normalized)
         - Login with normalized email successful
      
      6. ✅ Master email protection (2/2 tests passed)
         - Master email vinicius12marcus25@gmail.com can PATCH role='gov' (200)
         - Non-master email CANNOT PATCH role='gov' (403 "Sem permissão para ativar Modo Órgão nesta conta")
      
      All bug fixes implemented correctly and working as expected. No failures detected.
