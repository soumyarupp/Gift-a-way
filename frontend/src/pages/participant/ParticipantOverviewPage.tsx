import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, CalendarPlus, Clock, Gift, HeartHandshake, Sparkles, Ticket } from 'lucide-react';
import {
  SnowfallOverlay,
  WrappedGiftIllustration,
} from '@/components/christmas/ChristmasIllustrations';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { Modal } from '@/components/ui/Modal';
import { StatCard } from '@/components/ui/StatCard';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { matchingService } from '@/services/matching';
import { participantsService } from '@/services/participants';
import { wishlistsService } from '@/services/wishlists';
import type { MyAssignmentResponse, ParticipantWishlistSummary, SecretSantaEvent } from '@/types';
import { formatCurrency, formatDate, getCountdownParts } from '@/utils/cn';

export function ParticipantOverviewPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [events, setEvents] = useState<SecretSantaEvent[]>([]);
  const [selectedEventId, setSelectedEventId] = useState('');
  const [assignment, setAssignment] = useState<MyAssignmentResponse | null>(null);
  const [wishlist, setWishlist] = useState<ParticipantWishlistSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [joinOpen, setJoinOpen] = useState(false);
  const [inviteCode, setInviteCode] = useState('');
  const [joining, setJoining] = useState(false);
  const [nowTick, setNowTick] = useState(0);

  const loadEvents = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const myEvents = await participantsService.getMyEvents(user.email);
      setEvents(myEvents);
      if (myEvents[0] && !selectedEventId) {
        setSelectedEventId(myEvents[0].id);
      }
    } catch (err) {
      showToast({
        title: 'Failed to load events',
        description: err instanceof Error ? err.message : 'Unable to fetch your events.',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvents();
  }, [user]);

  useEffect(() => {
    if (!user || !selectedEventId) return;
    Promise.all([
      matchingService.getMyAssignment(user.email, selectedEventId),
      wishlistsService.getMine(user.email, selectedEventId),
    ])
      .then(([assign, wish]) => {
        setAssignment(assign);
        setWishlist(wish);
      })
      .catch((err) => {
        showToast({
          title: 'Failed to load event details',
          description: err instanceof Error ? err.message : 'Please refresh the page.',
          variant: 'error',
        });
      });
  }, [user, selectedEventId]);

  useEffect(() => {
    const id = window.setInterval(() => setNowTick((t) => t + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  const currentEvent = events.find((e) => e.id === selectedEventId) || events[0];
  void nowTick;
  const countdown = getCountdownParts(currentEvent?.eventDate || '2026-12-25');

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !inviteCode.trim()) return;
    setJoining(true);
    try {
      const evt = await participantsService.joinByCode(inviteCode, user);
      showToast({
        title: `Joined ${evt.name}!`,
        description: 'Add your wishlist items so your Secret Santa is ready.',
        variant: 'success',
      });
      setJoinOpen(false);
      setInviteCode('');
      await loadEvents();
      setSelectedEventId(evt.id);
    } catch (err) {
      showToast({
        title: 'Could not join event',
        description: err instanceof Error ? err.message : 'Check your invite code.',
        variant: 'error',
      });
    } finally {
      setJoining(false);
    }
  };

  if (loading) {
    return <LoadingSkeleton rows={5} />;
  }

  return (
    <div className="space-y-6">
      {/* Festive Greeting Banner */}
      <div className="relative overflow-hidden rounded-3xl border border-christmas-gold/35 bg-festive-gradient p-6 sm:p-8 text-christmas-snow shadow-festive">
        <SnowfallOverlay count={12} />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-3 max-w-xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-christmas-gold/40 bg-white/10 px-3 py-1 text-xs font-semibold text-christmas-gold">
              <Sparkles className="h-3.5 w-3.5" />
              Season’s Greetings
            </span>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
              Merry Christmas, {user?.name}!
            </h1>
            <p className="text-sm text-christmas-snow/85">
              Unwrap your Secret Santa match, curate a thoughtful wishlist, and track your holiday gift from purchase to delivery.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link to="/participant/assignment" className="btn-gold">
                <Gift className="h-4 w-4" />
                {assignment?.matchingReady ? 'Reveal My Secret Santa' : 'Check Match Status'}
              </Link>
              <button
                type="button"
                onClick={() => setJoinOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl border border-christmas-gold/45 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/20 transition-colors"
              >
                <Ticket className="h-4 w-4 text-christmas-gold" />
                Join Event with Code
              </button>
              <Link
                to="/organizer/events?create=1"
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/20 transition-colors"
              >
                <CalendarPlus className="h-4 w-4 text-christmas-gold" />
                Organize an Event
              </Link>
            </div>
          </div>

          <div className="flex items-center gap-5">
            <WrappedGiftIllustration className="h-32 w-32 sm:h-36 sm:w-36 animate-float-gentle shrink-0" />
          </div>
        </div>
      </div>

      {/* Event Switcher & Festive Countdown */}
      {currentEvent && (
        <div className="card-festive p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-christmas-emerald">
              Selected Holiday Exchange
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={selectedEventId}
                onChange={(e) => setSelectedEventId(e.target.value)}
                className="input-festive w-auto min-w-[260px] font-semibold"
              >
                {events.map((evt) => (
                  <option key={evt.id} value={evt.id}>
                    {evt.name}
                  </option>
                ))}
              </select>
              <StatusBadge status={currentEvent.status} />
            </div>
            <p className="text-xs text-christmas-navy/65">
              Exchange Date: <span className="font-semibold">{formatDate(currentEvent.eventDate)}</span> ·{' '}
              {currentEvent.location}
            </p>
          </div>

          {/* Festive Countdown Tiles */}
          <div className="flex items-center gap-2.5">
            <Clock className="h-5 w-5 text-christmas-red hidden sm:block mr-1" />
            {[
              { label: 'Days', val: countdown.days },
              { label: 'Hrs', val: countdown.hours },
              { label: 'Min', val: countdown.minutes },
              { label: 'Sec', val: countdown.seconds },
            ].map((unit) => (
              <div
                key={unit.label}
                className="flex min-w-[58px] flex-col items-center rounded-2xl border border-christmas-gold/35 bg-christmas-cream/65 px-3 py-2"
              >
                <span className="font-display text-xl font-bold text-christmas-navy">
                  {String(unit.val).padStart(2, '0')}
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-christmas-navy/60">
                  {unit.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Joined Events"
          value={events.length}
          subtitle="Active holiday exchanges"
          icon={Calendar}
          accent="emerald"
        />
        <StatCard
          title="Gift Budget"
          value={
            currentEvent
              ? `${formatCurrency(currentEvent.minBudget)}–${formatCurrency(currentEvent.maxBudget)}`
              : '—'
          }
          subtitle="Recommended spend range"
          icon={Gift}
          accent="gold"
        />
        <StatCard
          title="My Wishlist"
          value={wishlist?.status || 'Not Started'}
          subtitle={`${wishlist?.itemCount ?? 0} gift ideas added`}
          icon={HeartHandshake}
          accent="crimson"
        />
        <StatCard
          title="Draw Status"
          value={assignment?.matchingReady ? 'Ready' : 'Pending'}
          subtitle={
            assignment?.matchingReady ? 'Tap to unwrap your match' : 'Preparing pairings'
          }
          icon={Sparkles}
          accent="navy"
        />
      </div>

      {/* Quick Action Cards */}
      <div className="grid gap-5 md:grid-cols-2">
        <Link
          to="/participant/assignment"
          className="card-festive-hover p-6 flex items-center justify-between gap-4"
        >
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-christmas-red">
              Secret Santa Reveal
            </span>
            <h2 className="mt-1 font-display text-xl font-bold text-christmas-navy">
              {assignment?.matchingReady
                ? 'Unwrap Your Secret Santa Recipient'
                : 'Your Secret Santa is Being Prepared'}
            </h2>
            <p className="mt-1 text-xs text-christmas-navy/65">
              View your private assignment and update your gift tracking progress.
            </p>
          </div>
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-christmas-red-light text-christmas-red">
            <ArrowRight className="h-5 w-5" />
          </span>
        </Link>

        <Link
          to="/participant/wishlist"
          className="card-festive-hover p-6 flex items-center justify-between gap-4"
        >
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-christmas-emerald">
              My Wishlist
            </span>
            <h2 className="mt-1 font-display text-xl font-bold text-christmas-navy">
              Curate Your Holiday Gift Ideas
            </h2>
            <p className="mt-1 text-xs text-christmas-navy/65">
              Add budget-friendly suggestions so your Secret Santa knows what you’ll love.
            </p>
          </div>
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-christmas-emerald-light text-christmas-emerald">
            <ArrowRight className="h-5 w-5" />
          </span>
        </Link>
      </div>

      <Modal
        open={joinOpen}
        onClose={() => setJoinOpen(false)}
        title="Join Secret Santa Event"
        subtitle="Enter the invitation code shared by your organizer."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleJoin} className="space-y-4">
          <input
            value={inviteCode}
            onChange={(e) => setInviteCode(e.target.value)}
            placeholder="e.g. VANCE-EVE-26"
            className="input-festive font-mono uppercase"
            required
          />
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setJoinOpen(false)} className="btn-outline">
              Cancel
            </button>
            <button type="submit" disabled={joining} className="btn-emerald">
              {joining ? 'Joining...' : 'Join Exchange'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
