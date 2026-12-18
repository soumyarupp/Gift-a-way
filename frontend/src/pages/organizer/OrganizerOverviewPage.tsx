import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Gift,
  Plus,
  ShieldAlert,
  Sparkles,
  Users,
  UserX,
} from 'lucide-react';
import {
  ChristmasTreeIllustration,
  WrappedGiftIllustration,
} from '@/components/christmas/ChristmasIllustrations';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { StatCard } from '@/components/ui/StatCard';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useAuth } from '@/context/AuthContext';
import { analyticsService } from '@/services/analytics';
import { eventsService } from '@/services/events';
import type { ActivityFeedItem, SecretSantaEvent } from '@/types';
import { formatCurrency, formatDate, formatDateTime } from '@/utils/cn';

export function OrganizerOverviewPage() {
  const { user } = useAuth();
  const [events, setEvents] = useState<SecretSantaEvent[]>([]);
  const [activity, setActivity] = useState<ActivityFeedItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([eventsService.list(), analyticsService.getActivityFeed()])
      .then(([evts, feed]) => {
        if (!active) return;
        setEvents(evts);
        setActivity(feed);
      })
      .catch(() => {
        // handled via empty state
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return <LoadingSkeleton rows={5} />;
  }

  const activeEvents = events.filter((e) =>
    ['Active', 'Registration Open', 'Matching Complete'].includes(e.status)
  );
  const completedEvents = events.filter((e) => e.status === 'Completed');
  const totalParticipants = events.reduce((acc, e) => acc + e.participantCount, 0);
  const matchedEvents = events.filter((e) => e.matchingCompleted).length;
  const matchingRate = events.length ? Math.round((matchedEvents / events.length) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Festive Welcome Banner */}
      <div className="relative overflow-hidden rounded-3xl border border-christmas-gold/35 bg-festive-gradient p-6 sm:p-8 text-christmas-snow shadow-festive">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-christmas-gold/40 bg-white/10 px-3 py-1 text-xs font-semibold text-christmas-gold">
              <Sparkles className="h-3.5 w-3.5" />
              Season 2026 · Organizer Command Center
            </span>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
              Welcome back, {user?.name}!
            </h1>
            <p className="text-sm text-christmas-snow/80 leading-relaxed">
              Manage your holiday exchanges, set family &amp; team pairing rules, and launch joyful Secret Santa draws in a click.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link to="/organizer/events?create=1" className="btn-gold">
                <Plus className="h-4 w-4" />
                Create New Event
              </Link>
              <Link
                to="/organizer/matching"
                className="inline-flex items-center gap-2 rounded-xl border border-christmas-gold/45 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/20 transition-colors"
              >
                <Sparkles className="h-4 w-4 text-christmas-gold" />
                Smart Matching Engine
              </Link>
            </div>
          </div>

          <div className="hidden sm:flex items-end gap-2 shrink-0">
            <ChristmasTreeIllustration className="h-32 w-24" />
            <WrappedGiftIllustration className="h-28 w-28 animate-float-gentle" />
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Events"
          value={events.length}
          subtitle={`${activeEvents.length} active or open`}
          icon={Gift}
          accent="crimson"
        />
        <StatCard
          title="Total Participants"
          value={totalParticipants}
          subtitle="Across all holiday exchanges"
          icon={Users}
          accent="emerald"
          trend="Active Pool"
        />
        <StatCard
          title="Matching Completion"
          value={`${matchingRate}%`}
          subtitle={`${matchedEvents} of ${events.length} events matched`}
          icon={CheckCircle2}
          accent="gold"
        />
        <StatCard
          title="Completed Events"
          value={completedEvents.length}
          subtitle="Delivered & archived exchanges"
          icon={Calendar}
          accent="navy"
        />
      </div>

      {/* Main Content Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Upcoming Events & Registration Progress */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold text-christmas-navy">
              Upcoming & Active Exchanges
            </h2>
            <Link
              to="/organizer/events"
              className="inline-flex items-center gap-1 text-xs font-semibold text-christmas-emerald hover:underline"
            >
              Manage all events
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="space-y-3">
            {events.slice(0, 3).map((evt) => {
              const regPct = Math.min(
                100,
                Math.round((evt.participantCount / Math.max(1, evt.participantLimit)) * 100)
              );
              const wishPct = evt.participantCount
                ? Math.round((evt.wishlistCompletedCount / evt.participantCount) * 100)
                : 0;

              return (
                <div key={evt.id} className="card-festive p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-display text-lg font-bold text-christmas-navy">
                          {evt.name}
                        </h3>
                        <StatusBadge status={evt.status} />
                      </div>
                      <p className="mt-1 text-xs text-christmas-navy/65">
                        Exchange Date: <span className="font-semibold">{formatDate(evt.eventDate)}</span> · Budget{' '}
                        <span className="font-semibold">
                          {formatCurrency(evt.minBudget)}–{formatCurrency(evt.maxBudget)}
                        </span>
                      </p>
                    </div>
                    <span className="rounded-lg border border-christmas-gold/35 bg-christmas-gold-light px-2.5 py-1 font-mono text-xs font-semibold text-christmas-navy">
                      {evt.inviteCode}
                    </span>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <div className="flex justify-between text-xs font-medium mb-1">
                        <span className="text-christmas-navy/70">Registration Progress</span>
                        <span className="font-semibold text-christmas-emerald">
                          {evt.participantCount}/{evt.participantLimit}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-christmas-cream">
                        <div
                          className="h-full rounded-full bg-christmas-emerald transition-all duration-500"
                          style={{ width: `${regPct}%` }}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-xs font-medium mb-1">
                        <span className="text-christmas-navy/70">Wishlist Completion</span>
                        <span className="font-semibold text-christmas-gold-dark">{wishPct}%</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-christmas-cream">
                        <div
                          className="h-full rounded-full bg-christmas-gold transition-all duration-500"
                          style={{ width: `${wishPct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Quick Actions & Recent Activity */}
        <div className="lg:col-span-5 space-y-6">
          <div className="card-festive p-5">
            <h2 className="font-display text-lg font-bold text-christmas-navy">Quick Actions</h2>
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <Link
                to="/organizer/events?create=1"
                className="flex flex-col gap-1.5 rounded-xl border border-christmas-emerald/25 bg-christmas-emerald-light/60 p-3.5 text-left hover:bg-christmas-emerald-light transition-colors"
              >
                <Plus className="h-4 w-4 text-christmas-emerald" />
                <span className="text-xs font-bold text-christmas-navy">New Event</span>
                <span className="text-[11px] text-christmas-navy/60">Launch wizard</span>
              </Link>
              <Link
                to="/organizer/restrictions"
                className="flex flex-col gap-1.5 rounded-xl border border-christmas-gold/40 bg-christmas-gold-light/70 p-3.5 text-left hover:bg-christmas-gold-light transition-colors"
              >
                <ShieldAlert className="h-4 w-4 text-christmas-gold-dark" />
                <span className="text-xs font-bold text-christmas-navy">Restrictions</span>
                <span className="text-[11px] text-christmas-navy/60">Edit pairs & graph</span>
              </Link>
              <Link
                to="/organizer/matching"
                className="flex flex-col gap-1.5 rounded-xl border border-christmas-navy/15 bg-christmas-cream/60 p-3.5 text-left hover:bg-christmas-cream transition-colors"
              >
                <Sparkles className="h-4 w-4 text-christmas-emerald" />
                <span className="text-xs font-bold text-christmas-navy">Run Matching</span>
                <span className="text-[11px] text-christmas-navy/60">Generate draw</span>
              </Link>
              <Link
                to="/organizer/dropouts"
                className="flex flex-col gap-1.5 rounded-xl border border-christmas-red/25 bg-christmas-red-light/60 p-3.5 text-left hover:bg-christmas-red-light transition-colors"
              >
                <UserX className="h-4 w-4 text-christmas-red" />
                <span className="text-xs font-bold text-christmas-navy">Dropouts</span>
                <span className="text-[11px] text-christmas-navy/60">Safe reassignment</span>
              </Link>
            </div>
          </div>

          <div className="card-festive p-5">
            <h2 className="font-display text-lg font-bold text-christmas-navy">Recent Activity</h2>
            <ul className="mt-4 space-y-3.5">
              {activity.slice(0, 5).map((item) => (
                <li
                  key={item.id}
                  className="flex items-start gap-3 border-b border-christmas-cream pb-3 last:border-0 last:pb-0"
                >
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-christmas-emerald" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-christmas-navy">{item.title}</p>
                    <p className="mt-0.5 text-xs text-christmas-navy/65">{item.description}</p>
                    <p className="mt-1 text-[11px] text-christmas-navy/45">
                      {formatDateTime(item.timestamp)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
