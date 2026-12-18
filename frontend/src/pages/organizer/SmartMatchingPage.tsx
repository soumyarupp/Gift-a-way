import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertOctagon,
  CheckCircle2,
  Cpu,
  History,
  Lock,
  ShieldAlert,
  Sparkles,
  Users,
} from 'lucide-react';
import { FestiveConfetti } from '@/components/christmas/ChristmasIllustrations';
import { BipartiteGraph } from '@/components/ui/BipartiteGraph';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { StatCard } from '@/components/ui/StatCard';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { eventsService } from '@/services/events';
import { matchingService } from '@/services/matching';
import { participantsService } from '@/services/participants';
import { restrictionsService } from '@/services/restrictions';
import type {
  MatchingStatusResponse,
  Participant,
  Restriction,
  SecretSantaEvent,
} from '@/types';
import { formatDateTime } from '@/utils/cn';

export function SmartMatchingPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [events, setEvents] = useState<SecretSantaEvent[]>([]);
  const [selectedEventId, setSelectedEventId] = useState('');
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [restrictions, setRestrictions] = useState<Restriction[]>([]);
  const [statusData, setStatusData] = useState<MatchingStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [celebrate, setCelebrate] = useState(false);

  useEffect(() => {
    eventsService
      .list()
      .then((evts) => {
        setEvents(evts);
        const preferred = evts.find((e) => !e.matchingCompleted) || evts[0];
        if (preferred) setSelectedEventId(preferred.id);
        else setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const loadMatchingContext = async (eventId: string) => {
    setLoading(true);
    try {
      const [parts, rests, matchStat] = await Promise.all([
        participantsService.list(eventId),
        restrictionsService.list(eventId),
        matchingService.getStatus(eventId),
      ]);
      setParticipants(parts);
      setRestrictions(rests);
      setStatusData(matchStat);
    } catch (err) {
      showToast({
        title: 'Failed to load matching status',
        description: err instanceof Error ? err.message : 'Unable to fetch event matching context.',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedEventId) loadMatchingContext(selectedEventId);
  }, [selectedEventId]);

  const handleGenerateDraw = async () => {
    if (!selectedEventId) return;
    setRunning(true);
    setCelebrate(false);
    setProgress(22);

    const stepTimer = window.setInterval(() => {
      setProgress((prev) => (prev < 88 ? prev + 18 : prev));
    }, 160);

    try {
      const next = await matchingService.generate(selectedEventId, user?.name || 'Organizer');
      window.clearInterval(stepTimer);
      setProgress(100);
      setStatusData(next);
      const updatedParts = await participantsService.list(selectedEventId);
      setParticipants(updatedParts);

      if (next.status === 'Valid Perfect Matching') {
        setCelebrate(true);
        showToast({
          title: 'Secret Santa Draw Complete!',
          description: 'Everyone is matched! Your Secret Santa pairings are sealed and ready.',
          variant: 'success',
        });
        window.setTimeout(() => setCelebrate(false), 3200);
      } else {
        showToast({
          title: 'No valid matching exists',
          description: next.validation.message,
          variant: 'error',
        });
      }
    } catch (err) {
      window.clearInterval(stepTimer);
      showToast({
        title: 'Matching failed',
        description: err instanceof Error ? err.message : 'Unable to execute draw.',
        variant: 'error',
      });
    } finally {
      setRunning(false);
    }
  };

  const isPerfect =
    statusData?.status === 'Valid Perfect Matching' || statusData?.status === 'Reassigned';
  const isErrorState = statusData?.status === 'No Valid Matching';

  return (
    <div className="relative space-y-6">
      <FestiveConfetti active={celebrate} />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-christmas-emerald-light px-3 py-1 text-xs font-bold text-christmas-emerald">
            <Cpu className="h-3.5 w-3.5" />
            Smart Matching Engine
          </span>
          <h1 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-christmas-navy">
            Magic Gift Draw
          </h1>
          <p className="text-sm text-christmas-navy/65 mt-1">
            Shake the snow globe, sprinkle some Christmas magic, and let the elves pair up your Secret Santas!
          </p>
        </div>

        <select
          value={selectedEventId}
          onChange={(e) => setSelectedEventId(e.target.value)}
          className="input-festive sm:w-72"
          aria-label="Select event for smart matching"
        >
          {events.map((evt) => (
            <option key={evt.id} value={evt.id}>
              {evt.name}
            </option>
          ))}
        </select>
      </div>

      {loading || !statusData ? (
        <LoadingSkeleton rows={5} />
      ) : (
        <>
          {/* Matching KPI Status Cards */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              title="Active Participants"
              value={statusData.activeParticipants}
              subtitle={`${statusData.totalParticipants} total in roster`}
              icon={Users}
              accent="emerald"
            />
            <StatCard
              title="Eligible Gift Pairings"
              value={statusData.validEdges}
              subtitle={`Out of ${statusData.totalPossibleEdges} gift combinations`}
              icon={Sparkles}
              accent="gold"
            />
            <StatCard
              title="Restricted Pairs"
              value={statusData.restrictedEdges}
              subtitle="Plus self-assignments blocked"
              icon={ShieldAlert}
              accent="crimson"
            />
            <StatCard
              title="Draw Status"
              value={
                statusData.status === 'Valid Perfect Matching'
                  ? 'Perfect'
                  : statusData.status === 'No Valid Matching'
                    ? 'Blocked'
                    : statusData.status
              }
              subtitle={
                statusData.executionTimeMs
                  ? `Last run: ${statusData.executionTimeMs}ms`
                  : 'Ready to execute draw'
              }
              icon={Lock}
              accent="navy"
            />
          </div>

          {/* Matching Control & Status Panel */}
          <div
            className={`relative overflow-hidden rounded-3xl border p-6 shadow-card ${
              isErrorState
                ? 'border-christmas-red/40 bg-christmas-red-light/55'
                : isPerfect
                  ? 'border-christmas-emerald/35 bg-christmas-emerald-light/45'
                  : 'border-christmas-gold/35 bg-white'
            }`}
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <StatusBadge status={statusData.status} />
                  {statusData.isDemoSimulation && (
                    <span className="rounded-full border border-christmas-gold/45 bg-christmas-gold-light px-2.5 py-0.5 text-[11px] font-semibold text-christmas-navy">
                      Elf-Approved Fair Draw · Private &amp; Secret
                    </span>
                  )}
                </div>

                {isErrorState ? (
                  <div className="flex items-start gap-2.5 pt-1 text-christmas-red-dark">
                    <AlertOctagon className="h-5 w-5 shrink-0 mt-0.5 text-christmas-red" />
                    <div>
                      <h2 className="font-display text-xl font-bold">
                        No Valid Secret Santa Matching Exists
                      </h2>
                      <p className="text-sm mt-1">{statusData.validation.message}</p>
                    </div>
                  </div>
                ) : isPerfect ? (
                  <div className="flex items-start gap-2.5 pt-1 text-christmas-forest">
                    <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5 text-christmas-emerald" />
                    <div>
                      <h2 className="font-display text-xl font-bold text-christmas-navy">
                        Perfect Matching Verified & Privately Sealed
                      </h2>
                      <p className="text-sm text-christmas-navy/75 mt-1">
                        {statusData.validation.message} Complete giver-recipient pairs are hidden from organizer views to preserve Secret Santa privacy.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div>
                    <h2 className="font-display text-xl font-bold text-christmas-navy">
                      Ready to Generate Secret Santa Draw
                    </h2>
                    <p className="text-sm text-christmas-navy/70 mt-1">
                      {statusData.validation.message}
                    </p>
                  </div>
                )}

                {running && (
                  <div className="pt-2 max-w-md">
                    <div className="flex justify-between text-xs font-semibold text-christmas-emerald mb-1">
                      <span>Sprinkling holiday magic &amp; pairing Secret Santas...</span>
                      <span>{progress}%</span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-christmas-cream">
                      <motion.div
                        className="h-full rounded-full bg-gold-gradient"
                        initial={{ width: 0 }}
                        animate={{ width: `${progress}%` }}
                        transition={{ duration: 0.2 }}
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-col sm:flex-row gap-3 shrink-0">
                <button
                  type="button"
                  onClick={handleGenerateDraw}
                  disabled={running || isErrorState}
                  className="btn-gold px-6 py-3.5 text-base"
                >
                  <Sparkles className="h-4 w-4" />
                  {running
                    ? 'Generating Draw...'
                    : isPerfect
                      ? 'Re-run Secret Santa Draw'
                      : 'Generate Secret Santa Draw'}
                </button>
              </div>
            </div>
          </div>

          {/* Bipartite Graph Visualization */}
          <div className="card-festive p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-xl font-bold text-christmas-navy">
                  Secret Santa Pairing Map (Givers → Receivers)
                </h2>
                <p className="text-xs text-christmas-navy/65">
                  Displays eligible emerald/gold paths and forbidden crimson restrictions. Individual matched pairs are intentionally hidden for privacy.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-christmas-cream px-3 py-1.5 text-xs font-semibold text-christmas-navy">
                <Lock className="h-3.5 w-3.5 text-christmas-emerald" />
                Secret Santa Privacy Shield
              </span>
            </div>

            <BipartiteGraph
              participants={participants}
              restrictions={restrictions}
              matchingComplete={isPerfect}
            />
          </div>

          {/* Matching History */}
          <div className="card-festive overflow-hidden">
            <div className="border-b border-christmas-cream px-6 py-4 flex items-center gap-2">
              <History className="h-4 w-4 text-christmas-emerald" />
              <h2 className="font-display text-lg font-bold text-christmas-navy">
                Matching Execution History
              </h2>
            </div>
            {statusData.history.length === 0 ? (
              <div className="p-6 text-sm text-christmas-navy/65">
                No draws have been executed for this event yet. Click “Generate Secret Santa Draw” above to run the first draw.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-christmas-cream/60 text-christmas-navy/70 uppercase">
                    <tr>
                      <th className="px-5 py-3">Timestamp</th>
                      <th className="px-5 py-3">Result</th>
                      <th className="px-5 py-3">Mode</th>
                      <th className="px-5 py-3">Participants</th>
                      <th className="px-5 py-3">Latency</th>
                      <th className="px-5 py-3">Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-christmas-cream">
                    {statusData.history.map((h) => (
                      <tr key={h.id}>
                        <td className="px-5 py-3.5 whitespace-nowrap font-medium text-christmas-navy">
                          {formatDateTime(h.runAt)}
                        </td>
                        <td className="px-5 py-3.5">
                          <StatusBadge status={h.status} />
                        </td>
                        <td className="px-5 py-3.5 font-mono text-[11px] text-christmas-navy/80">
                          {h.mode}
                        </td>
                        <td className="px-5 py-3.5">
                          {h.participantCount} ({h.restrictionCount} rules)
                        </td>
                        <td className="px-5 py-3.5 font-mono">{h.executionTimeMs}ms</td>
                        <td className="px-5 py-3.5 text-christmas-navy/70 max-w-md">{h.notes}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
