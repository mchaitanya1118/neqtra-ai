import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Inbox,
  Mail,
  MessageSquare,
  Send,
  StickyNote,
  Plus,
  Archive,
  CheckCheck,
  AlertTriangle,
  Bot,
  ArrowLeft,
} from 'lucide-react';
import { api, ApiClientError } from '../../lib/api';
import { useAuthStore } from '../../store/auth';
import { useToastStore } from '../../store/toast';
import { Button } from '../../components/ui/Button';
import { Badge, Card, EmptyState, Skeleton } from '../../components/ui/Primitives';
import {
  ActivityTimeline,
  ContactAvatar,
  FilterDropdown,
  SearchInput,
  StatusBadge,
  TagSelector,
  UserAssignmentDropdown,
  type ActivityEventDTO,
} from '../../components/sales/SalesPrimitives';

const LEFT_VIEWS = [
  { id: 'all', label: 'All Conversations' },
  { id: 'unread', label: 'Unread' },
  { id: 'assigned_to_me', label: 'Assigned to Me' },
  { id: 'unassigned', label: 'Unassigned' },
  { id: 'interested', label: 'Interested' },
  { id: 'not_interested', label: 'Not Interested' },
  { id: 'follow_up', label: 'Follow-up Required' },
  { id: 'archived', label: 'Archived' },
];

const LIFECYCLE_STATUSES = [
  'OPEN',
  'PENDING',
  'WAITING_FOR_CUSTOMER',
  'WAITING_FOR_TEAM',
  'RESOLVED',
  'ARCHIVED',
];

interface ConversationListItem {
  id: string;
  channel: string;
  subject: string | null;
  status: string;
  priority: string;
  unreadCount: number;
  lastMessageAt: string | null;
  contact: {
    id: string;
    firstName: string;
    lastName: string | null;
    email: string;
    company: string | null;
  };
  assignedTo: { id: string; fullName: string; email: string } | null;
  latestMessage: { bodyText: string; sentAt: string; direction: string } | null;
  lead: { id: string; status: string; score: number } | null;
}

interface ConversationDetail {
  id: string;
  channel: string;
  subject: string | null;
  status: string;
  priority: string;
  unreadCount: number;
  tags: string[];
  assignedToId: string | null;
  contact: {
    id: string;
    firstName: string;
    lastName: string | null;
    email: string;
    phone: string | null;
    company: string | null;
    jobTitle: string | null;
    leads: Array<{ id: string; status: string; score: number; stage?: { name: string } | null }>;
  };
  messages: Array<{
    id: string;
    direction: string;
    senderType: string;
    bodyText: string;
    deliveryStatus: string;
    sentAt: string;
    senderUser?: { fullName: string } | null;
  }>;
  internalNotes: Array<{
    id: string;
    content: string;
    createdAt: string;
    author: { fullName: string };
  }>;
  activityEvents: ActivityEventDTO[];
  channelConnection: { connected: boolean; message: string; provider?: string };
  aiPreview: { enabled: boolean; stage: string; message: string };
}

