import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck } from 'lucide-react';
import { api } from '../../lib/api';
import { useAuthStore } from '../../store/auth';
import { Button } from '../../components/ui/Button';
import { Badge, Card, EmptyState, Skeleton } from '../../components/ui/Primitives';

interface NotificationDTO {
  id: string;
  type: string;
  title: string;
  body: string;
  readAt: string | null;
  createdAt: string;
}

export function NotificationsPage() {
  const queryClient = useQueryClient();
  const { activeOrgId } = useAuthStore();

  const query = useQuery({
    queryKey: ['notifications', activeOrgId],
    queryFn: () => api.get<NotificationDTO[]>('/notifications'),
    enabled: Boolean(activeOrgId),
  });

  const markAllMutation = useMutation({
    mutationFn: () => api.post('/notifications/read-all'),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  return (
    <div className="space-y-5 max-w-3xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-display font-bold text-[#111827]">Notifications</h1>
          <p className="text-xs text-[#6B7280] mt-0.5">
            Real-time workflow alerts, pending AI approvals, and team notifications.
          </p>
        </div>
        <Button
          size="sm"
          variant="secondary"
          loading={markAllMutation.isPending}
          onClick={() => markAllMutation.mutate()}
        >
          <CheckCheck className="h-3.5 w-3.5" /> Mark All Read
        </Button>
      </div>

      <Card className="overflow-hidden">
        {query.isLoading ? (
          <div className="p-6 space-y-3">
            <Skeleton className="h-12 w-full" />
          </div>
        ) : !query.data?.length ? (
          <EmptyState
            icon={<Bell className="h-5 w-5" />}
            title="All caught up"
            description="Workflow alerts, high-priority lead notices, and approval requests will appear here."
          />
        ) : (
          <div className="divide-y divide-[#E5E7EB]">
            {query.data.map((n) => (
              <div
                key={n.id}
                className={`p-4 flex items-start justify-between gap-3 ${
                  n.readAt ? 'bg-white' : 'bg-[#EFF6FF]/40'
                }`}
              >
                <div>
                  <p className="text-sm font-semibold text-[#111827]">{n.title}</p>
                  <p className="text-xs text-[#4B5563] mt-0.5">{n.body}</p>
                  <p className="text-[10px] text-[#9CA3AF] mt-1">
                    {new Date(n.createdAt).toLocaleString()}
                  </p>
                </div>
                <Badge variant={n.readAt ? 'neutral' : 'brand'}>{n.type}</Badge>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
