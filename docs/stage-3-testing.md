# Neqtra AI — Stage 3 Testing Report

**Command:** `NODE_ENV=test npm --workspace=@neqtra/api run test`  
**Result:** **3 test files passed · 20 / 20 tests passed (0 failures)** against live PostgreSQL 16.

## Stage 3 Test Coverage (`apps/api/src/stage3.test.ts`) — 6/6 Suites Passed
1. **Provider Config & Security:** Encrypted API key storage, secret never leaked in API JSON, live connection test.
2. **RAG Knowledge Base & Isolation:** Document ingestion, chunking, semantic retrieval, and cross-tenant isolation verified (Tenant B receives 0 chunks from Tenant A).
3. **Agent Lifecycle & Versioning:** `v1 → v2` snapshot, activation blocked (`400 AGENT_TEST_REQUIRED`) prior to Playground test, Playground classification + lead score + RAG citations, activation unlocked after test.
4. **Prompt Injection & Safety:** Prompt injection flagged (`PROMPT_INJECTION_ATTEMPT`), `safeToAutoSend = false`, human review forced.
5. **Reply Generation, Approvals & Tool Auth:** `APPROVAL_REQUIRED` queues `ApprovalRequest`, edit-and-approve creates `EDITED_AND_APPROVED` + `ApprovalDecision`, allowlisted tool executes with audit log, non-allowlisted tool blocked (`403`), cross-tenant tool access blocked (`404`).
6. **Usage, Cost & Budget Throttling:** Token & estimated cost aggregation verified, hard daily budget limit returns `429 AI_DAILY_BUDGET_EXCEEDED`.

## Regression Suites
- `stage1.test.ts`: **8 / 8 passed**
- `stage2.test.ts`: **6 / 6 passed**
