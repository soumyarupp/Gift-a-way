import { useState } from 'react';
import { Lock, ShieldCheck } from 'lucide-react';
import type { Participant, Restriction } from '@/types';
import { cn } from '@/utils/cn';

const edgeKey = (giverId: string, recipientId: string) => `${giverId}=>${recipientId}`;

/**
 * Interactive Bipartite Feasibility Graph.
 * Shows Givers (left) and Receivers (right) with emerald & gold valid connection lines
 * and dashed crimson restricted edges.
 * PRIVACY INVARIANT: Never renders or receives actual secret 1-to-1 assignments.
 */
export function BipartiteGraph({
  participants,
  restrictions,
  matchingComplete = false,
  showRestrictedEdges = true,
}: {
  participants: Participant[];
  restrictions: Restriction[];
  matchingComplete?: boolean;
  showRestrictedEdges?: boolean;
}) {
  const [selectedGiverId, setSelectedGiverId] = useState<string | null>(null);

  const active = participants.filter((p) => p.registrationStatus !== 'Withdrawn');
  if (active.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center rounded-2xl border border-dashed border-christmas-gold/35 bg-christmas-cream/30 text-sm text-christmas-navy/60">
        Add participants to see the Secret Santa pairing map.
      </div>
    );
  }

  const restrictedSet = new Set(
    restrictions.map((r) => edgeKey(r.giverId, r.recipientId))
  );

  const rowHeight = 52;
  const topPad = 48;
  const svgHeight = Math.max(260, topPad + active.length * rowHeight + 24);
  const svgWidth = 720;
  const leftX = 165;
  const rightX = 555;

  const getY = (index: number) => topPad + index * rowHeight + 20;

  return (
    <div className="space-y-3">
      {/* Legend & Privacy Notice */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-christmas-gold/25 bg-christmas-cream/50 px-4 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5 font-medium text-christmas-navy">
            <span className="h-2.5 w-2.5 rounded-full bg-christmas-emerald" />
            Eligible Connection
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-christmas-navy">
            <span className="h-2.5 w-2.5 rounded-full bg-christmas-gold" />
            Focused Giver Paths
          </span>
          {showRestrictedEdges && (
            <span className="inline-flex items-center gap-1.5 font-medium text-christmas-red">
              <span className="h-0.5 w-4 border-t-2 border-dashed border-christmas-red" />
              Restricted / Self-Blocked
            </span>
          )}
        </div>
        <div className="inline-flex items-center gap-1.5 font-semibold text-christmas-emerald">
          {matchingComplete ? <Lock className="h-3.5 w-3.5" /> : <ShieldCheck className="h-3.5 w-3.5" />}
          <span>
            {matchingComplete
              ? 'Secret Pairs Encrypted (Feasibility Topology Only)'
              : 'Click a Giver node to inspect eligible recipients'}
          </span>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-christmas-gold/25 bg-white p-3">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="mx-auto min-w-[560px] w-full max-w-3xl select-none"
          role="img"
          aria-label="Secret Santa pairing map"
        >
          {/* Column headers */}
          <text
            x={leftX - 80}
            y={24}
            className="fill-christmas-navy text-[12px] font-bold uppercase tracking-wider"
          >
            Givers (U)
          </text>
          <text
            x={rightX - 10}
            y={24}
            className="fill-christmas-navy text-[12px] font-bold uppercase tracking-wider"
          >
            Receivers (V)
          </text>

          {/* Edges */}
          {active.map((giver, gIdx) =>
            active.map((receiver, rIdx) => {
              const isSelf = giver.id === receiver.id;
              const isRestricted = restrictedSet.has(edgeKey(giver.id, receiver.id));
              const y1 = getY(gIdx);
              const y2 = getY(rIdx);
              const midX = (leftX + rightX) / 2;
              const pathD = `M ${leftX} ${y1} C ${midX - 50} ${y1}, ${midX + 50} ${y2}, ${rightX} ${y2}`;

              const isFocused = selectedGiverId === giver.id;
              const isDimmed = selectedGiverId !== null && !isFocused;

              if (isSelf) {
                return null;
              }

              if (isRestricted) {
                if (!showRestrictedEdges) return null;
                return (
                  <path
                    key={`${giver.id}-${receiver.id}`}
                    d={pathD}
                    fill="none"
                    stroke="#A51D2D"
                    strokeWidth={isFocused ? 2 : 1.1}
                    strokeDasharray="5 5"
                    opacity={isDimmed ? 0.12 : isFocused ? 0.85 : 0.35}
                  />
                );
              }

              return (
                <path
                  key={`${giver.id}-${receiver.id}`}
                  d={pathD}
                  fill="none"
                  stroke={isFocused ? '#D6B76C' : '#176B45'}
                  strokeWidth={isFocused ? 2.4 : 1.25}
                  opacity={isDimmed ? 0.08 : isFocused ? 0.95 : 0.24}
                />
              );
            })
          )}

          {/* Giver Nodes (Left) */}
          {active.map((giver, idx) => {
            const y = getY(idx);
            const isSelected = selectedGiverId === giver.id;
            return (
              <g
                key={`g-${giver.id}`}
                onClick={() =>
                  setSelectedGiverId((prev) => (prev === giver.id ? null : giver.id))
                }
                className="cursor-pointer"
              >
                <rect
                  x={18}
                  y={y - 18}
                  width={148}
                  height={36}
                  rx={10}
                  fill={isSelected ? '#123C2D' : '#FFFDF8'}
                  stroke={isSelected ? '#D6B76C' : '#176B45'}
                  strokeWidth={isSelected ? 2 : 1.3}
                />
                <circle
                  cx={leftX}
                  cy={y}
                  r={5.5}
                  fill={isSelected ? '#D6B76C' : '#176B45'}
                  stroke="#FFFDF8"
                  strokeWidth={1.5}
                />
                <text
                  x={32}
                  y={y + 4}
                  className={cn(
                    'text-[12px] font-semibold',
                    isSelected ? 'fill-christmas-snow' : 'fill-christmas-navy'
                  )}
                >
                  {giver.name.length > 16 ? `${giver.name.slice(0, 15)}…` : giver.name}
                </text>
              </g>
            );
          })}

          {/* Receiver Nodes (Right) */}
          {active.map((receiver, idx) => {
            const y = getY(idx);
            const focusedGiverRestricted =
              selectedGiverId !== null &&
              (selectedGiverId === receiver.id ||
                restrictedSet.has(edgeKey(selectedGiverId, receiver.id)));
            const focusedGiverAllowed =
              selectedGiverId !== null && !focusedGiverRestricted;

            return (
              <g key={`r-${receiver.id}`}>
                <rect
                  x={rightX}
                  y={y - 18}
                  width={148}
                  height={36}
                  rx={10}
                  fill={
                    focusedGiverAllowed
                      ? '#FBF6E8'
                      : focusedGiverRestricted
                        ? '#FBECEE'
                        : '#FFFDF8'
                  }
                  stroke={
                    focusedGiverAllowed
                      ? '#D6B76C'
                      : focusedGiverRestricted
                        ? '#A51D2D'
                        : '#17243A'
                  }
                  strokeOpacity={focusedGiverAllowed || focusedGiverRestricted ? 1 : 0.3}
                  strokeWidth={1.4}
                />
                <circle
                  cx={rightX}
                  cy={y}
                  r={5.5}
                  fill={
                    focusedGiverAllowed
                      ? '#D6B76C'
                      : focusedGiverRestricted
                        ? '#A51D2D'
                        : '#17243A'
                  }
                  stroke="#FFFDF8"
                  strokeWidth={1.5}
                />
                <text
                  x={rightX + 14}
                  y={y + 4}
                  className="fill-christmas-navy text-[12px] font-semibold"
                >
                  {receiver.name.length > 15 ? `${receiver.name.slice(0, 14)}…` : receiver.name}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
