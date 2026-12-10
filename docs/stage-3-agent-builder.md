# Neqtra AI — Stage 3 Agent Builder & Playground

## Built-in Agent Templates
1. AI Sales Reply Agent (`SALES_REPLY`)
2. AI Lead Qualification Agent (`LEAD_QUALIFICATION`)
3. AI Follow-up Agent (`FOLLOW_UP`)
4. AI Meeting Booking Agent (`MEETING_BOOKING`)
5. AI Customer Support Agent (`CUSTOMER_SUPPORT`)
6. AI Email Classification Agent (`EMAIL_CLASSIFICATION`)
7. AI Lead Research Agent (`LEAD_RESEARCH`)

## Lifecycle & Versioning
- **Lifecycle:** `DRAFT → TESTING → ACTIVE → PAUSED → ARCHIVED`.
- **Test-Before-Activate Gate:** `POST /api/v1/ai/agents/:id/activate` enforces `AGENT_TEST_REQUIRED` (`400`) until the agent has been tested in the isolated Playground (`POST /api/v1/ai/agents/:id/test`).
- **Versioning:** Every creation and configuration update snapshots an immutable `AgentVersion` record.
- **Playground Isolation:** Playground sessions write exclusively to `AgentTestSession` and `AgentTestMessage` — never sending real customer messages or booking real meetings.
