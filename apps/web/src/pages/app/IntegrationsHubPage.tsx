import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Plug,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Trash2,
  Webhook,
  Copy,
  Check,
  ExternalLink,
} from 'lucide-react';
import { api, ApiClientError } from '../../lib/api';
import { useAuthStore } from '../../store/auth';
import { useToastStore } from '../../store/toast';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge, Card, Skeleton } from '../../components/ui/Primitives';

interface CatalogItem {
  provider: string;
  name: string;
  category: string;
  description: string;
  authMethod: string;
  requiredEnvVars: string[];
  limitations?: string;
  setupInstructions: string;
}

interface IntegrationItem {
  id: string;
  provider: string;
  displayName: string;
  status: string;
  lastTestedAt: string | null;
  lastSyncedAt: string | null;
  lastError: string | null;
  accounts: Array<{ accountEmail: string | null; accountName: string | null }>;
}

interface WebhookEndpointDTO {
  id: string;
  url: string;
  description: string | null;
  subscribedEvents: string[];
  isEnabled: boolean;
  deliveries: Array<{ id: string; eventType: string; statusCode: number | null; success: boolean; createdAt: string }>;
}

const CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'email', label: 'Email' },
  { id: 'outreach', label: 'Sales Outreach' },
  { id: 'messaging', label: 'Messaging' },
  { id: 'crm', label: 'CRM' },
  { id: 'calendar', label: 'Calendar' },
  { id: 'automation', label: 'Automation' },
  { id: 'webhooks', label: 'Webhooks' },
];