export function InboxPage() {
  const queryClient = useQueryClient();
  const { activeOrgId, activeWorkspaceId } = useAuthStore();
  const pushToast = useToastStore((s) => s.push);

  const [view, setView] = useState('all');
  const [search, setSearch] = useState('');
  const [channelFilter, setChannelFilter] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [composerMode, setComposerMode] = useState<'reply' | 'note' | 'inbound'>('reply');
  const [draftText, setDraftText] = useState('');
  const [newConvOpen, setNewConvOpen] = useState(false);
  const [newConvContactId, setNewConvContactId] = useState('');
  const [newConvChannel, setNewConvChannel] = useState<'email' | 'linkedin' | 'whatsapp' | 'webhook'>('email');
  const [newConvSubject, setNewConvSubject] = useState('');
  const [newConvBody, setNewConvBody] = useState('');

  const listQuery = useQuery({
    queryKey: ['conversations', activeOrgId, activeWorkspaceId, view, search, channelFilter],
    queryFn: () => {
      const params = new URLSearchParams({ view });
      if (search) params.set('search', search);
      if (channelFilter) params.set('channel', channelFilter);
      return api.get<ConversationListItem[]>(`/conversations?${params.toString()}`);
    },
    enabled: Boolean(activeOrgId),
  });

  const activeConversationId = selectedId ?? listQuery.data?.[0]?.id ?? null;

  const detailQuery = useQuery({
    queryKey: ['conversation', activeConversationId],
    queryFn: () => api.get<ConversationDetail>(`/conversations/${activeConversationId}`),
    enabled: Boolean(activeConversationId),
  });

  const teamQuery = useQuery({
    queryKey: ['team', activeOrgId],
    queryFn: () =>
      api.get<{ members: Array<{ user: { id: string; fullName: string; email: string } }> }>('/team'),
    enabled: Boolean(activeOrgId),
  });

  const contactsQuery = useQuery({
    queryKey: ['contacts', activeOrgId, activeWorkspaceId, 'inbox-modal'],
    queryFn: () =>
      api.get<Array<{ id: string; firstName: string; lastName: string | null; email: string }>>(
        '/contacts?limit=100'
      ),
    enabled: newConvOpen,
  });

  const sendMessageMutation = useMutation({
    mutationFn: () => {
      if (composerMode === 'note') {
        return api.post(`/conversations/${activeConversationId}/notes`, { content: draftText });
      }
      return api.post(`/conversations/${activeConversationId}/messages`, {
        bodyText: draftText,
        direction: composerMode === 'inbound' ? 'INBOUND' : 'OUTBOUND',
      });
    },
    onSuccess: () => {
      setDraftText('');
      queryClient.invalidateQueries({ queryKey: ['conversation', activeConversationId] });
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      pushToast({
        title:
          composerMode === 'note'
            ? 'Internal note added'
            : composerMode === 'inbound'
              ? 'Inbound message recorded'
              : 'Message sent',
        variant: 'success',
      });
    },
    onError: (err) => {
      pushToast({
        title: err instanceof ApiClientError && err.code === 'CHANNEL_CONNECTION_REQUIRED'
          ? 'Channel connection required'
          : 'Action failed',
        description: err instanceof ApiClientError ? err.message : 'Unable to send message',
        variant: 'warning',
      });
    },
  });

  const updateConvMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      api.patch(`/conversations/${activeConversationId}`, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['conversation', activeConversationId] });
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
    },
  });

  const assignMutation = useMutation({
    mutationFn: (assignedToId: string | null) =>
      api.post(`/conversations/${activeConversationId}/assign`, { assignedToId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['conversation', activeConversationId] });
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      pushToast({ title: 'Conversation assignment updated', variant: 'success' });
    },
  });

  const createConvMutation = useMutation({
    mutationFn: () =>
      api.post<{ id: string }>('/conversations', {
        contactId: newConvContactId,
        channel: newConvChannel,
        subject: newConvSubject || undefined,
        initialMessage: newConvBody.trim()
          ? { bodyText: newConvBody.trim(), direction: 'INBOUND' }
          : undefined,
      }),
    onSuccess: (created) => {
      setNewConvOpen(false);
      setNewConvSubject('');
      setNewConvBody('');
      setSelectedId(created.id);
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      pushToast({ title: 'Conversation created', variant: 'success' });
    },
    onError: (err) => {
      pushToast({
        title: 'Could not create conversation',
        description: err instanceof ApiClientError ? err.message : 'Request failed',
        variant: 'error',
      });
    },
  });

  const generateAiReplyMutation = useMutation({
    mutationFn: () =>
      api.post<{
        draft: { draftText: string };
        autonomousOutcome: string;
      }>('/ai/replies/generate', { conversationId: activeConversationId }),
    onSuccess: (res) => {
      setDraftText(res.draft.draftText);
      setComposerMode('reply');
      queryClient.invalidateQueries({ queryKey: ['conversation', activeConversationId] });
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      pushToast({
        title: `AI Reply generated (${res.autonomousOutcome.replace(/_/g, ' ')})`,
        variant: 'success',
      });
    },
    onError: (err) => {
      pushToast({
        title: 'AI Reply failed',
        description: err instanceof ApiClientError ? err.message : 'Configure an AI provider in AI Agents → Providers',
        variant: 'warning',
      });
    },
  });

  const detail = detailQuery.data;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-display font-bold text-[#111827]">Unified Inbox</h1>
          <p className="text-xs text-[#6B7280] mt-0.5">
            Real-time multi-channel sales conversations with provider-verified delivery.
          </p>
        </div>
        <Button size="sm" onClick={() => setNewConvOpen(true)}>
          <Plus className="h-3.5 w-3.5" /> New Conversation
        </Button>
      </div>

      {/* 3-Panel Responsive Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[calc(100vh-12.5rem)]">
        {/* LEFT PANEL: Views */}
        <Card className="lg:col-span-2 p-2.5 h-fit lg:h-full">
          <p className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
            Inbox Views
          </p>
          <div className="flex lg:flex-col gap-1 overflow-x-auto">
            {LEFT_VIEWS.map((v) => (
              <button
                key={v.id}
                onClick={() => {
                  setView(v.id);
                  setSelectedId(null);
                }}
                className={`text-left px-2.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                  view === v.id
                    ? 'bg-[#111827] text-white'
                    : 'text-[#4B5563] hover:bg-[#F1F3F6] hover:text-[#111827]'
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>
        </Card>

        {/* MIDDLE PANEL: Conversation List */}
        <Card
          className={`lg:col-span-4 flex flex-col overflow-hidden ${
            selectedId ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="p-3 border-b border-[#E5E7EB] space-y-2">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search contact, email, subject..."
            />
            <div className="flex gap-2">
              <FilterDropdown
                label="Channel"
                value={channelFilter}
                onChange={setChannelFilter}
                options={[
                  { label: 'Email', value: 'email' },
                  { label: 'LinkedIn', value: 'linkedin' },
                  { label: 'WhatsApp', value: 'whatsapp' },
                  { label: 'Webhook', value: 'webhook' },
                ]}
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[#E5E7EB]">
            {listQuery.isLoading ? (
              <div className="p-4 space-y-3">
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
              </div>
            ) : !listQuery.data?.length ? (
              <EmptyState
                icon={<Inbox className="h-5 w-5" />}
                title="No conversations in this view"
                description="Create a conversation or wait for incoming replies from connected channels."
                action={
                  <Button size="sm" variant="secondary" onClick={() => setNewConvOpen(true)}>
                    Create Conversation
                  </Button>
                }
              />
            ) : (
              listQuery.data.map((conv) => {
                const isSelected = conv.id === activeConversationId;
                return (
                  <button
                    key={conv.id}
                    onClick={() => setSelectedId(conv.id)}
                    className={`w-full text-left p-3.5 transition-colors flex items-start gap-3 ${
                      isSelected ? 'bg-[#F1F3F6]' : 'hover:bg-[#F8F9FB]'
                    }`}
                  >
                    <ContactAvatar
                      firstName={conv.contact.firstName}
                      lastName={conv.contact.lastName}
                      size="sm"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-[#111827] truncate">
                          {conv.contact.firstName} {conv.contact.lastName ?? ''}
                        </p>
                        {conv.unreadCount > 0 && (
                          <span className="h-4 min-w-[16px] px-1 rounded-full bg-[#2563EB] text-white text-[10px] font-semibold flex items-center justify-center">
                            {conv.unreadCount}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#6B7280] truncate">
                        {conv.contact.company ? `${conv.contact.company} · ` : ''}
                        {conv.contact.email}
                      </p>
                      <p className="text-xs text-[#4B5563] truncate mt-1">
                        {conv.latestMessage?.bodyText ?? conv.subject ?? 'No messages yet'}
                      </p>
                      <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                        <Badge variant="neutral" className="text-[10px] py-0">
                          {conv.channel}
                        </Badge>
                        <StatusBadge status={conv.status} />
                        {conv.lead && (
                          <span className="text-[10px] text-[#6B7280]">{conv.lead.status}</span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </Card>

        {/* RIGHT PANEL: Thread + Composer + Details */}
        <Card
          className={`lg:col-span-6 flex flex-col overflow-hidden ${
            !selectedId ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {!activeConversationId || !detail ? (
            <EmptyState
              icon={<MessageSquare className="h-5 w-5" />}
              title="Select a conversation"
              description="Choose a thread from the list to inspect full message history, contact details, internal notes, and activity timeline."
            />
          ) : (
            <div className="flex flex-col h-full">
              {/* Thread Header */}
              <div className="p-4 border-b border-[#E5E7EB] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    onClick={() => setSelectedId(null)}
                    className="lg:hidden p-1 rounded hover:bg-[#F1F3F6]"
                    aria-label="Back to list"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  <ContactAvatar
                    firstName={detail.contact.firstName}
                    lastName={detail.contact.lastName}
                  />
                  <div className="min-w-0">
                    <h2 className="text-sm font-semibold text-[#111827] truncate">
                      {detail.contact.firstName} {detail.contact.lastName ?? ''}
                    </h2>
                    <p className="text-xs text-[#6B7280] truncate">
                      {detail.contact.email}
                      {detail.contact.company ? ` · ${detail.contact.company}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <select
                    aria-label="Conversation status"
                    value={detail.status}
                    onChange={(e) => updateConvMutation.mutate({ status: e.target.value })}
                    className="h-8 rounded-lg border border-[#E5E7EB] bg-white px-2 text-xs font-medium text-[#111827]"
                  >
                    {LIFECYCLE_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s.replace(/_/g, ' ')}
                      </option>
                    ))}
                  </select>

                  <UserAssignmentDropdown
                    value={detail.assignedToId}
                    members={teamQuery.data?.members ?? []}
                    onChange={(uid) => assignMutation.mutate(uid)}
                  />

                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      updateConvMutation.mutate({
                        unreadCount: detail.unreadCount > 0 ? 0 : 1,
                      })
                    }
                    title={detail.unreadCount > 0 ? 'Mark as read' : 'Mark as unread'}
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      updateConvMutation.mutate({
                        status: detail.status === 'ARCHIVED' ? 'OPEN' : 'ARCHIVED',
                      })
                    }
                    title={detail.status === 'ARCHIVED' ? 'Unarchive' : 'Archive'}
                  >
                    <Archive className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>

              {/* Channel Connection Banner (honest state, never simulated) */}
              {!detail.channelConnection.connected && (
                <div className="px-4 py-2.5 bg-[#FFFBEB] border-b border-[#FDE68A] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs text-[#92400E]">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>{detail.channelConnection.message}</span>
                  </div>
                  <Link
                    to="/app/integrations"
                    className="text-xs font-semibold text-[#92400E] underline whitespace-nowrap"
                  >
                    Integrations
                  </Link>
                </div>
              )}

              {/* Split Body: Messages + Right Metadata Sidebar */}
              <div className="flex-1 grid grid-cols-1 xl:grid-cols-12 min-h-0 overflow-hidden">
                {/* Messages & Composer */}
                <div className="xl:col-span-8 flex flex-col border-b xl:border-b-0 xl:border-r border-[#E5E7EB] min-h-[340px]">
                  <div className="flex-1 overflow-y-auto p-4 space-y-3">
                    {detail.messages.length === 0 ? (
                      <p className="text-xs text-[#6B7280] text-center py-8">
                        No messages in this conversation yet.
                      </p>
                    ) : (
                      detail.messages.map((m) => {
                        const isInbound = m.direction === 'INBOUND';
                        return (
                          <div
                            key={m.id}
                            className={`flex flex-col ${isInbound ? 'items-start' : 'items-end'}`}
                          >
                            <div
                              className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                                isInbound
                                  ? 'bg-[#F1F3F6] text-[#111827] border border-[#E5E7EB]'
                                  : 'bg-[#111827] text-white'
                              }`}
                            >
                              <p className="whitespace-pre-wrap">{m.bodyText}</p>
                            </div>
                            <span className="text-[10px] text-[#9CA3AF] mt-1">
                              {isInbound
                                ? detail.contact.firstName
                                : m.senderUser?.fullName ?? 'Team'}{' '}
                              · {new Date(m.sentAt).toLocaleTimeString()} · {m.deliveryStatus}
                            </span>
                          </div>
                        );
                      })
                    )}

                    {/* Internal Notes */}
                    {detail.internalNotes.length > 0 && (
                      <div className="pt-3 border-t border-dashed border-[#E5E7EB] space-y-2">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
                          Internal Notes
                        </p>
                        {detail.internalNotes.map((n) => (
                          <div
                            key={n.id}
                            className="p-2.5 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-xs text-[#78350F]"
                          >
                            <p>{n.content}</p>
                            <p className="text-[10px] text-[#B45309] mt-1">
                              {n.author.fullName} · {new Date(n.createdAt).toLocaleString()}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Live Stage 3 AI Reply Generation Bar */}
                  <div className="px-4 py-2 bg-[#F8F9FB] border-t border-[#E5E7EB] flex items-center justify-between gap-2 text-[11px] text-[#4B5563]">
                    <span className="flex items-center gap-2">
                      <Bot className="h-3.5 w-3.5 text-[#111827] shrink-0" />
                      <span>
                        <strong>AI Sales Intelligence:</strong> Generate RAG-grounded reply & classify intent
                      </span>
                    </span>
                    <Button
                      size="sm"
                      variant="secondary"
                      loading={generateAiReplyMutation.isPending}
                      onClick={() => generateAiReplyMutation.mutate()}
                    >
                      Generate AI Reply
                    </Button>
                  </div>

                  {/* Composer */}
                  <div className="p-3 border-t border-[#E5E7EB] bg-white space-y-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setComposerMode('reply')}
                        className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1 ${
                          composerMode === 'reply'
                            ? 'bg-[#111827] text-white'
                            : 'text-[#4B5563] hover:bg-[#F1F3F6]'
                        }`}
                      >
                        <Mail className="h-3 w-3" /> Reply
                      </button>
                      <button
                        type="button"
                        onClick={() => setComposerMode('note')}
                        className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1 ${
                          composerMode === 'note'
                            ? 'bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]'
                            : 'text-[#4B5563] hover:bg-[#F1F3F6]'
                        }`}
                      >
                        <StickyNote className="h-3 w-3" /> Internal Note
                      </button>
                      <button
                        type="button"
                        onClick={() => setComposerMode('inbound')}
                        className={`px-2.5 py-1 rounded-md text-xs font-medium ${
                          composerMode === 'inbound'
                            ? 'bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE]'
                            : 'text-[#4B5563] hover:bg-[#F1F3F6]'
                        }`}
                      >
                        Record Inbound
                      </button>
                    </div>
                    <div className="flex gap-2">
                      <textarea
                        rows={2}
                        value={draftText}
                        onChange={(e) => setDraftText(e.target.value)}
                        placeholder={
                          composerMode === 'note'
                            ? 'Add a private internal note for your sales team...'
                            : composerMode === 'inbound'
                              ? 'Record an incoming customer message for this thread...'
                              : 'Write a reply...'
                        }
                        className="flex-1 rounded-lg border border-[#E5E7EB] p-2.5 text-xs focus:outline-none focus:border-[#2563EB] resize-none"
                      />
                      <Button
                        size="sm"
                        loading={sendMessageMutation.isPending}
                        disabled={!draftText.trim()}
                        onClick={() => sendMessageMutation.mutate()}
                        className="self-end"
                      >
                        <Send className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Right Context Column: Lead Info, Tags, Timeline */}
                <div className="xl:col-span-4 overflow-y-auto p-4 space-y-5 bg-[#F8F9FB]/50">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#9CA3AF] mb-2">
                      Lead Summary
                    </p>
                    {detail.contact.leads[0] ? (
                      <div className="p-3 rounded-lg bg-white border border-[#E5E7EB] space-y-1.5 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-[#111827]">
                            {detail.contact.leads[0].stage?.name ?? detail.contact.leads[0].status}
                          </span>
                          <Badge variant="brand">Score {detail.contact.leads[0].score}</Badge>
                        </div>
                        <Link
                          to={`/app/leads/${detail.contact.leads[0].id}`}
                          className="text-[11px] text-[#2563EB] hover:underline inline-block"
                        >
                          Open full lead profile →
                        </Link>
                      </div>
                    ) : (
                      <p className="text-xs text-[#6B7280]">No linked CRM lead yet.</p>
                    )}
                  </div>

                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#9CA3AF] mb-2">
                      Tags
                    </p>
                    <TagSelector
                      tags={detail.tags}
                      onChange={(tags) => updateConvMutation.mutate({ tags })}
                    />
                  </div>

                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#9CA3AF] mb-2">
                      Activity Timeline
                    </p>
                    <ActivityTimeline events={detail.activityEvents} />
                  </div>
                </div>
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* New Conversation Modal */}
      {newConvOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#111827]/35 flex items-center justify-center p-4"
          onClick={() => setNewConvOpen(false)}
        >
          <div
            className="w-full max-w-md bg-white border border-[#E5E7EB] rounded-xl shadow-elevated p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-semibold text-[#111827]">Start New Conversation</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-[#374151] mb-1">Contact</label>
                <select
                  value={newConvContactId}
                  onChange={(e) => setNewConvContactId(e.target.value)}
                  className="w-full h-9 rounded-lg border border-[#E5E7EB] px-2.5 text-xs bg-white"
                >
                  <option value="">Select a contact...</option>
                  {contactsQuery.data?.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.firstName} {c.lastName ?? ''} ({c.email})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#374151] mb-1">Channel</label>
                <select
                  value={newConvChannel}
                  onChange={(e) =>
                    setNewConvChannel(
                      e.target.value as 'email' | 'linkedin' | 'whatsapp' | 'webhook'
                    )
                  }
                  className="w-full h-9 rounded-lg border border-[#E5E7EB] px-2.5 text-xs bg-white"
                >
                  <option value="email">Email</option>
                  <option value="linkedin">LinkedIn (Authorized Partner)</option>
                  <option value="whatsapp">WhatsApp Business</option>
                  <option value="webhook">Webhook</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#374151] mb-1">Subject</label>
                <input
                  value={newConvSubject}
                  onChange={(e) => setNewConvSubject(e.target.value)}
                  placeholder="Enterprise pricing inquiry"
                  className="w-full h-9 rounded-lg border border-[#E5E7EB] px-3 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#374151] mb-1">
                  Initial Inbound Message (optional)
                </label>
                <textarea
                  rows={3}
                  value={newConvBody}
                  onChange={(e) => setNewConvBody(e.target.value)}
                  placeholder="Hi team, we'd love to see a demo of Neqtra AI..."
                  className="w-full rounded-lg border border-[#E5E7EB] p-2.5 text-xs"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" size="sm" onClick={() => setNewConvOpen(false)}>
                Cancel
              </Button>
              <Button
                size="sm"
                loading={createConvMutation.isPending}
                disabled={!newConvContactId}
                onClick={() => createConvMutation.mutate()}
              >
                Create Conversation
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
