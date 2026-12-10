import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '../store/auth';

const API_BASE = import.meta.env.VITE_API_URL ?? '/api/v1';

/**
 * Subscribes to the authenticated, tenant-isolated Server-Sent Events stream
 * and automatically refreshes TanStack Query views on live updates.
 */
export function useRealtimeEvents() {
  const queryClient = useQueryClient();
  const { accessToken, activeOrgId, activeWorkspaceId } = useAuthStore();

  useEffect(() => {
    if (!accessToken || !activeOrgId) return;

    const params = new URLSearchParams({
      token: accessToken,
      organizationId: activeOrgId,
      ...(activeWorkspaceId ? { workspaceId: activeWorkspaceId } : {}),
    });

    const source = new EventSource(`${API_BASE}/events/stream?${params.toString()}`);

    const invalidate = (keys: string[]) => {
      for (const key of keys) {
        queryClient.invalidateQueries({ queryKey: [key] });
      }
    };

    const handlers: Array<[string, () => void]> = [
      ['conversation.created', () => invalidate(['conversations', 'dashboard'])],
      ['conversation.updated', () => invalidate(['conversations', 'conversation', 'dashboard'])],
      ['conversation.assigned', () => invalidate(['conversations', 'conversation', 'team'])],
      ['message.created', () => invalidate(['conversations', 'conversation', 'dashboard'])],
      ['note.created', () => invalidate(['conversation', 'lead'])],
      ['lead.created', () => invalidate(['leads', 'pipelines', 'dashboard'])],
      ['lead.updated', () => invalidate(['leads', 'lead', 'pipelines', 'dashboard'])],
      ['lead.stage_changed', () => invalidate(['leads', 'lead', 'pipelines', 'dashboard'])],
      ['contact.updated', () => invalidate(['contacts', 'leads', 'conversation'])],
      ['team.updated', () => invalidate(['team'])],
    ];

    for (const [eventName, fn] of handlers) {
      source.addEventListener(eventName, fn);
    }

    return () => {
      source.close();
    };
  }, [accessToken, activeOrgId, activeWorkspaceId, queryClient]);
}
