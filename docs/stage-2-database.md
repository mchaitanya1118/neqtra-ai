# Neqtra AI — Stage 2 Database Changes

**Migration:** `packages/database/prisma/migrations/20261210181000_stage2_core_sales_platform/migration.sql`

## New Models
- `LeadCustomField`: Workspace-scoped custom CRM field definitions (`key`, `label`, `fieldType`, `options`, `required`).
- `Deal`: Pipeline deal records linked to `Lead`, `Pipeline`, and `PipelineStage` with `valueCents`, `probability`, `expectedCloseDate`, and `lostReason`.
- `ConversationAssignment`: Immutable audit trail of every conversation assignment and transfer (`assignedToId`, `assignedById`, `reason`).
- `ConversationTag` & `ConversationTagLink`: Workspace-scoped conversation tags.
- `InternalNote`: Private team notes attached to conversations and/or leads.
- `ActivityEvent`: Unified chronological activity timeline linked to `Lead`, `Contact`, `Conversation`, and `actor`.
- `TeamInvitation`: Secure SHA-256 hashed invitation tokens with `InvitationStatus` (`PENDING`, `ACCEPTED`, `REVOKED`, `EXPIRED`) and expiration timestamps.

## Updated Models & Enums
- `ConversationStatus`: Added `PENDING`, `WAITING_FOR_CUSTOMER`, `WAITING_FOR_TEAM`, `RESOLVED`.
- `Contact`: Added `location`, `linkedinUrl`, `source`, `tags`, `notes`.
- `PipelineStage`: Added `probability` (0–100%).
- `Lead`: Added `dealValueCents`, `expectedCloseDate`, `lostReason`, `mergedIntoId`.
- `Message`: Added `recipientAddress`, `providerName`, `receivedAt`, `metadata`, and unique constraint `(conversationId, externalMessageId)` for duplicate prevention.
