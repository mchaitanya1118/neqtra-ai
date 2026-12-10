# Neqtra AI — Stage 5 Implementation Plan

1. **Schema & Migration (`20261211005000_stage5_automation_engine`):** Add `WorkflowVersion`, `WorkflowConnection`, `WorkflowNodeExecution`, `WorkflowSchedule`, `WorkflowApproval`, `WorkflowSequence`, `WorkflowSequenceStep`, `WorkflowEnrollment`, and extend `Workflow` & `WorkflowExecution`.
2. **Backend Execution Engine (`apps/api/src/modules/workflows/`):**
   - Backend-only condition evaluator (18 operators, nested AND/OR, branching).
   - 15 cloneable workflow templates with integration/permission metadata.
   - Asynchronous, checkpointed DAG executor with idempotency, Stage 3 AI node integration, persistent Delay/Wait schedules, Approval pause/resume, opt-out suppression, secret redaction, and retry/cancel.
   - Multi-step Automated Sales Sequences with opt-out enforcement.
3. **Frontend Visual Builder & Automation Hub (`apps/web/src/pages/app/AutomationPage.tsx`, `NotificationsPage.tsx`):**
   - Dashboard metrics from real DB records, 15-template library, interactive visual node canvas + right-hand node configuration inspector, Sales Sequences builder, Execution Timeline viewer, and Workflow Approvals.
4. **Verification:** Automated PostgreSQL integration tests covering DAG execution, branching, AI nodes, approval pause/resume, delay schedules, sequence opt-out enforcement, versioning immutability, secret redaction, and tenant isolation.
