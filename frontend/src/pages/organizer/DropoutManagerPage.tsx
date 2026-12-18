import { useEffect, useState } from 'react';
import { CheckCircle2, History, RefreshCw, ShieldCheck, UserX } from 'lucide-react';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useToast } from '@/context/ToastContext';
import { eventsService } from '@/services/events';
import { matchingService } from '@/services/matching';
import { participantsService } from '@/services/participants';
import type {
  DropoutReassignmentResult,
  Participant,
  ReassignmentHistoryEntry,
  SecretSantaEvent,
} from '@/types';
import { formatDateTime } from '@/utils/cn';

export function DropoutManagerPage() {
  const { showToast } = useToast();
  const [events, setEvents] = useState<SecretSantaEvent[]>([]);
  const [selectedEventId, setSelectedEventId] = useState('');
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [history, setHistory] = useState<ReassignmentHistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedParticipantId, setSelectedParticipantId] = useState('');
  const [reason, setReason] = useState('Schedule conflict / holiday travel');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [lastResult, setLastResult] = useState<DropoutReassignmentResult | null>(null);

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

  const loadData = async (eventId: string) => {
    setLoading(true);
    try {
      const [parts, hist] = await Promise.all([
        participantsService.list(eventId),
        matchingService.getReassignmentHistory(eventId),
      ]);
      setParticipants(parts);
      setHistory(hist);
      const firstActive = parts.find((p) => p.registrationStatus !== 'Withdrawn');
      setSelectedParticipantId(firstActive?.id || '');
    } catch (err) {
      showToast({
        title: 'Failed to load dropout data',
        description: err instanceof Error ? err.message : 'Unable to load participants or history.',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedEventId) {
      setLastResult(null);
      loadData(selectedEventId);
    }
  }, [selectedEventId]);

  const activeParticipants = participants.filter((p) => p.registrationStatus !== 'Withdrawn');
  const withdrawnParticipants = participants.filter((p) => p.registrationStatus === 'Withdrawn');
  const selectedParticipant = activeParticipants.find((p) => p.id === selectedParticipantId);

  const handleConfirmWithdrawal = async () => {
    if (!selectedEventId || !selectedParticipantId) return;
    setProcessing(true);
    try {
      const result = await matchingService.processDropout(
        selectedEventId,
        selectedParticipantId,
        reason
      );
      setLastResult(result);
      setConfirmOpen(false);
      showToast({
        title:
          result.reassignmentStatus === 'Success'
            ? 'Dropout reassignment completed'
            : 'Reassignment blocked by restrictions',
        description: result.message,
        variant: result.reassignmentStatus === 'Success' ? 'success' : 'error',
      });
      await loadData(selectedEventId);
    } catch (err) {
      showToast({
        title: 'Failed to process dropout',
        description: err instanceof Error ? err.message : 'Unexpected error.',
        variant: 'error',
      });
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-christmas-navy">
            Dropout Manager
          </h1>
          <p className="text-sm text-christmas-navy/65 mt-1">
            Withdraw unavailable participants and trigger minimal-perturbation reassignment without exposing unrelated gift pairs.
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

      {/* Latest Reassignment Result Banner */}
      {lastResult && (
        <div
          className={`rounded-2xl border p-5 ${
            lastResult.reassignmentStatus === 'Success'
              ? 'border-christmas-emerald/35 bg-christmas-emerald-light/70'
              : 'border-christmas-red/35 bg-christmas-red-light'
          }`}
        >
          <div className="flex items-start gap-3">
            <CheckCircle2
              className={`h-5 w-5 shrink-0 mt-0.5 ${
                lastResult.reassignmentStatus === 'Success'
                  ? 'text-christmas-emerald'
                  : 'text-christmas-red'
              }`}
            />
            <div className="space-y-2 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-lg font-bold text-christmas-navy">
                  Reassignment Summary: {lastResult.withdrawnParticipantName}
                </h2>
                <StatusBadge status={lastResult.reassignmentStatus} />
              </div>
              <p className="text-sm text-christmas-navy/80">{lastResult.message}</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1">
                <div className="rounded-xl bg-white/80 px-3.5 py-2.5">
                  <p className="text-[10px] font-bold uppercase text-christmas-navy/55">
                    Affected Assignments
                  </p>
                  <p className="font-display text-xl font-bold text-christmas-red">
                    {lastResult.affectedAssignmentsCount}
                  </p>
                </div>
                <div className="rounded-xl bg-white/80 px-3.5 py-2.5">
                  <p className="text-[10px] font-bold uppercase text-christmas-navy/55">
                    Preserved Assignments
                  </p>
                  <p className="font-display text-xl font-bold text-christmas-emerald">
                    {lastResult.preservedAssignmentsCount}
                  </p>
                </div>
                <div className="rounded-xl bg-white/80 px-3.5 py-2.5 col-span-2 sm:col-span-1">
                  <p className="text-[10px] font-bold uppercase text-christmas-navy/55">
                    Privacy Status
                  </p>
                  <p className="text-xs font-bold text-christmas-navy mt-1 inline-flex items-center gap-1">
                    <ShieldCheck className="h-3.5 w-3.5 text-christmas-emerald" />
                    Unrelated pairs untouched & hidden
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Withdrawal Trigger Panel */}
          <div className="lg:col-span-5 card-festive p-6 space-y-4">
            <div className="flex items-center gap-2 text-christmas-red">
              <UserX className="h-5 w-5" />
              <h2 className="font-display text-xl font-bold text-christmas-navy">
                Process Participant Dropout
              </h2>
            </div>
            <p className="text-xs text-christmas-navy/65">
              Gift-A-Way gently updates only the needed pairings around the withdrawn participant, keeping everyone else’s Secret Santa match untouched.
            </p>

            <div>
              <label className="block text-xs font-semibold text-christmas-navy mb-1">
                Select Active Participant
              </label>
              <select
                value={selectedParticipantId}
                onChange={(e) => setSelectedParticipantId(e.target.value)}
                className="input-festive"
                disabled={activeParticipants.length === 0}
              >
                {activeParticipants.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.department})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-christmas-navy mb-1">
                Withdrawal Reason
              </label>
              <input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="input-festive"
                placeholder="Reason for withdrawal..."
              />
            </div>

            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              disabled={!selectedParticipant || activeParticipants.length <= 2}
              className="btn-crimson w-full"
            >
              <RefreshCw className="h-4 w-4" />
              Withdraw & Reassign Safely
            </button>
            {activeParticipants.length <= 2 && (
              <p className="text-[11px] text-christmas-red">
                At least 3 active participants are needed to withdraw and retain a valid exchange.
              </p>
            )}
          </div>

          {/* Active & Withdrawn Rosters */}
          <div className="lg:col-span-7 space-y-6">
            <div className="card-festive p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-display text-lg font-bold text-christmas-navy">
                  Roster Status
                </h2>
                <div className="flex gap-2 text-xs">
                  <span className="rounded-full bg-christmas-emerald-light px-2.5 py-0.5 font-semibold text-christmas-emerald">
                    {activeParticipants.length} Active
                  </span>
                  <span className="rounded-full bg-christmas-red-light px-2.5 py-0.5 font-semibold text-christmas-red">
                    {withdrawnParticipants.length} Withdrawn
                  </span>
                </div>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                {participants.map((p) => (
                  <div
                    key={p.id}
                    className={`flex items-center justify-between rounded-xl border p-3 ${
                      p.registrationStatus === 'Withdrawn'
                        ? 'border-christmas-red/25 bg-christmas-red-light/40'
                        : 'border-christmas-gold/25 bg-christmas-snow'
                    }`}
                  >
                    <div className="min-w-0 pr-2">
                      <p className="truncate text-sm font-semibold text-christmas-navy">{p.name}</p>
                      <p className="truncate text-xs text-christmas-navy/60">{p.department}</p>
                    </div>
                    <StatusBadge status={p.registrationStatus} />
                  </div>
                ))}
              </div>
            </div>

            {/* Reassignment History */}
            <div className="card-festive overflow-hidden">
              <div className="border-b border-christmas-cream px-6 py-4 flex items-center gap-2">
                <History className="h-4 w-4 text-christmas-emerald" />
                <h2 className="font-display text-lg font-bold text-christmas-navy">
                  Reassignment Audit Log
                </h2>
              </div>
              {history.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    title="No dropouts recorded"
                    description="All participants in this event remain active."
                    icon={ShieldCheck}
                  />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-christmas-cream/60 text-christmas-navy/70 uppercase">
                      <tr>
                        <th className="px-4 py-3">Participant</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Affected / Preserved</th>
                        <th className="px-4 py-3">Reason</th>
                        <th className="px-4 py-3">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-christmas-cream">
                      {history.map((h) => (
                        <tr key={h.id}>
                          <td className="px-4 py-3 font-semibold text-christmas-navy">
                            {h.participantName}
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={h.status} />
                          </td>
                          <td className="px-4 py-3 font-mono">
                            {h.affectedCount} / {h.preservedCount}
                          </td>
                          <td className="px-4 py-3 text-christmas-navy/70">{h.reason}</td>
                          <td className="px-4 py-3 text-christmas-navy/60">
                            {formatDateTime(h.timestamp)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmWithdrawal}
        title="Confirm Participant Withdrawal"
        description={`Withdraw ${selectedParticipant?.name} and run the reassignment workflow? Only affected Secret Santa pairs will be updated while unrelated assignments remain untouched and private.`}
        confirmLabel="Withdraw & Reassign"
        isLoading={processing}
      />
    </div>
  );
}
