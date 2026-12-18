import { useEffect, useState } from 'react';
import { Bell, Mail, Search, Send } from 'lucide-react';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { Modal } from '@/components/ui/Modal';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useToast } from '@/context/ToastContext';
import { eventsService } from '@/services/events';
import { notificationsService } from '@/services/notifications';
import type { NotificationItem, NotificationType, SecretSantaEvent } from '@/types';
import { formatDateTime } from '@/utils/cn';

const NOTIFICATION_TYPES: NotificationType[] = [
  'Registration Confirmation',
  'Event Invitation',
  'Assignment Ready',
  'Wishlist Reminder',
  'Event Reminder',
  'Dropout Alert',
  'Reassignment Update',
];

export function NotificationsPage() {
  const { showToast } = useToast();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [events, setEvents] = useState<SecretSantaEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [composeOpen, setComposeOpen] = useState(false);

  const [eventId, setEventId] = useState('');
  const [type, setType] = useState<NotificationType>('Wishlist Reminder');
  const [recipientEmail, setRecipientEmail] = useState('all-participants@northstar.io');
  const [recipientName, setRecipientName] = useState('Event Participants');
  const [subject, setSubject] = useState('Holiday Reminder: Complete Your Secret Santa Wishlist');
  const [message, setMessage] = useState(
    'Seasons greetings! Please add your gift ideas before the registration deadline.'
  );
  const [sending, setSending] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [notifs, evts] = await Promise.all([
        notificationsService.list('organizer'),
        eventsService.list(),
      ]);
      setNotifications(notifs);
      setEvents(evts);
      if (evts[0] && !eventId) setEventId(evts[0].id);
    } catch (err) {
      showToast({
        title: 'Failed to load notifications',
        description: err instanceof Error ? err.message : 'Unable to fetch notification history.',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      await notificationsService.send({
        eventId: eventId || events[0]?.id || '',
        type,
        recipientEmail,
        recipientName,
        subject,
        message,
      });
      showToast({
        title: 'Holiday notification sent',
        description: `Template "${type}" queued for ${recipientEmail}.`,
        variant: 'success',
      });
      setComposeOpen(false);
      await loadAll();
    } catch (err) {
      showToast({
        title: 'Failed to send notification',
        description: err instanceof Error ? err.message : 'Unable to send notification.',
        variant: 'error',
      });
    } finally {
      setSending(false);
    }
  };

  const filtered = notifications.filter((n) => {
    const matchesType = typeFilter === 'ALL' || n.type === typeFilter;
    const matchesSearch =
      n.subject.toLowerCase().includes(search.toLowerCase()) ||
      n.recipientEmail.toLowerCase().includes(search.toLowerCase()) ||
      n.recipientName.toLowerCase().includes(search.toLowerCase());
    return matchesType && matchesSearch;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-christmas-gold-light px-3 py-1 text-xs font-bold text-christmas-navy border border-christmas-gold/40">
            <Mail className="h-3.5 w-3.5 text-christmas-gold-dark" />
            Holiday Mailer Ready
          </span>
          <h1 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-christmas-navy">
            Notification Center
          </h1>
          <p className="text-sm text-christmas-navy/65 mt-1">
            Dispatch invitations, wishlist nudges, assignment alerts, and dropout reassignment updates.
          </p>
        </div>

        <button type="button" onClick={() => setComposeOpen(true)} className="btn-emerald self-start">
          <Send className="h-4 w-4" />
          Send Notification
        </button>
      </div>

      {/* Filters */}
      <div className="card-festive p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-christmas-navy/40" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by subject or recipient..."
            className="input-festive pl-9"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="input-festive sm:w-64"
        >
          <option value="ALL">All Notification Types</option>
          {NOTIFICATION_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : (
        <div className="card-festive overflow-hidden">
          <div className="border-b border-christmas-cream px-6 py-4 flex items-center gap-2">
            <Bell className="h-4 w-4 text-christmas-emerald" />
            <h2 className="font-display text-lg font-bold text-christmas-navy">
              Notification Dispatch History ({filtered.length})
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-christmas-cream/60 text-christmas-navy/70 uppercase">
                <tr>
                  <th className="px-5 py-3">Type</th>
                  <th className="px-5 py-3">Recipient</th>
                  <th className="px-5 py-3">Subject & Event</th>
                  <th className="px-5 py-3">Message ID</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Sent At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-christmas-cream">
                {filtered.map((n) => (
                  <tr key={n.id} className="hover:bg-christmas-cream/25">
                    <td className="px-5 py-3.5 font-semibold text-christmas-navy whitespace-nowrap">
                      {n.type}
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-christmas-navy">{n.recipientName}</p>
                      <p className="text-christmas-navy/60">{n.recipientEmail}</p>
                    </td>
                    <td className="px-5 py-3.5 max-w-sm">
                      <p className="font-semibold text-christmas-navy">{n.subject}</p>
                      <p className="text-christmas-navy/60 truncate">{n.eventName}</p>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-[11px] text-christmas-navy/65">
                      {n.sesMessageId}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={n.status} />
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap text-christmas-navy/65">
                      {formatDateTime(n.sentAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={composeOpen}
        onClose={() => setComposeOpen(false)}
        title="Send Holiday Notification"
        subtitle="Send an automated template notification without revealing assignment secrets."
      >
        <form onSubmit={handleSend} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-christmas-navy mb-1">Event</label>
              <select
                value={eventId}
                onChange={(e) => setEventId(e.target.value)}
                className="input-festive"
              >
                {events.map((evt) => (
                  <option key={evt.id} value={evt.id}>
                    {evt.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-christmas-navy mb-1">
                Notification Type
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as NotificationType)}
                className="input-festive"
              >
                {NOTIFICATION_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-christmas-navy mb-1">
                Recipient Name
              </label>
              <input
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                className="input-festive"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-christmas-navy mb-1">
                Recipient Email
              </label>
              <input
                type="email"
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
                className="input-festive"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-christmas-navy mb-1">Subject</label>
            <input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="input-festive"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-christmas-navy mb-1">Message</label>
            <textarea
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="input-festive"
              required
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setComposeOpen(false)} className="btn-outline">
              Cancel
            </button>
            <button type="submit" disabled={sending} className="btn-gold">
              <Send className="h-4 w-4" />
              {sending ? 'Sending...' : 'Send Notification'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
