import { useEffect, useState } from 'react';
import { Bell, CheckCircle2, Eye, Gift, Lock, Search } from 'lucide-react';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { Modal } from '@/components/ui/Modal';
import { StatCard } from '@/components/ui/StatCard';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useToast } from '@/context/ToastContext';
import { eventsService } from '@/services/events';
import { notificationsService } from '@/services/notifications';
import { wishlistsService } from '@/services/wishlists';
import type { ParticipantWishlistSummary, SecretSantaEvent } from '@/types';

export function OrganizerWishlistsPage() {
  const { showToast } = useToast();
  const [events, setEvents] = useState<SecretSantaEvent[]>([]);
  const [selectedEventId, setSelectedEventId] = useState('');
  const [wishlists, setWishlists] = useState<ParticipantWishlistSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [privateViewMode, setPrivateViewMode] = useState(true);
  const [inspectTarget, setInspectTarget] = useState<ParticipantWishlistSummary | null>(null);

  useEffect(() => {
    eventsService
      .list()
      .then((evts) => {
        setEvents(evts);
        if (evts[0]) setSelectedEventId(evts[0].id);
        else setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!selectedEventId) return;
    setLoading(true);
    wishlistsService
      .listForOrganizer(selectedEventId)
      .then(setWishlists)
      .catch(() => setWishlists([]))
      .finally(() => setLoading(false));
  }, [selectedEventId]);

  const completedCount = wishlists.filter((w) => w.status === 'Completed').length;
  const incompleteList = wishlists.filter((w) => w.status !== 'Completed');
  const completionPct = wishlists.length ? Math.round((completedCount / wishlists.length) * 100) : 0;

  const filtered = wishlists.filter((w) => {
    const matchesSearch =
      w.participantName.toLowerCase().includes(search.toLowerCase()) ||
      w.department.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === 'ALL' || w.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const handleSendReminder = async (w: ParticipantWishlistSummary) => {
    const evt = events.find((e) => e.id === selectedEventId);
    await notificationsService.send({
      eventId: selectedEventId,
      type: 'Wishlist Reminder',
      recipientEmail: w.participantEmail,
      recipientName: w.participantName,
      subject: `Wishlist Reminder for ${evt?.name || 'Secret Santa'}`,
      message: 'Please add at least 2 gift ideas so your Secret Santa can pick something thoughtful!',
    });
    showToast({
      title: 'Wishlist reminder sent',
      description: `Notified ${w.participantName}`,
      variant: 'success',
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-christmas-navy">
            Wishlist Monitoring
          </h1>
          <p className="text-sm text-christmas-navy/65 mt-1">
            Track wishlist readiness and send friendly reminders while preserving recipient-only privacy controls.
          </p>
        </div>

        <select
          value={selectedEventId}
          onChange={(e) => setSelectedEventId(e.target.value)}
          className="input-festive sm:w-72"
          aria-label="Select event"
        >
          {events.map((evt) => (
            <option key={evt.id} value={evt.id}>
              {evt.name}
            </option>
          ))}
        </select>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          title="Completion Rate"
          value={`${completionPct}%`}
          subtitle={`${completedCount} of ${wishlists.length} completed`}
          icon={CheckCircle2}
          accent="emerald"
        />
        <StatCard
          title="Needs Reminder"
          value={incompleteList.length}
          subtitle="In Progress or Not Started"
          icon={Bell}
          accent="crimson"
        />
        <StatCard
          title="Privacy Access Mode"
          value={privateViewMode ? 'Masked' : 'Preferences'}
          subtitle="Toggle organizer item visibility"
          icon={Lock}
          accent="gold"
        />
      </div>

      {/* Filters & Privacy Toggle */}
      <div className="card-festive p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-1 flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-christmas-navy/40" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search participant or team..."
              className="input-festive pl-9"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input-festive sm:w-48"
          >
            <option value="ALL">All Statuses</option>
            <option value="Completed">Completed</option>
            <option value="In Progress">In Progress</option>
            <option value="Not Started">Not Started</option>
          </select>
        </div>

        <label className="inline-flex items-center gap-2 rounded-xl border border-christmas-gold/35 bg-christmas-gold-light/60 px-3.5 py-2 text-xs font-semibold text-christmas-navy cursor-pointer">
          <input
            type="checkbox"
            checked={privateViewMode}
            onChange={(e) => setPrivateViewMode(e.target.checked)}
            className="h-4 w-4 rounded text-christmas-emerald"
          />
          Private Wishlist Access Control (Mask Item Details)
        </label>
      </div>

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : (
        <div className="card-festive overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-christmas-gold/20 bg-christmas-cream/60 text-xs font-bold uppercase text-christmas-navy/70">
                <tr>
                  <th className="px-5 py-3.5">Participant</th>
                  <th className="px-5 py-3.5">Submission Status</th>
                  <th className="px-5 py-3.5">Items</th>
                  <th className="px-5 py-3.5">Gift Preferences</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-christmas-cream">
                {filtered.map((w) => (
                  <tr key={w.participantId} className="hover:bg-christmas-cream/25">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-christmas-navy">{w.participantName}</p>
                      <p className="text-xs text-christmas-navy/60">{w.department}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={w.status} />
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs">{w.itemCount} items</td>
                    <td className="px-5 py-3.5 text-xs text-christmas-navy/75 max-w-xs">
                      {privateViewMode ? (
                        <span className="inline-flex items-center gap-1 text-christmas-navy/55 italic">
                          <Lock className="h-3.5 w-3.5" />
                          Accessible only to assigned Secret Santa
                        </span>
                      ) : (
                        w.preferencesNote || 'No preferences note provided yet.'
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        {!privateViewMode && (
                          <button
                            type="button"
                            onClick={() => setInspectTarget(w)}
                            className="btn-outline px-2.5 py-1.5 text-xs"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View
                          </button>
                        )}
                        {w.status !== 'Completed' && (
                          <button
                            type="button"
                            onClick={() => handleSendReminder(w)}
                            className="btn-gold px-3 py-1.5 text-xs"
                          >
                            <Bell className="h-3.5 w-3.5" />
                            Remind
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={Boolean(inspectTarget)}
        onClose={() => setInspectTarget(null)}
        title={`${inspectTarget?.participantName}'s Wishlist`}
        subtitle="Organizer preview (pairings remain confidential)"
      >
        <div className="space-y-3">
          {inspectTarget?.items.length === 0 ? (
            <p className="text-sm text-christmas-navy/70">No wishlist items added yet.</p>
          ) : (
            inspectTarget?.items.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-christmas-gold/30 bg-christmas-snow p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-christmas-navy flex items-center gap-1.5">
                    <Gift className="h-4 w-4 text-christmas-red" />
                    {item.title}
                  </p>
                  <span className="font-mono text-xs font-bold text-christmas-emerald">
                    ~${item.estimatedPrice}
                  </span>
                </div>
                <p className="mt-1 text-xs text-christmas-navy/70">{item.description}</p>
              </div>
            ))
          )}
        </div>
      </Modal>
    </div>
  );
}
