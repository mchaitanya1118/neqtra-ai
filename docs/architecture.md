# Neqtra AI — System Architecture

> **Brand:** Neqtra AI  
> **Tagline:** "Your AI Sales Team. Always On."  
> **Architecture Pattern:** Modular Monolith (scalable to independent services)

## 1. Architectural Overview

```mermaid
flowchart TB
    subgraph Clients["Client Layer"]
        WEB["Web App (React + Vite + TS)\napp.ai.neqtra.com & ai.neqtra.com"]
        WEBHOOKS["External Webhooks\n(Gmail, Outlook, Stripe, Razorpay, Calendly, n8n)"]
    end

    subgraph Edge["Edge & Proxy Layer"]
        PROXY["Nginx / Traefik Reverse Proxy\n(HTTPS / Auto-SSL via Coolify)"]
    end

    subgraph Application["Application Layer (Modular Monolith)"]
        API["Core API Server (Node.js + TS + Express)\napi.ai.neqtra.com/api/v1"]
        SSE["Real-Time Event Stream (SSE)"]
        AI["AI Intelligence Engine (apps/ai-engine)"]
        WORKER["Background Worker (BullMQ)"]
    end

    subgraph Data["Data & Storage Layer"]
        PG[("PostgreSQL 16 + pgvector\n(Prisma ORM, Tenant-Isolated)")]
        REDIS[("Redis 7\n(Queues, Rate Limits, Pub/Sub)")]
        S3[("S3-Compatible Object Storage")]
    end

    WEB --> PROXY
    WEBHOOKS --> PROXY
    PROXY --> API
    PROXY --> SSE
    API --> PG
    API --> REDIS
    API --> S3
    API --> AI
    WORKER --> PG
    WORKER --> REDIS
    WORKER --> AI
```

## 2. Multi-Tenancy & RBAC
- Every tenant-owned record carries `organizationId` (and `workspaceId` where workspace-scoped).
- Authenticated requests resolve membership via `OrganizationMember` and enforce permissions across 6 roles: `PLATFORM_SUPER_ADMIN`, `ORG_OWNER`, `AGENCY_ADMIN`, `SALES_MANAGER`, `SALES_REP`, and `VIEWER`.
- Cross-tenant access is blocked at middleware and query layers and verified by automated isolation tests.
