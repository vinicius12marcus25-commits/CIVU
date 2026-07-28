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
  version: "1.0"
  test_sequence: 1
  run_ui: false

test_plan:
  current_focus:
    - "Auth register + login (MongoDB)"
    - "Issues CRUD (create, list, mine, status update)"
    - "Stats endpoint"
  stuck_tasks: []
  test_all: false
  test_priority: "high_first"

agent_communication:
  - agent: "main"
    message: "Phase 1 MVP complete. Please test all backend endpoints under /api. Use unique emails per test run. Photos come as base64 data URLs but for test purposes null is fine."
  - agent: "testing"
    message: "✅ BACKEND TESTING COMPLETE - ALL TESTS PASSED (9/9 test suites). Comprehensive testing performed on all endpoints: Health check, Auth (register with duplicate check, login with valid/invalid credentials), Issues CRUD (create with points increment, list with filters, mine, status updates with history), and Stats (global and user-specific). All endpoints returning correct status codes, data structures, and business logic working as expected. Backend is production-ready."
