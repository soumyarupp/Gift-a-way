import { useEffect, useState } from 'react';
import { Bell, Check, Mail } from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useAuth } from '@/context/AuthContext';
import { notificationsService } from '@/services/notifications';
import type { NotificationItem } from '@/types';
import { formatDateTime } from '@/utils/cn';

export function ParticipantNotificationsPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadNotifications = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const data = await notificationsService.list('participant', user.email);
      setItems(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, [user]);

  const handleMarkRead = async (id: string) => {
    await notificationsService.markRead(id);
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-christmas-navy">
          My Holiday Notifications
        </h1>
        <p className="text-sm text-christmas-navy/65 mt-1">
          Event announcements, assignment alerts, wishlist reminders, and reassignment notices.
        </p>
      </div>

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : items.length === 0 ? (
        <EmptyState
          title="You’re all caught up"
          description="No new Secret Santa alerts or reminders right now."
          icon={Bell}
        />
      ) : (
        <div className="space-y-3">
          {items.map((n) => (
            <div
              key={n.id}
              className={`card-festive p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4 ${
                !n.read ? 'border-l-4 border-l-christmas-red bg-white' : 'bg-christmas-snow/80'
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-christmas-emerald">
                    <Mail className="h-3.5 w-3.5" />
                    {n.type}
                  </span>
                  <StatusBadge status={n.status} />
                  {!n.read && (
                    <span className="rounded-full bg-christmas-red px-2 py-0.5 text-[10px] font-bold text-white">
                      NEW
                    </span>
                  )}
                </div>
                <h2 className="font-display text-lg font-bold text-christmas-navy">{n.subject}</h2>
                <p className="text-sm text-christmas-navy/75">{n.message}</p>
                <p className="text-[11px] text-christmas-navy/50">
                  {n.eventName} · {formatDateTime(n.sentAt)}
                </p>
              </div>

              {!n.read && (
                <button
                  type="button"
                  onClick={() => handleMarkRead(n.id)}
                  className="btn-outline px-3 py-1.5 text-xs shrink-0 self-start"
                >
                  <Check className="h-3.5 w-3.5 text-christmas-emerald" />
                  Mark Read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
