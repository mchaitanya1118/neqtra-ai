# Neqtra AI — Stage 5 Current State Audit

- **Frontend:** React 18 + TypeScript + Vite 6 + Tailwind CSS 3 + React Router 7 + TanStack Query 5 + Zustand 5 + Recharts.
- **Backend:** Node.js 22 + TypeScript + Express 4 + Zod + Pino + Swagger/OpenAPI.
- **Database:** PostgreSQL 16 + Prisma ORM 6 with 4 applied migrations (Stages 1–4). Existing `Workflow`, `WorkflowNode`, `WorkflowExecution`, `FollowUp`, and `Notification` models are present and will be extended compatibly.
- **Stage 1–4 Verified Baseline:** 26/26 automated PostgreSQL integration tests passing across Auth/RBAC/Tenancy, Inbox/CRM/Pipeline/Team/SSE, AI Engine/Agents/RAG/Approvals/Tools, and Integrations/OAuth/Webhooks/Meetings.
- **Reused Modules:** Stage 3 `getAIEngine()` / `resolveProviderRuntimeConfig()` / `enforceAIUsageBudget()`, Stage 2 `recordActivityEvent()` / `realtimeBus`, Stage 4 `signWebhookPayload()` / `getChannelAdapter()`.
