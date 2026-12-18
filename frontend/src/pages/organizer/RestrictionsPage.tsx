import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Plus, ShieldAlert, Trash2 } from 'lucide-react';
import { BipartiteGraph } from '@/components/ui/BipartiteGraph';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { useToast } from '@/context/ToastContext';
import { eventsService } from '@/services/events';
import { matchingService } from '@/services/matching';
import { participantsService } from '@/services/participants';
import { restrictionsService } from '@/services/restrictions';
import type { MatchingValidationResult, Participant, Restriction, SecretSantaEvent } from '@/types';

export function RestrictionsPage() {
  const { showToast } = useToast();
  const [events, setEvents] = useState<SecretSantaEvent[]>([]);
  const [selectedEventId, setSelectedEventId] = useState('');
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [restrictions, setRestrictions] = useState<Restriction[]>([]);
  const [loading, setLoading] = useState(true);

  const [giverId, setGiverId] = useState('');
  const [recipientId, setRecipientId] = useState('');
  const [reason, setReason] = useState('Spouse / Household');
  const [bidirectional, setBidirectional] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [backendValidation, setBackendValidation] = useState<MatchingValidationResult | null>(null);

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
      const [parts, rests, matchStatus] = await Promise.all([
        participantsService.list(eventId),
        restrictionsService.list(eventId),
        matchingService.getStatus(eventId),
      ]);
      setParticipants(parts);
      setRestrictions(rests);
      setBackendValidation(matchStatus.validation);
      const active = parts.filter((p) => p.registrationStatus !== 'Withdrawn');
      if (active.length >= 2) {
        setGiverId(active[0].id);
        setRecipientId(active[1].id);
      } else {
        setGiverId('');
        setRecipientId('');
      }
    } catch (err) {
      showToast({
        title: 'Failed to load restrictions',
        description: err instanceof Error ? err.message : 'Unable to fetch restrictions.',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedEventId) loadData(selectedEventId);
  }, [selectedEventId]);

  const activeParticipants = participants.filter((p) => p.registrationStatus !== 'Withdrawn');
  const participantMap = new Map(participants.map((p) => [p.id, p]));
  const feasibility = {
    validation: backendValidation ?? {
      hasPerfectMatching: activeParticipants.length >= 2,
      isolatedGivers: [],
      isolatedReceivers: [],
      message:
        activeParticipants.length >= 2
          ? 'Checking matching feasibility...'
          : 'At least 2 active participants are required.',
    },
  };

  const handleAddRestriction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEventId || !giverId || !recipientId) return;
    if (giverId === recipientId) {
      showToast({
        title: 'Self-assignment automatically prevented',
        description: 'Participants can never draw themselves in Gift-A-Way.',
        variant: 'warning',
      });
      return;
    }

    setSubmitting(true);
    try {
      await restrictionsService.add(selectedEventId, { giverId, recipientId, reason });
      if (bidirectional) {
        try {
          await restrictionsService.add(selectedEventId, {
            giverId: recipientId,
            recipientId: giverId,
            reason,
          });
        } catch {
          // ignore if reverse already exists
        }
      }
      showToast({
        title: 'Restriction added',
        description: bidirectional ? 'Mutual exclusion rule saved.' : 'Directional rule saved.',
        variant: 'success',
      });
      await loadData(selectedEventId);
    } catch (err) {
      showToast({
        title: 'Cannot add restriction',
        description: err instanceof Error ? err.message : 'Validation failed.',
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemove = async (id: string) => {
    try {
      await restrictionsService.remove(selectedEventId, id);
      showToast({ title: 'Restriction removed', variant: 'info' });
      await loadData(selectedEventId);
    } catch (err) {
      showToast({
        title: 'Cannot remove restriction',
        description: err instanceof Error ? err.message : 'Unable to remove restriction.',
        variant: 'error',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-christmas-navy">
            Restrictions Management
          </h1>
          <p className="text-sm text-christmas-navy/65 mt-1">
            Define forbidden giver-recipient pairs. Self-assignment is blocked automatically.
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

      {/* Live Feasibility Banner */}
      {!loading && (
        <div
          className={`flex items-start gap-3 rounded-2xl border p-4 ${
            feasibility.validation.hasPerfectMatching
              ? 'border-christmas-emerald/30 bg-christmas-emerald-light/70 text-christmas-forest'
              : 'border-christmas-red/35 bg-christmas-red-light text-christmas-red-dark'
          }`}
        >
          {feasibility.validation.hasPerfectMatching ? (
            <CheckCircle2 className="h-5 w-5 shrink-0 text-christmas-emerald mt-0.5" />
          ) : (
            <AlertTriangle className="h-5 w-5 shrink-0 text-christmas-red mt-0.5" />
          )}
          <div>
            <p className="text-sm font-bold">
              {feasibility.validation.hasPerfectMatching
                ? 'Valid Matching Possible'
                : 'No Valid Matching Possible Under Current Restrictions'}
            </p>
            <p className="text-xs mt-0.5 opacity-90">{feasibility.validation.message}</p>
          </div>
        </div>
      )}

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Add Restriction Form + Table */}
          <div className="lg:col-span-5 space-y-5">
            <form onSubmit={handleAddRestriction} className="card-festive p-5 space-y-4">
              <h2 className="font-display text-lg font-bold text-christmas-navy">
                Add Forbidden Pair
              </h2>

              <div>
                <label className="block text-xs font-semibold text-christmas-navy mb-1">
                  Giver (Cannot Draw)
                </label>
                <select
                  value={giverId}
                  onChange={(e) => setGiverId(e.target.value)}
                  className="input-festive"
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
                  Excluded Recipient
                </label>
                <select
                  value={recipientId}
                  onChange={(e) => setRecipientId(e.target.value)}
                  className="input-festive"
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
                  Reason
                </label>
                <input
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="input-festive"
                  placeholder="Spouse, Roommate, Direct Manager..."
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-christmas-navy/80 cursor-pointer">
                <input
                  type="checkbox"
                  checked={bidirectional}
                  onChange={(e) => setBidirectional(e.target.checked)}
                  className="h-4 w-4 rounded border-christmas-navy/30 text-christmas-emerald focus:ring-christmas-emerald"
                />
                Block both directions (A ↔ B cannot draw each other)
              </label>

              <button
                type="submit"
                disabled={submitting || activeParticipants.length < 2}
                className="btn-emerald w-full"
              >
                <Plus className="h-4 w-4" />
                {submitting ? 'Adding...' : 'Add Restriction'}
              </button>
            </form>

            {/* Restrictions Table */}
            <div className="card-festive overflow-hidden">
              <div className="border-b border-christmas-cream px-5 py-3.5 flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-christmas-navy">
                  Active Rules ({restrictions.length})
                </h3>
                <span className="text-[11px] font-semibold text-christmas-emerald">
                  Self-loops auto-blocked
                </span>
              </div>

              {restrictions.length === 0 ? (
                <div className="p-5">
                  <EmptyState
                    title="No custom restrictions"
                    description="Only self-assignment prevention is active for this event."
                    icon={ShieldAlert}
                  />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-christmas-cream/60 text-christmas-navy/70 uppercase">
                      <tr>
                        <th className="px-4 py-2.5">Giver</th>
                        <th className="px-4 py-2.5">Cannot Draw</th>
                        <th className="px-4 py-2.5">Reason</th>
                        <th className="px-4 py-2.5 text-right">Remove</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-christmas-cream">
                      {restrictions.map((r) => (
                        <tr key={r.id}>
                          <td className="px-4 py-3 font-semibold text-christmas-navy">
                            {participantMap.get(r.giverId)?.name || 'Unknown'}
                          </td>
                          <td className="px-4 py-3 font-semibold text-christmas-red">
                            {participantMap.get(r.recipientId)?.name || 'Unknown'}
                          </td>
                          <td className="px-4 py-3 text-christmas-navy/70">{r.reason}</td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => handleRemove(r.id)}
                              className="rounded-lg p-1 text-christmas-red hover:bg-christmas-red-light"
                              aria-label="Remove restriction"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* Bipartite Graph Preview */}
          <div className="lg:col-span-7 card-festive p-5 space-y-4">
            <div>
              <h2 className="font-display text-lg font-bold text-christmas-navy">
                Gift Pairing Map
              </h2>
              <p className="text-xs text-christmas-navy/65">
                Inspect allowed emerald connections and dashed crimson restriction lines before running Magic Gift Draw.
              </p>
            </div>
            <BipartiteGraph
              participants={participants}
              restrictions={restrictions}
              showRestrictedEdges
            />
          </div>
        </div>
      )}
    </div>
  );
}
