import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Archive,
  Calendar,
  Check,
  Copy,
  Edit3,
  Gift,
  MapPin,
  Plus,
  Search,
  Trash2,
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
import type { EventStatus, SecretSantaEvent } from '@/types';
import { formatCurrency, formatDate } from '@/utils/cn';

const eventSchema = z
  .object({
    name: z.string().min(3, 'Event name must be at least 3 characters'),
    description: z.string().min(10, 'Provide a helpful description (min 10 chars)'),
    eventDate: z.string().min(1, 'Exchange date is required'),
    registrationDeadline: z.string().min(1, 'Registration deadline is required'),
    minBudget: z.coerce.number().min(1, 'Minimum budget must be at least $1'),
    maxBudget: z.coerce.number().min(1, 'Maximum budget must be at least $1'),
    participantLimit: z.coerce.number().min(2, 'At least 2 participants required').max(500),
    location: z.string().min(2, 'Location is required'),
    status: z.enum([
      'Draft',
      'Registration Open',
      'Matching Complete',
      'Active',
      'Completed',
      'Archived',
    ]),
  })
  .refine((data) => data.maxBudget >= data.minBudget, {
    message: 'Maximum budget must be greater than or equal to minimum budget',
    path: ['maxBudget'],
  });

type EventFormValues = z.infer<typeof eventSchema>;

