import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Download,
  Edit3,
  MailPlus,
  Search,
  Ticket,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { Modal } from '@/components/ui/Modal';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { eventsService } from '@/services/events';
import { notificationsService } from '@/services/notifications';
import { participantsService } from '@/services/participants';
import type { Participant, SecretSantaEvent } from '@/types';
import { exportParticipantsToCsv } from '@/utils/csv';

const participantSchema = z.object({
  name: z.string().min(2, 'Name is required'),
  email: z.string().email('Valid email required'),
  department: z.string().min(2, 'Team or household is required'),
  registrationStatus: z.enum(['Invited', 'Registered', 'Withdrawn']),
});

type ParticipantFormValues = z.infer<typeof participantSchema>;

export function ParticipantsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [events, setEvents] = useState<SecretSantaEvent[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string>('');
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [regFilter, setRegFilter] = useState('ALL');
  const [wishFilter, setWishFilter] = useState('ALL');

  const [modalOpen, setModalOpen] = useState(false);
  const [joinModalOpen, setJoinModalOpen] = useState(false);
  const [joinCodeInput, setJoinCodeInput] = useState('SNOW-ENG-2026');
  const [editing, setEditing] = useState<Participant | null>(null);
  const [removeTarget, setRemoveTarget] = useState<Participant | null>(null);
  const [saving, setSaving] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ParticipantFormValues>({
    resolver: zodResolver(participantSchema),
    defaultValues: {
      name: '',
      email: '',
      department: 'Engineering',
      registrationStatus: 'Registered',
    },
  });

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

  const loadParticipants = async (eventId: string) => {
    if (!eventId) return;
    setLoading(true);
    try {
      const list = await participantsService.list(eventId);
      setParticipants(list);
    } catch (err) {
      showToast({
        title: 'Failed to load participants',
        description: err instanceof Error ? err.message : 'Unable to load participants.',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedEventId) loadParticipants(selectedEventId);
  }, [selectedEventId]);

  const selectedEvent = events.find((e) => e.id === selectedEventId);

  const openAddModal = () => {
    setEditing(null);
    reset({
      name: '',
      email: '',
      department: 'Engineering',
      registrationStatus: 'Registered',
    });
    setModalOpen(true);
  };

  const openEditModal = (p: Participant) => {
    setEditing(p);
    reset({
      name: p.name,
      email: p.email,
      department: p.department,
      registrationStatus: p.registrationStatus,
    });
    setModalOpen(true);
  };

  const onSubmit = async (values: ParticipantFormValues) => {
    if (!selectedEventId) return;
    setSaving(true);
    try {
      if (editing) {
        await participantsService.update(selectedEventId, editing.id, values);
        showToast({ title: 'Participant updated', description: values.name, variant: 'success' });
      } else {
        await participantsService.add(selectedEventId, values);
        showToast({
          title: 'Participant added',
          description: `${values.name} added to ${selectedEvent?.name}.`,
          variant: 'success',
        });
      }
      setModalOpen(false);
      await loadParticipants(selectedEventId);
    } catch (err) {
      showToast({
        title: 'Action failed',
        description: err instanceof Error ? err.message : 'Could not save participant.',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSendInvite = async (p: Participant) => {
    if (!selectedEvent) return;
    await notificationsService.send({
      eventId: selectedEvent.id,
      type: 'Event Invitation',
      recipientEmail: p.email,
      recipientName: p.name,
      subject: `You're invited to ${selectedEvent.name}`,
      message: `Join using invite code ${selectedEvent.inviteCode} before ${selectedEvent.registrationDeadline}.`,
    });
    showToast({
      title: 'Invitation email queued',
      description: `Sent to ${p.email}`,
      variant: 'success',
    });
  };

  const handleJoinByCode = async () => {
    if (!user || !joinCodeInput.trim()) return;
    setSaving(true);
    try {
      const joinedEvent = await participantsService.joinByCode(joinCodeInput, user);
      showToast({
        title: 'Joined event via code',
        description: `Joined "${joinedEvent.name}".`,
        variant: 'success',
      });
      setJoinModalOpen(false);
      setSelectedEventId(joinedEvent.id);
      await loadParticipants(joinedEvent.id);
    } catch (err) {
      showToast({
        title: 'Invalid code',
        description: err instanceof Error ? err.message : 'Failed to join.',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async () => {
    if (!removeTarget || !selectedEventId) return;
    setSaving(true);
    try {
      await participantsService.remove(selectedEventId, removeTarget.id);
      showToast({
        title: 'Participant removed',
        description: removeTarget.name,
        variant: 'info',
      });
      setRemoveTarget(null);
      await loadParticipants(selectedEventId);
    } finally {
      setSaving(false);
    }
  };

  const filtered = participants.filter((p) => {
    const matchesSearch =
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.email.toLowerCase().includes(search.toLowerCase()) ||
      p.department.toLowerCase().includes(search.toLowerCase());
    const matchesReg = regFilter === 'ALL' || p.registrationStatus === regFilter;
    const matchesWish = wishFilter === 'ALL' || p.wishlistStatus === wishFilter;
    return matchesSearch && matchesReg && matchesWish;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-christmas-navy">
            Participant Management
          </h1>
          <p className="text-sm text-christmas-navy/65 mt-1">
            Add, invite, search, and export participants across your Secret Santa events.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button type="button" onClick={() => setJoinModalOpen(true)} className="btn-outline">
            <Ticket className="h-4 w-4 text-christmas-gold-dark" />
            Join by Code
          </button>
          <button
            type="button"
            onClick={() =>
              exportParticipantsToCsv(filtered, selectedEvent?.name || 'gift-a-way-event')
            }
            disabled={filtered.length === 0}
            className="btn-outline"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>
          <button type="button" onClick={openAddModal} className="btn-emerald">
            <UserPlus className="h-4 w-4" />
            Add Participant
          </button>
        </div>
      </div>

      {/* Event Selector & Filters */}
      <div className="card-festive p-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider text-christmas-navy/60 mb-1">
            Active Event
          </label>
          <select
            value={selectedEventId}
            onChange={(e) => setSelectedEventId(e.target.value)}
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
          <label className="block text-[11px] font-bold uppercase tracking-wider text-christmas-navy/60 mb-1">
            Search
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-christmas-navy/40" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Name, email, or team..."
              className="input-festive pl-9"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider text-christmas-navy/60 mb-1">
            Registration Status
          </label>
          <select
            value={regFilter}
            onChange={(e) => setRegFilter(e.target.value)}
            className="input-festive"
          >
            <option value="ALL">All Statuses</option>
            <option value="Registered">Registered</option>
            <option value="Invited">Invited</option>
            <option value="Withdrawn">Withdrawn</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider text-christmas-navy/60 mb-1">
            Wishlist Status
          </label>
          <select
            value={wishFilter}
            onChange={(e) => setWishFilter(e.target.value)}
            className="input-festive"
          >
            <option value="ALL">All Wishlists</option>
            <option value="Completed">Completed</option>
            <option value="In Progress">In Progress</option>
            <option value="Not Started">Not Started</option>
          </select>
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No participants match your filters"
          description="Add a participant manually or invite guests using the event invite code."
          icon={Users}
          actionLabel="Add Participant"
          onAction={openAddModal}
        />
      ) : (
        <div className="card-festive overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-christmas-gold/20 bg-christmas-cream/60 text-xs font-bold uppercase tracking-wider text-christmas-navy/70">
                <tr>
                  <th className="px-5 py-3.5">Participant</th>
                  <th className="px-5 py-3.5">Team / Household</th>
                  <th className="px-5 py-3.5">Registration</th>
                  <th className="px-5 py-3.5">Wishlist</th>
                  <th className="px-5 py-3.5">Joined</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-christmas-cream">
                {filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-christmas-cream/25 transition-colors">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-christmas-navy">{p.name}</p>
                      <p className="text-xs text-christmas-navy/60">{p.email}</p>
                    </td>
                    <td className="px-5 py-3.5 text-xs font-medium text-christmas-navy/80">
                      {p.department}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={p.registrationStatus} />
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={p.wishlistStatus} />
                    </td>
                    <td className="px-5 py-3.5 text-xs text-christmas-navy/65">{p.joinedAt}</td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleSendInvite(p)}
                          title="Send invite / reminder email"
                          className="rounded-lg border border-christmas-navy/15 p-1.5 text-christmas-emerald hover:bg-christmas-emerald-light transition-colors"
                        >
                          <MailPlus className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(p)}
                          title="Edit participant"
                          className="rounded-lg border border-christmas-navy/15 p-1.5 text-christmas-navy hover:bg-christmas-cream transition-colors"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setRemoveTarget(p)}
                          title="Remove participant"
                          className="rounded-lg border border-christmas-red/20 p-1.5 text-christmas-red hover:bg-christmas-red-light transition-colors"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Participant Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Participant' : 'Add Participant'}
        subtitle={selectedEvent?.name}
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-christmas-navy mb-1">
              Full Name
            </label>
            <input {...register('name')} className="input-festive" placeholder="Elena Rostova" />
            {errors.name && <p className="mt-1 text-xs text-christmas-red">{errors.name.message}</p>}
          </div>

          <div>
            <label className="block text-xs font-semibold text-christmas-navy mb-1">
              Email Address
            </label>
            <input
              type="email"
              {...register('email')}
              className="input-festive"
              placeholder="elena@northstar.io"
            />
            {errors.email && (
              <p className="mt-1 text-xs text-christmas-red">{errors.email.message}</p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-christmas-navy mb-1">
                Team / Household
              </label>
              <input {...register('department')} className="input-festive" />
              {errors.department && (
                <p className="mt-1 text-xs text-christmas-red">{errors.department.message}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-christmas-navy mb-1">
                Registration Status
              </label>
              <select {...register('registrationStatus')} className="input-festive">
                <option value="Registered">Registered</option>
                <option value="Invited">Invited</option>
                <option value="Withdrawn">Withdrawn</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-outline">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-emerald">
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Participant'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Join by Invite Code Modal */}
      <Modal
        open={joinModalOpen}
        onClose={() => setJoinModalOpen(false)}
        title="Join Event with Invite Code"
        subtitle="Test joining an event as your current user via unique event code."
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-christmas-navy mb-1">
              Event Invitation Code
            </label>
            <input
              value={joinCodeInput}
              onChange={(e) => setJoinCodeInput(e.target.value)}
              className="input-festive font-mono uppercase"
              placeholder="SNOW-ENG-2026"
            />
          </div>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setJoinModalOpen(false)} className="btn-outline">
              Cancel
            </button>
            <button type="button" onClick={handleJoinByCode} disabled={saving} className="btn-gold">
              {saving ? 'Joining...' : 'Join Event'}
            </button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        onConfirm={handleRemove}
        title="Remove Participant"
        description={`Remove ${removeTarget?.name} from ${selectedEvent?.name}? If matching has already occurred, use the Dropout Manager to safely repair assignments.`}
        confirmLabel="Remove"
        isLoading={saving}
      />
    </div>
  );
}
