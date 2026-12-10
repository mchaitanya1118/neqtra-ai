# Neqtra AI — Stage 5 Missing Dependencies & Mitigations

1. **Local Redis / BullMQ Broker:** Redis is not currently running on the local macOS workstation.
   - **Mitigation:** Implemented a persistent PostgreSQL-backed asynchronous execution & schedule runner (`WorkflowExecution`, `WorkflowNodeExecution`, `WorkflowSchedule`) that executes outside HTTP request handlers (`setImmediate` + persistent schedule checkpoints) and maps 1:1 to BullMQ workers when `REDIS_URL` is enabled in Docker/Coolify (Stage 7).
2. **Live External Email / n8n Credentials:** No external SMTP/OAuth/n8n secrets are configured in `.env`.
   - **Mitigation:** Communication and n8n workflow nodes check real `Integration.status === 'CONNECTED'` before external dispatch, returning transparent status rather than simulating delivery.