export function EventsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [events, setEvents] = useState<SecretSantaEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardStep, setWizardStep] = useState<1 | 2>(1);
  const [editingEvent, setEditingEvent] = useState<SecretSantaEvent | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SecretSantaEvent | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    trigger,
    formState: { errors },
  } = useForm<EventFormValues>({
    resolver: zodResolver(eventSchema),
    defaultValues: {
      name: '',
      description: '',
      eventDate: '2026-12-24',
      registrationDeadline: '2026-12-20',
      minBudget: 25,
      maxBudget: 60,
      participantLimit: 25,
      location: 'Main Lounge & Remote',
      status: 'Registration Open',
    },
  });

  const loadEvents = async () => {
    setLoading(true);
    try {
      const data = await eventsService.list();
      setEvents(data);
    } catch (err) {
      showToast({
        title: 'Failed to load events',
        description: err instanceof Error ? err.message : 'Unable to load events.',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvents();
  }, []);

  useEffect(() => {
    if (searchParams.get('create') === '1') {
      openCreateModal();
      setSearchParams({});
    }
  }, [searchParams, setSearchParams]);

  const openCreateModal = () => {
    setEditingEvent(null);
    setWizardStep(1);
    reset({
      name: '',
      description: '',
      eventDate: '2026-12-24',
      registrationDeadline: '2026-12-20',
      minBudget: 25,
      maxBudget: 60,
      participantLimit: 25,
      location: 'NorthStar Atrium & Remote',
      status: 'Registration Open',
    });
    setWizardOpen(true);
  };

  const openEditModal = (evt: SecretSantaEvent) => {
    setEditingEvent(evt);
    setWizardStep(1);
    reset({
      name: evt.name,
      description: evt.description,
      eventDate: evt.eventDate,
      registrationDeadline: evt.registrationDeadline,
      minBudget: evt.minBudget,
      maxBudget: evt.maxBudget,
      participantLimit: evt.participantLimit,
      location: evt.location,
      status: evt.status,
    });
    setWizardOpen(true);
  };

  const handleNextStep = async () => {
    const valid = await trigger(['name', 'description', 'location', 'status']);
    if (valid) setWizardStep(2);
  };

  const onSubmit = async (values: EventFormValues) => {
    setSaving(true);
    try {
      if (editingEvent) {
        await eventsService.update(editingEvent.id, values);
        showToast({
          title: 'Event updated',
          description: `"${values.name}" changes saved.`,
          variant: 'success',
        });
      } else {
        await eventsService.create(values, user?.id || 'usr-org-1');
        showToast({
          title: 'Event created!',
          description: `"${values.name}" is ready for invitations.`,
          variant: 'success',
        });
      }
      setWizardOpen(false);
      await loadEvents();
    } catch (err) {
      showToast({
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Unable to save event.',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleCopyInvite = async (evt: SecretSantaEvent) => {
    const url = `${window.location.origin}/register?code=${evt.inviteCode}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(evt.id);
      showToast({
        title: 'Invitation link copied',
        description: `Code ${evt.inviteCode} copied to clipboard.`,
        variant: 'success',
      });
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      showToast({
        title: 'Invite Code Ready',
        description: `Share code: ${evt.inviteCode}`,
        variant: 'info',
      });
    }
  };

  const handleArchive = async (evt: SecretSantaEvent) => {
    try {
      await eventsService.update(evt.id, { status: 'Archived' });
      showToast({ title: 'Event archived', description: evt.name, variant: 'info' });
      await loadEvents();
    } catch (err) {
      showToast({
        title: 'Archive failed',
        description: err instanceof Error ? err.message : 'Unable to archive event.',
        variant: 'error',
      });
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await eventsService.remove(deleteTarget.id);
      showToast({ title: 'Event deleted', description: deleteTarget.name, variant: 'info' });
      setDeleteTarget(null);
      await loadEvents();
    } catch (err) {
      showToast({
        title: 'Delete failed',
        description: err instanceof Error ? err.message : 'Unable to delete event.',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const filtered = events.filter((e) => {
    const matchesSearch =
      e.name.toLowerCase().includes(search.toLowerCase()) ||
      e.inviteCode.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === 'ALL' || e.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-christmas-navy">
            Event Management
          </h1>
          <p className="text-sm text-christmas-navy/65 mt-1">
            Create holiday exchanges, configure budgets, and share secure invitation links.
          </p>
        </div>
        <button type="button" onClick={openCreateModal} className="btn-emerald self-start">
          <Plus className="h-4 w-4" />
          New Holiday Event
        </button>
      </div>

      {/* Filters */}
      <div className="card-festive p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-christmas-navy/40" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by event name or invite code..."
            className="input-festive pl-10"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="input-festive sm:w-52"
          aria-label="Filter events by status"
        >
          <option value="ALL">All Statuses</option>
          {(
            [
              'Draft',
              'Registration Open',
              'Matching Complete',
              'Active',
              'Completed',
              'Archived',
            ] as EventStatus[]
          ).map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No matching events found"
          description="Create a new Secret Santa event or adjust your status filter."
          icon={Gift}
          actionLabel="Create Event"
          onAction={openCreateModal}
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {filtered.map((evt) => (
            <div key={evt.id} className="card-festive-hover flex flex-col justify-between p-6">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <StatusBadge status={evt.status} />
                    <h2 className="mt-2.5 font-display text-xl font-bold text-christmas-navy">
                      {evt.name}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyInvite(evt)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-christmas-gold/45 bg-christmas-gold-light px-3 py-1.5 font-mono text-xs font-semibold text-christmas-navy hover:bg-christmas-gold/25 transition-colors"
                    title="Copy invitation link"
                  >
                    {copiedId === evt.id ? (
                      <Check className="h-3.5 w-3.5 text-christmas-emerald" />
                    ) : (
                      <Copy className="h-3.5 w-3.5 text-christmas-gold-dark" />
                    )}
                    {evt.inviteCode}
                  </button>
                </div>

                <p className="mt-2.5 text-sm text-christmas-navy/70 line-clamp-2">
                  {evt.description}
                </p>

                <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-christmas-cream/55 p-3.5 text-xs">
                  <div className="flex items-center gap-2 text-christmas-navy/80">
                    <Calendar className="h-4 w-4 text-christmas-red shrink-0" />
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-christmas-navy/55">
                        Exchange Date
                      </p>
                      <p className="font-semibold">{formatDate(evt.eventDate)}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-christmas-navy/80">
                    <Gift className="h-4 w-4 text-christmas-emerald shrink-0" />
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-christmas-navy/55">
                        Gift Budget
                      </p>
                      <p className="font-semibold">
                        {formatCurrency(evt.minBudget)} – {formatCurrency(evt.maxBudget)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-christmas-navy/80">
                    <Users className="h-4 w-4 text-christmas-gold-dark shrink-0" />
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-christmas-navy/55">
                        Participants
                      </p>
                      <p className="font-semibold">
                        {evt.participantCount} / {evt.participantLimit}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-christmas-navy/80">
                    <MapPin className="h-4 w-4 text-christmas-navy/60 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[10px] uppercase tracking-wider text-christmas-navy/55">
                        Location
                      </p>
                      <p className="font-semibold truncate">{evt.location}</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-christmas-cream pt-4">
                <button
                  type="button"
                  onClick={() => handleCopyInvite(evt)}
                  className="text-xs font-semibold text-christmas-emerald hover:underline inline-flex items-center gap-1"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Copy Invite Link
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEditModal(evt)}
                    className="btn-outline px-3 py-1.5 text-xs"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit
                  </button>
                  {evt.status !== 'Archived' && (
                    <button
                      type="button"
                      onClick={() => handleArchive(evt)}
                      className="btn-outline px-3 py-1.5 text-xs"
                      title="Archive event"
                    >
                      <Archive className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(evt)}
                    className="rounded-xl border border-christmas-red/25 px-3 py-1.5 text-xs font-semibold text-christmas-red hover:bg-christmas-red-light transition-colors"
                    title="Delete event"
                    aria-label={`Delete ${evt.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Event Creation / Edit Wizard Modal */}
      <Modal
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        title={editingEvent ? 'Edit Holiday Event' : 'Create Secret Santa Event'}
        subtitle={`Step ${wizardStep} of 2 · ${wizardStep === 1 ? 'Event Details & Status' : 'Schedule, Budget & Capacity'}`}
      >
        {/* Wizard step bar */}
        <div className="mb-5 flex gap-2">
          <div className="h-1.5 flex-1 rounded-full bg-christmas-emerald" />
          <div
            className={`h-1.5 flex-1 rounded-full transition-colors ${
              wizardStep === 2 ? 'bg-christmas-emerald' : 'bg-christmas-cream'
            }`}
          />
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {wizardStep === 1 ? (
            <>
              <div>
                <label className="block text-xs font-semibold text-christmas-navy mb-1">
                  Event Name
                </label>
                <input
                  {...register('name')}
                  className="input-festive"
                  placeholder="NorthStar Winter Gift Exchange 2026"
                />
                {errors.name && (
                  <p className="mt-1 text-xs text-christmas-red">{errors.name.message}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-christmas-navy mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  {...register('description')}
                  className="input-festive"
                  placeholder="Share celebration details, gift themes, and meetup notes..."
                />
                {errors.description && (
                  <p className="mt-1 text-xs text-christmas-red">{errors.description.message}</p>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-christmas-navy mb-1">
                    Location / Format
                  </label>
                  <input
                    {...register('location')}
                    className="input-festive"
                    placeholder="Studio Lounge & Remote"
                  />
                  {errors.location && (
                    <p className="mt-1 text-xs text-christmas-red">{errors.location.message}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-christmas-navy mb-1">
                    Event Status
                  </label>
                  <select {...register('status')} className="input-festive">
                    <option value="Draft">Draft</option>
                    <option value="Registration Open">Registration Open</option>
                    <option value="Matching Complete">Matching Complete</option>
                    <option value="Active">Active</option>
                    <option value="Completed">Completed</option>
                    <option value="Archived">Archived</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setWizardOpen(false)} className="btn-outline">
                  Cancel
                </button>
                <button type="button" onClick={handleNextStep} className="btn-emerald">
                  Continue to Budget & Dates
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-christmas-navy mb-1">
                    Registration Deadline
                  </label>
                  <input type="date" {...register('registrationDeadline')} className="input-festive" />
                  {errors.registrationDeadline && (
                    <p className="mt-1 text-xs text-christmas-red">
                      {errors.registrationDeadline.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-christmas-navy mb-1">
                    Exchange Event Date
                  </label>
                  <input type="date" {...register('eventDate')} className="input-festive" />
                  {errors.eventDate && (
                    <p className="mt-1 text-xs text-christmas-red">{errors.eventDate.message}</p>
                  )}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-christmas-navy mb-1">
                    Min Budget ($)
                  </label>
                  <input type="number" {...register('minBudget')} className="input-festive" />
                  {errors.minBudget && (
                    <p className="mt-1 text-xs text-christmas-red">{errors.minBudget.message}</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-christmas-navy mb-1">
                    Max Budget ($)
                  </label>
                  <input type="number" {...register('maxBudget')} className="input-festive" />
                  {errors.maxBudget && (
                    <p className="mt-1 text-xs text-christmas-red">{errors.maxBudget.message}</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-christmas-navy mb-1">
                    Participant Limit
                  </label>
                  <input type="number" {...register('participantLimit')} className="input-festive" />
                  {errors.participantLimit && (
                    <p className="mt-1 text-xs text-christmas-red">
                      {errors.participantLimit.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex justify-between gap-3 pt-2">
                <button type="button" onClick={() => setWizardStep(1)} className="btn-outline">
                  Back
                </button>
                <button type="submit" disabled={saving} className="btn-gold">
                  {saving ? 'Saving...' : editingEvent ? 'Save Changes' : 'Launch Holiday Event'}
                </button>
              </div>
            </>
          )}
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Secret Santa Event"
        description={`Are you sure you want to permanently delete "${deleteTarget?.name}"? All participants and restriction rules for this event will be removed.`}
        confirmLabel="Delete Event"
        isLoading={saving}
      />
    </div>
  );
}
