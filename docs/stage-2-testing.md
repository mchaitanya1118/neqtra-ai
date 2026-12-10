# Neqtra AI — Stage 2 Testing Report

**Command:** `NODE_ENV=test npm --workspace=@neqtra/api run test`  
**Database:** Live PostgreSQL 16 (`localhost:5433/neqtra_ai`)  
**Result:** **2 test files passed · 14 / 14 tests passed (0 failures)**

## Stage 1 Regression Suite (`apps/api/src/stage1.test.ts`) — 8/8 Passed
- Live database health check
- AES-256-GCM encryption roundtrip & tamper rejection
- Tenant A registration (org, workspace, 9-stage default pipeline, trial subscription)
- Refresh token rotation & replay rejection
- Tenant B registration
- Strict cross-tenant isolation (`403`)
- RBAC `VIEWER` read-only enforcement (`403` on writes)
- Multi-workspace creation by `ORG_OWNER`

## Stage 2 Core Sales Platform Suite (`apps/api/src/stage2.test.ts`) — 6/6 Passed
1. **Contacts:** CRUD, duplicate email rejection (`409`), CSV import with duplicate skip, CSV export.
2. **Leads CRM:** CRUD, internal notes, duplicate detection, transaction-safe duplicate merge with audit log, comprehensive lead profile with chronological activity timeline, CSV export.
3. **Sales Pipeline:** 9 default stages, transaction-safe lead movement (`POST /pipelines/move-lead`), custom stage creation, weighted expected revenue calculation.
4. **Unified Inbox:** Conversation creation, honest `422 CHANNEL_CONNECTION_REQUIRED` when email provider is disconnected, external message ID deduplication (`409`), outbound delivery once integration is `CONNECTED`, idempotent retry returning existing message, internal notes, and lifecycle status update.
5. **Team Management:** Invite member, accept invitation token, assign conversation to new Sales Rep, RBAC rejection (`403`) when Sales Rep attempts to invite members.
6. **Tenant Isolation & Real-Time SSE:** Tenant B blocked (`404`) from Tenant A's contacts, leads, and conversations; `/api/v1/events/stream` blocks unauthenticated (`401`) and cross-tenant (`403`) subscriptions.

## Build Verification
- `npm --workspace=@neqtra/api run build`: **PASS (0 TypeScript errors)**
- `npm --workspace=@neqtra/web run build`: **PASS (0 TypeScript errors, Vite production bundle built)**
