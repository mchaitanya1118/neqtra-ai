import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  Users,
  Inbox,
  Bot,
  CalendarCheck,
  Clock,
  TrendingUp,
  AlertCircle,
  RefreshCw,
  ArrowUpRight,
} from 'lucide-react';
import type { DashboardMetricsDTO } from '@neqtra/types';
import { api } from '../../lib/api';
import { useAuthStore } from '../../store/auth';
import { Badge, Card, EmptyState, Skeleton } from '../../components/ui/Primitives';
import { Button } from '../../components/ui/Button';

export function OverviewPage() {
  const { activeOrgId, activeWorkspaceId } = useAuthStore();
  const [days, setDays] = useState(14);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['dashboard', activeOrgId, activeWorkspaceId, days],
    queryFn: () => api.get<DashboardMetricsDTO>(`/analytics/dashboard?days=${days}`),
    enabled: Boolean(activeOrgId),
  });

  const kpis = data
    ? [
        { label: 'Total Leads', value: data.totalLeads, sub: `+${data.newLeadsToday} today`, icon: Users },
        { label: 'Conversations', value: data.totalConversations, sub: `${data.unreadConversations} unread`, icon: Inbox },
        { label: 'AI Replies Sent', value: data.aiRepliesSent, sub: `${data.activeAgents} active agents`, icon: Bot },
        { label: 'Awaiting Approval', value: data.repliesAwaitingApproval, sub: 'Human review queue', icon: Clock },
        { label: 'Qualified Leads', value: data.qualifiedLeads, sub: `${data.meetingsBooked} meetings booked`, icon: CalendarCheck },
        { label: 'Conversion Rate', value: `${data.conversionRate}%`, sub: 'Leads to meetings', icon: TrendingUp },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-display font-bold text-[#111827]">Overview</h1>
          <p className="text-xs text-[#6B7280] mt-0.5">
            Live metrics calculated directly from your tenant database records.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Date range"
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="h-8 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-xs font-medium text-[#374151] focus:outline-none focus:border-[#2563EB]"
          >
            <option value={7}>Last 7 days</option>
            <option value={14}>Last 14 days</option>
            <option value={30}>Last 30 days</option>
          </select>
          <Button variant="secondary" size="sm" onClick={() => refetch()}>
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </Button>
        </div>
      </div>

      {isError && (
        <Card className="p-6 border-[#FECACA] bg-[#FEF2F2]">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <AlertCircle className="h-5 w-5 text-[#DC2626]" />
              <div>
                <p className="text-sm font-semibold text-[#991B1B]">
                  Failed to load dashboard metrics
                </p>
                <p className="text-xs text-[#B91C1C] mt-0.5">
                  {error instanceof Error ? error.message : 'Unable to reach API server'}
                </p>
              </div>
            </div>
            <Button variant="secondary" size="sm" onClick={() => refetch()}>
              Retry
            </Button>
          </div>
        </Card>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {isLoading
          ? Array.from({ length: 6 }).map((_, idx) => (
              <Card key={idx} className="p-4 space-y-3">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-7 w-16" />
                <Skeleton className="h-3 w-24" />
              </Card>
            ))
          : kpis.map((kpi) => {
              const Icon = kpi.icon;
              return (
                <Card key={kpi.label} className="p-4">
                  <div className="flex items-center justify-between text-[#6B7280]">
                    <span className="text-xs font-medium">{kpi.label}</span>
                    <Icon className="h-3.5 w-3.5" />
                  </div>
                  <p className="text-2xl font-display font-bold text-[#111827] mt-2 tabular-nums">
                    {kpi.value}
                  </p>
                  <p className="text-[11px] text-[#6B7280] mt-1">{kpi.sub}</p>
                </Card>
              );
            })}
      </div>

      {/* Charts + Recent Conversations */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="lg:col-span-2 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-[#111827]">Activity Trend</h2>
              <p className="text-xs text-[#6B7280]">
                Daily leads captured, AI replies sent, and meetings booked
              </p>
            </div>
          </div>

          {isLoading ? (
            <Skeleton className="h-64 w-full" />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data?.dailyActivity ?? []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 11, fill: '#6B7280' }}
                    tickFormatter={(v: string) => v.slice(5)}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: '#6B7280' }}
                    axisLine={false}
                    tickLine={false}
                    width={32}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E5E7EB',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="leads"
                    name="Leads"
                    stroke="#111827"
                    fill="#111827"
                    fillOpacity={0.08}
                    strokeWidth={2}
                  />
                  <Area
                    type="monotone"
                    dataKey="aiReplies"
                    name="AI Replies"
                    stroke="#2563EB"
                    fill="#2563EB"
                    fillOpacity={0.08}
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-[#111827]">Recent Conversations</h2>
              <p className="text-xs text-[#6B7280]">Latest tenant inbox activity</p>
            </div>
            <Link
              to="/app/inbox"
              className="text-xs font-medium text-[#2563EB] hover:underline flex items-center gap-0.5"
            >
              Inbox <ArrowUpRight className="h-3 w-3" />
            </Link>
          </div>

          {isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : !data?.recentConversations.length ? (
            <EmptyState
              icon={<Inbox className="h-5 w-5" />}
              title="No conversations yet"
              description="Once channels are connected or leads reply, conversations will appear here in real time."
              action={
                <Link to="/app/settings">
                  <Button variant="secondary" size="sm">
                    Manage Workspaces
                  </Button>
                </Link>
              }
            />
          ) : (
            <div className="divide-y divide-[#E5E7EB]">
              {data.recentConversations.map((c) => (
                <div key={c.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#111827] truncate">{c.contactName}</p>
                    <p className="text-[11px] text-[#6B7280] truncate">{c.contactEmail}</p>
                  </div>
                  <Badge variant={c.unreadCount > 0 ? 'brand' : 'neutral'}>{c.status}</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
