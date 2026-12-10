import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, Clock, Plus, XCircle } from 'lucide-react';
import { api, ApiClientError } from '../../lib/api';
import { useAuthStore } from '../../store/auth';
import { useToastStore } from '../../store/toast';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge, Card, EmptyState, Skeleton } from '../../components/ui/Primitives';

interface MeetingDTO {
  id: string;
  title: string;
  startTime: string;
  endTime: string;
  timezone: string;
  status: string;
  meetingUrl: string | null;
  externalEventId: string | null;
}

export function MeetingsPage() {
  const queryClient = useQueryClient();
  const { activeOrgId, activeWorkspaceId } = useAuthStore();
  const pushToast = useToastStore((s) => s.push);

  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [title, setTitle] = useState('');
  const [selectedSlot, setSelectedSlot] = useState<{ start: string; end: string } | null>(null);

  const meetingsQuery = useQuery({
    queryKey: ['meetings', activeOrgId, activeWorkspaceId],
    queryFn: () => api.get<MeetingDTO[]>('/meetings'),
    enabled: Boolean(activeOrgId),
  });

  const availQuery = useQuery({
    queryKey: ['meetings-availability', activeOrgId, activeWorkspaceId, date],
    queryFn: () =>
      api.get<{ date: string; slots: Array<{ start: string; end: string; available: boolean }> }>(
        `/meetings/availability?date=${date}`
      ),
    enabled: Boolean(activeOrgId),
  });

  const bookMutation = useMutation({
    mutationFn: () =>
      api.post('/meetings', {
        title,
        startTime: selectedSlot!.start,
        endTime: selectedSlot!.end,
        timezone: 'UTC',
      }),
    onSuccess: () => {
      setTitle('');
      setSelectedSlot(null);
      queryClient.invalidateQueries({ queryKey: ['meetings'] });
      queryClient.invalidateQueries({ queryKey: ['meetings-availability'] });
      pushToast({
        title: 'Meeting proposed',
        description: 'Connect Google/Microsoft Calendar in Integrations for automatic provider confirmation.',
        variant: 'success',
      });
    },
    onError: (err) =>
      pushToast({
        title: 'Booking failed',
        description: err instanceof ApiClientError ? err.message : 'Slot unavailable',
        variant: 'error',
      }),
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => api.post(`/meetings/${id}/cancel`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['meetings'] });
      queryClient.invalidateQueries({ queryKey: ['meetings-availability'] });
      pushToast({ title: 'Meeting cancelled', variant: 'default' });
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-display font-bold text-[#111827]">Meetings & Calendar</h1>
        <p className="text-xs text-[#6B7280] mt-0.5">
          Check non-overlapping availability and manage sales demos. Meetings are marked Confirmed
          only after calendar provider confirmation.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-5 p-5 space-y-4 h-fit">
          <h2 className="text-sm font-semibold text-[#111827] flex items-center gap-2">
            <Clock className="h-4 w-4" /> Check Availability & Book
          </h2>
          <Input
            label="Date (UTC)"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
          <div className="grid grid-cols-3 gap-2 max-h-48 overflow-y-auto">
            {availQuery.data?.slots.map((slot) => {
              const isPicked = selectedSlot?.start === slot.start;
              return (
                <button
                  key={slot.start}
                  disabled={!slot.available}
                  onClick={() => setSelectedSlot({ start: slot.start, end: slot.end })}
                  className={`py-1.5 px-2 rounded-md text-xs font-mono border transition-colors ${
                    !slot.available
                      ? 'bg-[#F3F4F6] text-[#9CA3AF] border-[#E5E7EB] line-through cursor-not-allowed'
                      : isPicked
                        ? 'bg-[#111827] text-white border-[#111827]'
                        : 'bg-white text-[#111827] border-[#E5E7EB] hover:border-[#111827]'
                  }`}
                >
                  {slot.start.slice(11, 16)}
                </button>
              );
            })}
          </div>
          <Input
            label="Meeting Title"
            placeholder="Neqtra AI Discovery Demo"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <Button
            loading={bookMutation.isPending}
            disabled={!title.trim() || !selectedSlot}
            onClick={() => bookMutation.mutate()}
            className="w-full"
          >
            <Plus className="h-3.5 w-3.5" /> Schedule Meeting
          </Button>
        </Card>

        <Card className="lg:col-span-7 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#111827]">Scheduled Meetings</h2>
            <Badge variant="neutral">{meetingsQuery.data?.length ?? 0} total</Badge>
          </div>
          {meetingsQuery.isLoading ? (
            <Skeleton className="h-24 w-full" />
          ) : !meetingsQuery.data?.length ? (
            <EmptyState
              icon={<Calendar className="h-5 w-5" />}
              title="No meetings scheduled"
              description="Select an available slot on the left to schedule a meeting."
            />
          ) : (
            <div className="divide-y divide-[#E5E7EB] border border-[#E5E7EB] rounded-lg">
              {meetingsQuery.data.map((m) => (
                <div key={m.id} className="p-3.5 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-[#111827]">{m.title}</p>
                    <p className="text-[11px] text-[#6B7280] font-mono">
                      {new Date(m.startTime).toUTCString()} ({m.timezone})
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={
                        m.status === 'CONFIRMED'
                          ? 'success'
                          : m.status === 'CANCELLED'
                            ? 'danger'
                            : 'warning'
                      }
                    >
                      {m.status}
                    </Badge>
                    {m.status !== 'CANCELLED' && (
                      <button
                        onClick={() => cancelMutation.mutate(m.id)}
                        className="p-1 text-[#9CA3AF] hover:text-[#DC2626]"
                        aria-label="Cancel meeting"
                      >
                        <XCircle className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
