import crypto from 'node:crypto';

export type IntegrationCategory =
  | 'email'
  | 'outreach'
  | 'messaging'
  | 'crm'
  | 'calendar'
  | 'automation'
  | 'webhooks';

export type AuthMethod = 'oauth2' | 'api_key' | 'webhook_secret' | 'smtp';

export interface ProviderCapabilityMeta {
  provider: string;
  name: string;
  category: IntegrationCategory;
  description: string;
  authMethod: AuthMethod;
  requiredEnvVars: string[];
  oauthScopes?: string[];
  capabilities: {
    syncMessages?: boolean;
    sendMessages?: boolean;
    webhooks?: boolean;
    crmSync?: boolean;
    calendarBooking?: boolean;
    notifications?: boolean;
  };
  limitations?: string;
  setupInstructions: string;
}

export interface ConnectionTestResult {
  ok: boolean;
  accountEmail?: string;
  accountName?: string;
  externalAccountId?: string;
  latencyMs: number;
  error?: string;
  metadata?: Record<string, unknown>;
}

export interface NormalizedEmailMessage {
  externalMessageId: string;
  externalThreadId: string;
  rfcMessageId?: string;
  fromEmail: string;
  fromName?: string;
  toEmail: string;
  subject: string;
  bodyText: string;
  bodyHtml?: string;
  receivedAt: string;
  labels?: string[];
}

export interface SendEmailInput {
  accessToken: string;
  fromEmail?: string;
  to: string;
  cc?: string[];
  bcc?: string[];
  subject: string;
  bodyText: string;
  bodyHtml?: string;
  threadId?: string;
  inReplyTo?: string;
  references?: string;
}

export interface AvailabilitySlot {
  start: string;
  end: string;
  available: boolean;
}

export interface BookMeetingInput {
  accessToken?: string;
  apiKey?: string;
  calendarId?: string;
  title: string;
  description?: string;
  startIso: string;
  endIso: string;
  timezone: string;
  attendeeEmail: string;
}

/**
 * Generates OAuth 2.0 PKCE code_verifier & S256 code_challenge.
 */
export function generatePkcePair(): { codeVerifier: string; codeChallenge: string } {
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');
  return { codeVerifier, codeChallenge };
}

/**
 * Signs an outgoing webhook payload with HMAC-SHA256 + timestamp for replay protection.
 */
export function signWebhookPayload(
  payloadString: string,
  secret: string,
  timestampSec = Math.floor(Date.now() / 1000)
): { signatureHeader: string; timestamp: string } {
  const signedPayload = `${timestampSec}.${payloadString}`;
  const hmac = crypto.createHmac('sha256', secret).update(signedPayload).digest('hex');
  return {
    timestamp: String(timestampSec),
    signatureHeader: `t=${timestampSec},v1=${hmac}`,
  };
}

/**
 * Verifies an incoming webhook HMAC-SHA256 signature with configurable replay window (default 5 min).
 */
export function verifyWebhookSignature(
  payloadString: string,
  signatureHeader: string,
  secret: string,
  toleranceSeconds = 300
): { valid: boolean; reason?: string } {
  const parts = Object.fromEntries(
    signatureHeader.split(',').map((kv) => {
      const [k, v] = kv.trim().split('=');
      return [k, v];
    })
  );
  const ts = Number(parts.t);
  const sig = parts.v1;
  if (!Number.isFinite(ts) || !sig) {
    return { valid: false, reason: 'Malformed signature header' };
  }
  const nowSec = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSec - ts) > toleranceSeconds) {
    return { valid: false, reason: 'Webhook timestamp outside replay protection window' };
  }
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${ts}.${payloadString}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'hex');
  const actualBuf = Buffer.from(sig, 'hex');
  if (expectedBuf.length !== actualBuf.length) {
    return { valid: false, reason: 'Signature length mismatch' };
  }
  const ok = crypto.timingSafeEqual(expectedBuf, actualBuf);
  return ok ? { valid: true } : { valid: false, reason: 'Invalid HMAC signature' };
}

/**
 * Resolves CRM bidirectional sync conflicts cleanly without silent overwrites.
 */
export function resolveCrmConflict<T extends Record<string, unknown>>(input: {
  policy: 'NEQTRA_WINS' | 'EXTERNAL_WINS' | 'LATEST_WINS' | 'MANUAL';
  internalRecord: T;
  externalRecord: T;
  internalUpdatedAt: Date;
  externalUpdatedAt: Date;
}): { winner: 'internal' | 'external' | 'manual'; resolved?: T } {
  if (input.policy === 'NEQTRA_WINS') {
    return { winner: 'internal', resolved: input.internalRecord };
  }
  if (input.policy === 'EXTERNAL_WINS') {
    return { winner: 'external', resolved: input.externalRecord };
  }
  if (input.policy === 'LATEST_WINS') {
    return input.internalUpdatedAt >= input.externalUpdatedAt
      ? { winner: 'internal', resolved: input.internalRecord }
      : { winner: 'external', resolved: input.externalRecord };
  }
  return { winner: 'manual' };
}