export function IntegrationsHubPage() {
  const queryClient = useQueryClient();
  const { activeOrgId, activeWorkspaceId } = useAuthStore();
  const pushToast = useToastStore((s) => s.push);

  const [category, setCategory] = useState('all');
  const [configTarget, setConfigTarget] = useState<CatalogItem | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [extraUrl, setExtraUrl] = useState('');

  // Webhook form
  const [whUrl, setWhUrl] = useState('');
  const [whDesc, setWhDesc] = useState('');
  const [createdSecret, setCreatedSecret] = useState<string | null>(null);
  const [copiedSecret, setCopiedSecret] = useState(false);

  const catalogQuery = useQuery({
    queryKey: ['integration-catalog'],
    queryFn: () => api.get<CatalogItem[]>('/integrations/catalog'),
    enabled: Boolean(activeOrgId),
  });

  const installedQuery = useQuery({
    queryKey: ['integrations', activeOrgId, activeWorkspaceId],
    queryFn: () => api.get<IntegrationItem[]>('/integrations'),
    enabled: Boolean(activeOrgId),
  });

  const webhooksQuery = useQuery({
    queryKey: ['webhooks', activeOrgId, activeWorkspaceId],
    queryFn: () => api.get<WebhookEndpointDTO[]>('/webhooks'),
    enabled: category === 'webhooks' && Boolean(activeOrgId),
  });

  const connectOAuthMutation = useMutation({
    mutationFn: (provider: string) =>
      api.post<{ mode: string; authorizationUrl?: string }>(`/integrations/${provider}/connect`, {}),
    onSuccess: (res) => {
      if (res.authorizationUrl) {
        window.open(res.authorizationUrl, '_blank', 'noopener,noreferrer');
        pushToast({ title: 'OAuth authorization opened in new tab', variant: 'success' });
      }
    },
    onError: (err) => {
      pushToast({
        title: 'OAuth configuration required',
        description: err instanceof ApiClientError ? err.message : 'Unable to start OAuth flow',
        variant: 'warning',
      });
    },
  });

  const saveCredsMutation = useMutation({
    mutationFn: () =>
      api.post(`/integrations/${configTarget!.provider}/connect`, {
        displayName: displayName || configTarget!.name,
        credentials: {
          apiKey,
          botToken: apiKey,
          accessToken: apiKey,
          ...(extraUrl ? { baseUrl: extraUrl, phoneNumberId: extraUrl } : {}),
        },
      }),
    onSuccess: () => {
      setConfigTarget(null);
      setApiKey('');
      setExtraUrl('');
      queryClient.invalidateQueries({ queryKey: ['integrations'] });
      pushToast({
        title: 'Encrypted credentials saved',
        description: 'Run "Test Connection" to verify live connectivity.',
        variant: 'success',
      });
    },
    onError: (err) =>
      pushToast({
        title: 'Save failed',
        description: err instanceof ApiClientError ? err.message : 'Request failed',
        variant: 'error',
      }),
  });

  const testMutation = useMutation({
    mutationFn: (id: string) =>
      api.post<{ ok: boolean; latencyMs: number; error?: string }>(`/integrations/${id}/test`),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['integrations'] });
      pushToast({
        title: res.ok ? `Connected (${res.latencyMs}ms)` : 'Connection test failed',
        description: res.error,
        variant: res.ok ? 'success' : 'error',
      });
    },
  });

  const syncMutation = useMutation({
    mutationFn: (id: string) => api.post(`/integrations/${id}/sync`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['integrations'] });
      pushToast({ title: 'Synchronization completed', variant: 'success' });
    },
    onError: (err) =>
      pushToast({
        title: 'Sync failed',
        description: err instanceof ApiClientError ? err.message : 'Unable to sync',
        variant: 'warning',
      }),
  });

  const disconnectMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/integrations/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['integrations'] });
      pushToast({ title: 'Integration disconnected', variant: 'default' });
    },
  });

  const createWebhookMutation = useMutation({
    mutationFn: () =>
      api.post<{ signingSecret: string }>('/webhooks', {
        url: whUrl,
        description: whDesc || undefined,
      }),
    onSuccess: (res) => {
      setWhUrl('');
      setWhDesc('');
      setCreatedSecret(res.signingSecret);
      queryClient.invalidateQueries({ queryKey: ['webhooks'] });
      pushToast({ title: 'Signed webhook endpoint created', variant: 'success' });
    },
  });

  const testWebhookMutation = useMutation({
    mutationFn: (id: string) => api.post<{ success: boolean; statusCode: number | null }>(`/webhooks/${id}/test`),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['webhooks'] });
      pushToast({
        title: res.success ? `Webhook delivered (HTTP ${res.statusCode})` : 'Webhook delivery failed',
        variant: res.success ? 'success' : 'error',
      });
    },
  });

  const catalog = (catalogQuery.data ?? []).filter(
    (c) => category === 'all' || c.category === category
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-display font-bold text-[#111827]">Integration Hub</h1>
        <p className="text-xs text-[#6B7280] mt-0.5">
          Connect official email, outreach, messaging, CRM, calendar, n8n, and signed webhook
          providers. Integrations show Connected only after a real verification check succeeds.
        </p>
      </div>

      {/* Category Tabs */}
      <div className="flex items-center gap-1.5 border-b border-[#E5E7EB] overflow-x-auto pb-2">
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            onClick={() => setCategory(c.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
              category === c.id
                ? 'bg-[#111827] text-white'
                : 'text-[#4B5563] hover:bg-[#F1F3F6] hover:text-[#111827]'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* Configured Workspace Integrations */}
      {installedQuery.data && installedQuery.data.length > 0 && category !== 'webhooks' && (
        <div className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
            Configured Workspace Connections ({installedQuery.data.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {installedQuery.data.map((inst) => (
              <Card key={inst.id} className="p-4 flex flex-col justify-between gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-[#111827]">{inst.displayName}</p>
                    <p className="text-[11px] text-[#6B7280]">
                      {inst.provider}
                      {inst.accounts[0]?.accountEmail ? ` · ${inst.accounts[0].accountEmail}` : ''}
                    </p>
                  </div>
                  <Badge
                    variant={
                      inst.status === 'CONNECTED'
                        ? 'success'
                        : inst.status === 'ERROR'
                          ? 'danger'
                          : 'warning'
                    }
                  >
                    {inst.status.replace(/_/g, ' ')}
                  </Badge>
                </div>
                {inst.lastError && (
                  <p className="text-[11px] text-[#DC2626] flex items-center gap-1">
                    <AlertTriangle className="h-3 w-3 shrink-0" /> {inst.lastError}
                  </p>
                )}
                <div className="flex items-center gap-2 pt-2 border-t border-[#E5E7EB]">
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={testMutation.isPending}
                    onClick={() => testMutation.mutate(inst.id)}
                  >
                    <CheckCircle2 className="h-3 w-3" /> Test
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={inst.status !== 'CONNECTED'}
                    loading={syncMutation.isPending}
                    onClick={() => syncMutation.mutate(inst.id)}
                  >
                    <RefreshCw className="h-3 w-3" /> Sync
                  </Button>
                  <button
                    onClick={() => disconnectMutation.mutate(inst.id)}
                    className="ml-auto p-1.5 text-[#9CA3AF] hover:text-[#DC2626]"
                    aria-label="Disconnect integration"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Webhooks Manager Tab */}
      {category === 'webhooks' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Card className="lg:col-span-5 p-5 space-y-4 h-fit">
            <h2 className="text-sm font-semibold text-[#111827] flex items-center gap-2">
              <Webhook className="h-4 w-4" /> Register Outgoing Webhook
            </h2>
            <Input
              label="Endpoint URL (HTTPS)"
              placeholder="https://hooks.yourapp.com/neqtra"
              value={whUrl}
              onChange={(e) => setWhUrl(e.target.value)}
            />
            <Input
              label="Description"
              placeholder="CRM Sync / n8n Trigger"
              value={whDesc}
              onChange={(e) => setWhDesc(e.target.value)}
            />
            <Button
              loading={createWebhookMutation.isPending}
              disabled={!whUrl.startsWith('http')}
              onClick={() => createWebhookMutation.mutate()}
              className="w-full"
            >
              Create Signed Endpoint
            </Button>

            {createdSecret && (
              <div className="p-3 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] space-y-1">
                <p className="text-xs font-semibold text-[#065F46]">
                  One-time HMAC-SHA256 Signing Secret:
                </p>
                <div className="flex items-center justify-between gap-2">
                  <code className="text-[11px] text-[#047857] truncate">{createdSecret}</code>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      navigator.clipboard.writeText(createdSecret);
                      setCopiedSecret(true);
                      setTimeout(() => setCopiedSecret(false), 2000);
                    }}
                  >
                    {copiedSecret ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  </Button>
                </div>
              </div>
            )}
          </Card>

          <div className="lg:col-span-7 space-y-3">
            {webhooksQuery.data?.map((wh) => (
              <Card key={wh.id} className="p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-mono font-semibold text-[#111827] truncate">
                      {wh.url}
                    </p>
                    <p className="text-[11px] text-[#6B7280]">{wh.description ?? 'No description'}</p>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => testWebhookMutation.mutate(wh.id)}
                  >
                    Send Test
                  </Button>
                </div>
                <div className="flex flex-wrap gap-1">
                  {wh.subscribedEvents.map((ev) => (
                    <Badge key={ev} variant="neutral">
                      {ev}
                    </Badge>
                  ))}
                </div>
              </Card>
            ))}
          </div>
        </div>
      ) : (
        /* Provider Catalog Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {catalogQuery.isLoading ? (
            <>
              <Skeleton className="h-44" />
              <Skeleton className="h-44" />
              <Skeleton className="h-44" />
            </>
          ) : (
            catalog.map((item) => (
              <Card key={item.provider} className="p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="h-8 w-8 rounded-lg bg-[#F1F3F6] border border-[#E5E7EB] flex items-center justify-center">
                        <Plug className="h-4 w-4 text-[#111827]" />
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-[#111827]">{item.name}</h3>
                        <p className="text-[10px] uppercase tracking-wider text-[#6B7280]">
                          {item.category} · {item.authMethod}
                        </p>
                      </div>
                    </div>
                  </div>
                  <p className="text-xs text-[#4B5563] mt-3 leading-relaxed">{item.description}</p>
                  {item.limitations && (
                    <p className="text-[11px] text-[#B45309] bg-[#FFFBEB] border border-[#FDE68A] rounded-md p-2 mt-2.5 leading-snug">
                      {item.limitations}
                    </p>
                  )}
                </div>

                <div className="pt-3 border-t border-[#E5E7EB] flex items-center justify-between gap-2">
                  {item.authMethod === 'oauth2' &&
                  ['GMAIL', 'OUTLOOK', 'GOOGLE_CALENDAR', 'MICROSOFT_CALENDAR'].includes(
                    item.provider
                  ) ? (
                    <Button
                      size="sm"
                      loading={connectOAuthMutation.isPending}
                      onClick={() => connectOAuthMutation.mutate(item.provider)}
                    >
                      Connect OAuth <ExternalLink className="h-3 w-3" />
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setConfigTarget(item);
                        setDisplayName(item.name);
                      }}
                    >
                      Configure Credentials
                    </Button>
                  )}
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {/* Credentials Modal */}
      {configTarget && (
        <div
          className="fixed inset-0 z-50 bg-[#111827]/35 flex items-center justify-center p-4"
          onClick={() => setConfigTarget(null)}
        >
          <div
            className="w-full max-w-md bg-white border border-[#E5E7EB] rounded-xl shadow-elevated p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h3 className="text-sm font-semibold text-[#111827]">
                Configure {configTarget.name}
              </h3>
              <p className="text-xs text-[#6B7280] mt-1">{configTarget.setupInstructions}</p>
            </div>
            <Input
              label="Account Label"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
            <Input
              label="API Key / Access Token"
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
            />
            {(configTarget.provider === 'N8N' ||
              configTarget.provider === 'WHATSAPP_BUSINESS') && (
              <Input
                label={
                  configTarget.provider === 'N8N' ? 'n8n Instance Base URL' : 'Meta Phone Number ID'
                }
                value={extraUrl}
                onChange={(e) => setExtraUrl(e.target.value)}
              />
            )}
            <div className="flex justify-end gap-2">
              <Button variant="secondary" size="sm" onClick={() => setConfigTarget(null)}>
                Cancel
              </Button>
              <Button
                size="sm"
                loading={saveCredsMutation.isPending}
                disabled={!apiKey.trim()}
                onClick={() => saveCredsMutation.mutate()}
              >
                Save Encrypted
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
