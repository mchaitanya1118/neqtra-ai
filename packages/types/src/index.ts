export enum OrganizationRole {
  ORG_OWNER = 'ORG_OWNER',
  AGENCY_ADMIN = 'AGENCY_ADMIN',
  SALES_MANAGER = 'SALES_MANAGER',
  SALES_REP = 'SALES_REP',
  VIEWER = 'VIEWER',
}

export type Permission =
  | 'org:read'
  | 'org:write'
  | 'org:billing'
  | 'org:members:manage'
  | 'workspace:read'
  | 'workspace:write'
  | 'workspace:delete'
  | 'inbox:read'
  | 'inbox:reply'
  | 'inbox:assign'
  | 'inbox:approve'
  | 'leads:read'
  | 'leads:write'
  | 'leads:import'
  | 'leads:export'
  | 'agents:read'
  | 'agents:write'
  | 'agents:activate'
  | 'integrations:read'
  | 'integrations:manage'
  | 'workflows:read'
  | 'workflows:write'
  | 'knowledge:read'
  | 'knowledge:write'
  | 'meetings:read'
  | 'meetings:write'
  | 'analytics:read'
  | 'apikeys:manage'
  | 'platform:admin';

export const ROLE_PERMISSIONS: Record<OrganizationRole, Permission[]> = {
  [OrganizationRole.ORG_OWNER]: [
    'org:read',
    'org:write',
    'org:billing',
    'org:members:manage',
    'workspace:read',
    'workspace:write',
    'workspace:delete',
    'inbox:read',
    'inbox:reply',
    'inbox:assign',
    'inbox:approve',
    'leads:read',
    'leads:write',
    'leads:import',
    'leads:export',
    'agents:read',
    'agents:write',
    'agents:activate',
    'integrations:read',
    'integrations:manage',
    'workflows:read',
    'workflows:write',
    'knowledge:read',
    'knowledge:write',
    'meetings:read',
    'meetings:write',
    'analytics:read',
    'apikeys:manage',
  ],
  [OrganizationRole.AGENCY_ADMIN]: [
    'org:read',
    'org:members:manage',
    'workspace:read',
    'workspace:write',
    'workspace:delete',
    'inbox:read',
    'inbox:reply',
    'inbox:assign',
    'inbox:approve',
    'leads:read',
    'leads:write',
    'leads:import',
    'leads:export',
    'agents:read',
    'agents:write',
    'agents:activate',
    'integrations:read',
    'integrations:manage',
    'workflows:read',
    'workflows:write',
    'knowledge:read',
    'knowledge:write',
    'meetings:read',
    'meetings:write',
    'analytics:read',
  ],
  [OrganizationRole.SALES_MANAGER]: [
    'org:read',
    'workspace:read',
    'inbox:read',
    'inbox:reply',
    'inbox:assign',
    'inbox:approve',
    'leads:read',
    'leads:write',
    'leads:import',
    'leads:export',
    'agents:read',
    'agents:write',
    'integrations:read',
    'workflows:read',
    'knowledge:read',
    'meetings:read',
    'meetings:write',
    'analytics:read',
  ],
  [OrganizationRole.SALES_REP]: [
    'org:read',
    'workspace:read',
    'inbox:read',
    'inbox:reply',
    'leads:read',
    'leads:write',
    'agents:read',
    'knowledge:read',
    'meetings:read',
    'meetings:write',
    'analytics:read',
  ],
  [OrganizationRole.VIEWER]: [
    'org:read',
    'workspace:read',
    'inbox:read',
    'leads:read',
    'agents:read',
    'analytics:read',
    'meetings:read',
  ],
};

export function hasPermission(
  role: OrganizationRole | string,
  permission: Permission,
  isPlatformAdmin = false
): boolean {
  if (isPlatformAdmin) return true;
  if (permission === 'platform:admin') return false;
  const perms = ROLE_PERMISSIONS[role as OrganizationRole];
  return Array.isArray(perms) && perms.includes(permission);
}

export interface ApiResponse<T> {
  success: true;
  data: T;
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
    totalPages?: number;
  };
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export interface AuthUserDTO {
  id: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  isPlatformAdmin: boolean;
  organizations: Array<{
    id: string;
    name: string;
    slug: string;
    role: OrganizationRole;
    status: string;
    workspaces: Array<{
      id: string;
      name: string;
      slug: string;
      timezone: string;
    }>;
  }>;
}

export interface DashboardMetricsDTO {
  totalLeads: number;
  newLeadsToday: number;
  totalConversations: number;
  unreadConversations: number;
  aiRepliesSent: number;
  repliesAwaitingApproval: number;
  qualifiedLeads: number;
  meetingsBooked: number;
  conversionRate: number;
  activeAgents: number;
  channelBreakdown: Array<{ channel: string; conversations: number; positiveRate: number }>;
  dailyActivity: Array<{ date: string; leads: number; aiReplies: number; meetings: number }>;
  recentConversations: Array<{
    id: string;
    contactName: string;
    contactEmail: string;
    company: string | null;
    channel: string;
    status: string;
    intent: string | null;
    lastMessageAt: string | null;
    unreadCount: number;
  }>;
}
