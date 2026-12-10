# Neqtra AI — Stage 4 Integration Architecture & Hub

## Framework (`packages/integrations`)
- `core/types.ts`: Provider-independent types, OAuth 2.0 PKCE S256 generator, HMAC-SHA256 webhook signer/verifier with 5-minute replay protection, and CRM conflict resolution engine (`NEQTRA_WINS`, `EXTERNAL_WINS`, `LATEST_WINS`, `MANUAL`).
- `core/catalog.ts`: Capability metadata matrix across all 18 providers in 7 categories (`email`, `outreach`, `messaging`, `crm`, `calendar`, `automation`, `webhooks`).
- `providers/gmail.ts`: Google OAuth 2.0 + PKCE, token refresh, Gmail API profile/messages sync, RFC 2822 MIME builder preserving `In-Reply-To` and `References`.
- `providers/outlook.ts`: Microsoft Identity OAuth 2.0 + PKCE, Microsoft Graph `/me`, `/me/messages`, `/me/sendMail`.
- `providers/connectors.ts`: Live HTTP connection testers & helpers for Instantly, Smartlead, Lemlist, WhatsApp Business Cloud API v21.0, Slack, HubSpot, Pipedrive, Cal.com, Calendly, n8n, and compliant LinkedIn Partner adapter.

## Honesty & Security Rules
- No provider is ever marked `CONNECTED` until a real HTTP/OAuth verification check succeeds.
- All credentials, OAuth access/refresh tokens, and webhook signing secrets are encrypted with AES-256-GCM (`ENCRYPTION_KEY`) and never returned in API responses.
