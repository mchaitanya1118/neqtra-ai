# Neqtra AI — Database Design & ER Diagram

> **Engine:** PostgreSQL 16 + `pgvector` | **ORM:** Prisma | **Primary Keys:** UUID

```mermaid
erDiagram
    User ||--o{ OrganizationMember : "belongs to"
    User ||--o{ RefreshToken : "has"
    Organization ||--o{ OrganizationMember : "has"
    Organization ||--o{ Workspace : "owns"
    Organization ||--o| Subscription : "subscribes"
    Organization ||--o{ Invoice : "billed"
    Organization ||--o{ UsageRecord : "tracks"
    Plan ||--o{ Subscription : "defines"
    Workspace ||--o{ AIAgent : "contains"
    Workspace ||--o{ Integration : "connects"
    Workspace ||--o{ Contact : "stores"
    Workspace ||--o{ Lead : "manages"
    Workspace ||--o{ Pipeline : "defines"
    Workspace ||--o{ Conversation : "hosts"
    Workspace ||--o{ Workflow : "automates"
    Workspace ||--o{ Meeting : "schedules"
    Workspace ||--o{ KnowledgeDocument : "stores"
    AIAgent ||--o| AgentConfiguration : "configured by"
    AIAgent ||--o{ AgentExecution : "runs"
    Pipeline ||--o{ PipelineStage : "has"
    Contact ||--o{ Lead : "associated with"
    Contact ||--o{ Conversation : "participates in"
    Conversation ||--o{ Message : "contains"
    Conversation ||--o{ ApprovalRequest : "queues"
    Message ||--o| MessageClassification : "classified by"
```

All schema updates use Prisma migrations (`packages/database/prisma/migrations`). See `packages/database/prisma/schema.prisma` for the complete 40+ model schema.
