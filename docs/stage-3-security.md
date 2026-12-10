# Neqtra AI — Stage 3 AI Security Architecture

- **Credential Encryption:** Organization AI provider keys are encrypted with AES-256-GCM (`ENCRYPTION_KEY`) and masked (`hasApiKey: true`) in all API responses.
- **Prompt Injection Defense:** Customer messages and retrieved RAG knowledge chunks are wrapped in `<untrusted_data>` delimiters. Heuristic injection detection (`PROMPT_INJECTION_ATTEMPT`) forces `requires_human_review = true` and disables autonomous sending.
- **Opt-Out & Complaint Safety:** Unsubscribe intent automatically sets `contact.optedOut = true` and suppresses autonomous replies. Complaints are flagged for mandatory human escalation.
- **Server-Side Tool Authorization:** Every tool call (`POST /api/v1/ai/tools/:id/execute`) independently verifies RBAC (`hasPermission`), `AIExecutionPolicy.allowlistedTools`, and tenant ownership (`organizationId`), logging every execution to `ToolExecution`.
- **Budget Guardrails:** `AIUsageBudget` enforces hard daily/monthly USD caps (`429 AI_DAILY_BUDGET_EXCEEDED` / `AI_MONTHLY_BUDGET_EXCEEDED`) before running inference.
- **Tenant-Isolated RAG:** `KnowledgeDocument` and `KnowledgeChunk` queries always filter by `organizationId` and `workspaceId`.
