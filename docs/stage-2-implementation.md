# Neqtra AI — Stage 2 Implementation Summary (Core Sales Platform)

## Modules Implemented
1. **Unified Inbox (`apps/api/src/modules/inbox`, `apps/web/src/pages/app/InboxPage.tsx`)**
   - 3-panel desktop layout (responsive tablet/mobile stacking) with 8 semantic left-panel views (`All`, `Unread`, `Assigned to Me`, `Unassigned`, `Interested`, `Not Interested`, `Follow-up Required`, `Archived`).
   - Full lifecycle statuses (`OPEN`, `PENDING`, `WAITING_FOR_CUSTOMER`, `WAITING_FOR_TEAM`, `RESOLVED`, `ARCHIVED`).
   - Provider-independent `MessagingProviderAdapter` architecture (`email`, `linkedin`, `whatsapp`, `webhook`) that checks real `Integration` records and returns `422 CHANNEL_CONNECTION_REQUIRED` instead of simulating delivery when disconnected.
   - Internal notes, tags, conversation assignment/transfer history, idempotency keys, external message deduplication, and Stage 3 AI Response Preview placeholder (disabled until Stage 3).
2. **Contact Management (`apps/api/src/modules/contacts`, `apps/web/src/pages/app/ContactsPage.tsx`)**
   - CRUD, duplicate email prevention per workspace, CSV import/export, search, soft delete, and linked lead/conversation counts.
3. **Lead Management CRM (`apps/api/src/modules/leads`, `apps/web/src/pages/app/LeadsPage.tsx`, `LeadDetailsPage.tsx`)**
   - Full lead table, create/edit/archive, search/filter/sort, bulk status/owner updates, CSV import/export, duplicate detection & transaction-safe merge with audit trail, custom fields, internal notes, and comprehensive Lead Profile view.
4. **Sales Pipeline Kanban (`apps/api/src/modules/pipelines`, `apps/web/src/pages/app/PipelinePage.tsx`)**
   - 9 default stages (`New` → `Lost`) with configurable win probabilities, drag-and-drop stage movement (`POST /pipelines/move-lead`), live stage counts, total deal value, expected weighted revenue, and custom pipeline/stage creation.
5. **Team Management (`apps/api/src/modules/team`, `apps/web/src/pages/app/TeamPage.tsx`)**
   - Member directory with live workload counts (assigned leads & open conversations), RBAC role management, member removal protection for last `ORG_OWNER`, and token-hashed invitations (`POST /team/invitations` & `/invitations/accept`).
6. **Unified Activity Timeline & Real-Time SSE (`apps/api/src/lib/activity.ts`, `realtime.ts`, `apps/web/src/hooks/useRealtimeEvents.ts`)**
   - Chronological `ActivityEvent` recording across leads, contacts, and conversations, plus authenticated tenant-scoped Server-Sent Events (`/api/v1/events/stream`) that automatically refresh TanStack Query views.
