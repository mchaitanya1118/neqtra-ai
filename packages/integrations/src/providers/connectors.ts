import type { ConnectionTestResult } from '../core/types.js';

/**
 * Real HTTP connection testers for API-key and OAuth connectors.
 * NEVER fabricates a successful connection without a live 2xx HTTP response.
 */
export async function testExternalConnector(input: {
  provider: string;
  credentials: Record<string, string>;
}): Promise<ConnectionTestResult> {
  const start = Date.now();
  const { provider, credentials } = input;

  try {
    switch (provider.toUpperCase()) {
      case 'INSTANTLY': {
        if (!credentials.apiKey) return { ok: false, latencyMs: 0, error: 'Missing Instantly API key' };
        const res = await fetch('https://api.instantly.ai/api/v2/campaigns?limit=1', {
          headers: { Authorization: `Bearer ${credentials.apiKey}` },
          signal: AbortSignal.timeout(10_000),
        });
        return res.ok
          ? { ok: true, latencyMs: Date.now() - start, accountName: 'Instantly Workspace' }
          : { ok: false, latencyMs: Date.now() - start, error: `Instantly HTTP ${res.status}` };
      }

      case 'SMARTLEAD': {
        if (!credentials.apiKey) return { ok: false, latencyMs: 0, error: 'Missing Smartlead API key' };
        const res = await fetch(
          `https://server.smartlead.ai/api/v1/campaigns?api_key=${encodeURIComponent(credentials.apiKey)}`,
          { signal: AbortSignal.timeout(10_000) }
        );
        return res.ok
          ? { ok: true, latencyMs: Date.now() - start, accountName: 'Smartlead Account' }
          : { ok: false, latencyMs: Date.now() - start, error: `Smartlead HTTP ${res.status}` };
      }

      case 'LEMLIST': {
        if (!credentials.apiKey) return { ok: false, latencyMs: 0, error: 'Missing Lemlist API key' };
        const basic = Buffer.from(`:${credentials.apiKey}`).toString('base64');
        const res = await fetch('https://api.lemlist.com/api/team', {
          headers: { Authorization: `Basic ${basic}` },
          signal: AbortSignal.timeout(10_000),
        });
        return res.ok
          ? { ok: true, latencyMs: Date.now() - start, accountName: 'Lemlist Team' }
          : { ok: false, latencyMs: Date.now() - start, error: `Lemlist HTTP ${res.status}` };
      }

      case 'WHATSAPP_BUSINESS': {
        if (!credentials.accessToken || !credentials.phoneNumberId) {
          return { ok: false, latencyMs: 0, error: 'Missing WhatsApp accessToken or phoneNumberId' };
        }
        const res = await fetch(
          `https://graph.facebook.com/v21.0/${encodeURIComponent(credentials.phoneNumberId)}`,
          {
            headers: { Authorization: `Bearer ${credentials.accessToken}` },
            signal: AbortSignal.timeout(10_000),
          }
        );
        return res.ok
          ? { ok: true, latencyMs: Date.now() - start, externalAccountId: credentials.phoneNumberId }
          : { ok: false, latencyMs: Date.now() - start, error: `Meta Cloud API HTTP ${res.status}` };
      }

      case 'SLACK': {
        if (!credentials.botToken) return { ok: false, latencyMs: 0, error: 'Missing Slack botToken' };
        const res = await fetch('https://slack.com/api/auth.test', {
          method: 'POST',
          headers: { Authorization: `Bearer ${credentials.botToken}` },
          signal: AbortSignal.timeout(10_000),
        });
        const data = (await res.json()) as { ok?: boolean; team?: string; error?: string };
        return data.ok
          ? { ok: true, latencyMs: Date.now() - start, accountName: data.team }
          : { ok: false, latencyMs: Date.now() - start, error: data.error ?? 'Slack auth.test failed' };
      }

      case 'HUBSPOT': {
        if (!credentials.apiKey) return { ok: false, latencyMs: 0, error: 'Missing HubSpot Private App token' };
        const res = await fetch('https://api.hubapi.com/crm/v3/objects/contacts?limit=1', {
          headers: { Authorization: `Bearer ${credentials.apiKey}` },
          signal: AbortSignal.timeout(10_000),
        });
        return res.ok
          ? { ok: true, latencyMs: Date.now() - start, accountName: 'HubSpot Portal' }
          : { ok: false, latencyMs: Date.now() - start, error: `HubSpot HTTP ${res.status}` };
      }

      case 'PIPEDRIVE': {
        if (!credentials.apiKey) return { ok: false, latencyMs: 0, error: 'Missing Pipedrive API token' };
        const res = await fetch(
          `https://api.pipedrive.com/v1/users/me?api_token=${encodeURIComponent(credentials.apiKey)}`,
          { signal: AbortSignal.timeout(10_000) }
        );
        return res.ok
          ? { ok: true, latencyMs: Date.now() - start, accountName: 'Pipedrive Account' }
          : { ok: false, latencyMs: Date.now() - start, error: `Pipedrive HTTP ${res.status}` };
      }

      case 'CAL_COM': {
        if (!credentials.apiKey) return { ok: false, latencyMs: 0, error: 'Missing Cal.com API key' };
        const res = await fetch(
          `https://api.cal.com/v1/me?apiKey=${encodeURIComponent(credentials.apiKey)}`,
          { signal: AbortSignal.timeout(10_000) }
        );
        return res.ok
          ? { ok: true, latencyMs: Date.now() - start, accountName: 'Cal.com Account' }
          : { ok: false, latencyMs: Date.now() - start, error: `Cal.com HTTP ${res.status}` };
      }

      case 'CALENDLY': {
        if (!credentials.apiKey) return { ok: false, latencyMs: 0, error: 'Missing Calendly token' };
        const res = await fetch('https://api.calendly.com/users/me', {
          headers: { Authorization: `Bearer ${credentials.apiKey}` },
          signal: AbortSignal.timeout(10_000),
        });
        return res.ok
          ? { ok: true, latencyMs: Date.now() - start, accountName: 'Calendly User' }
          : { ok: false, latencyMs: Date.now() - start, error: `Calendly HTTP ${res.status}` };
      }

      case 'N8N': {
        if (!credentials.baseUrl || !credentials.apiKey) {
          return { ok: false, latencyMs: 0, error: 'Missing n8n baseUrl or apiKey' };
        }
        const base = credentials.baseUrl.replace(/\/$/, '');
        const res = await fetch(`${base}/api/v1/workflows?limit=1`, {
          headers: { 'X-N8N-API-KEY': credentials.apiKey },
          signal: AbortSignal.timeout(10_000),
        });
        return res.ok
          ? { ok: true, latencyMs: Date.now() - start, accountName: base }
          : { ok: false, latencyMs: Date.now() - start, error: `n8n HTTP ${res.status}` };
      }

      case 'LINKEDIN_PARTNER': {
        return {
          ok: false,
          latencyMs: Date.now() - start,
          error:
            'LinkedIn direct messaging requires official LinkedIn Partner Program OAuth credentials. Unauthorized scraping or session cookies are blocked by policy.',
        };
      }

      default:
        return {
          ok: false,
          latencyMs: Date.now() - start,
          error: `Provider ${provider} requires OAuth credentials or custom configuration before testing.`,
        };
    }
  } catch (err) {
    return {
      ok: false,
      latencyMs: Date.now() - start,
      error: err instanceof Error ? err.message : 'Connection test failed',
    };
  }
}

export async function postSlackNotification(input: {
  botToken: string;
  channel: string;
  text: string;
}): Promise<{ ok: boolean; error?: string }> {
  const res = await fetch('https://slack.com/api/chat.postMessage', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${input.botToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ channel: input.channel, text: input.text }),
    signal: AbortSignal.timeout(10_000),
  });
  const data = (await res.json()) as { ok?: boolean; error?: string };
  return { ok: Boolean(data.ok), error: data.error };
}
