import type { MatchingValidationResult, Participant, Restriction } from '@/types';

/**
 * FRONTEND DEMONSTRATION HELPER ONLY.
 * Production matching runs Hopcroft-Karp in Python on AWS Lambda behind Amazon API Gateway.
 * This utility computes bipartite feasibility and demo-mode simulations so offline/mock
 * evaluations accurately enforce self-assignment and forbidden-pair restrictions.
 */

export interface BipartiteEdgeInfo {
  totalPossibleEdges: number;
  restrictedEdges: number;
  validEdges: number;
  adjacency: Map<string, string[]>;
  restrictedSet: Set<string>;
}

export function edgeKey(giverId: string, recipientId: string): string {
  return `${giverId}=>${recipientId}`;
}

export function buildBipartiteGraph(
  activeParticipants: Participant[],
  restrictions: Restriction[]
): BipartiteEdgeInfo {
  const n = activeParticipants.length;
  const activeIds = new Set(activeParticipants.map((p) => p.id));
  const restrictedSet = new Set<string>();

  for (const r of restrictions) {
    if (activeIds.has(r.giverId) && activeIds.has(r.recipientId) && r.giverId !== r.recipientId) {
      restrictedSet.add(edgeKey(r.giverId, r.recipientId));
    }
  }

  const adjacency = new Map<string, string[]>();
  let validEdges = 0;

  for (const giver of activeParticipants) {
    const allowed: string[] = [];
    for (const receiver of activeParticipants) {
      if (giver.id === receiver.id) continue;
      if (restrictedSet.has(edgeKey(giver.id, receiver.id))) continue;
      allowed.push(receiver.id);
      validEdges += 1;
    }
    adjacency.set(giver.id, allowed);
  }

  const totalPossibleEdges = Math.max(0, n * (n - 1));
  const restrictedEdges = restrictedSet.size;

  return {
    totalPossibleEdges,
    restrictedEdges,
    validEdges,
    adjacency,
    restrictedSet,
  };
}

/**
 * Runs a randomized augmenting-path bipartite matcher for demo simulation.
 * Returns null if no perfect matching exists under the current restrictions.
 */
export function computeDemoPerfectMatching(
  activeParticipants: Participant[],
  restrictions: Restriction[]
): {
  assignments: Record<string, string> | null;
  validation: MatchingValidationResult;
  graph: BipartiteEdgeInfo;
} {
  const graph = buildBipartiteGraph(activeParticipants, restrictions);

  if (activeParticipants.length < 2) {
    return {
      assignments: null,
      graph,
      validation: {
        hasPerfectMatching: false,
        isolatedGivers: activeParticipants.map((p) => p.name),
        isolatedReceivers: activeParticipants.map((p) => p.name),
        message: 'At least 2 active registered participants are required to run a Secret Santa draw.',
      },
    };
  }

  const isolatedGivers: string[] = [];
  const inDegree = new Map<string, number>();
  for (const p of activeParticipants) {
    inDegree.set(p.id, 0);
  }

  for (const p of activeParticipants) {
    const neighbors = graph.adjacency.get(p.id) || [];
    if (neighbors.length === 0) {
      isolatedGivers.push(p.name);
    }
    for (const target of neighbors) {
      inDegree.set(target, (inDegree.get(target) ?? 0) + 1);
    }
  }

  const isolatedReceivers = activeParticipants
    .filter((p) => (inDegree.get(p.id) ?? 0) === 0)
    .map((p) => p.name);

  if (isolatedGivers.length > 0 || isolatedReceivers.length > 0) {
    return {
      assignments: null,
      graph,
      validation: {
        hasPerfectMatching: false,
        isolatedGivers,
        isolatedReceivers,
        message:
          isolatedGivers.length > 0
            ? `No valid matching possible: ${isolatedGivers.join(', ')} ha${isolatedGivers.length > 1 ? 've' : 's'} zero eligible recipients.`
            : `No valid matching possible: ${isolatedReceivers.join(', ')} cannot receive a gift from any active participant.`,
      },
    };
  }

  // Shuffle neighbor order for fair randomized demo draws
  const shuffledAdj = new Map<string, string[]>();
  for (const [giverId, targets] of graph.adjacency.entries()) {
    const copy = [...targets];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    shuffledAdj.set(giverId, copy);
  }

  const matchReceiverToGiver = new Map<string, string>();

  const dfs = (giverId: string, visitedReceivers: Set<string>): boolean => {
    const candidates = shuffledAdj.get(giverId) || [];
    for (const receiverId of candidates) {
      if (visitedReceivers.has(receiverId)) continue;
      visitedReceivers.add(receiverId);
      const currentGiver = matchReceiverToGiver.get(receiverId);
      if (!currentGiver || dfs(currentGiver, visitedReceivers)) {
        matchReceiverToGiver.set(receiverId, giverId);
        return true;
      }
    }
    return false;
  };

  let matchedCount = 0;
  for (const giver of activeParticipants) {
    if (dfs(giver.id, new Set())) {
      matchedCount += 1;
    }
  }

  if (matchedCount !== activeParticipants.length) {
    return {
      assignments: null,
      graph,
      validation: {
        hasPerfectMatching: false,
        isolatedGivers: [],
        isolatedReceivers: [],
        message:
          'Restrictions create a bipartite bottleneck (Hall’s Marriage Condition failed). Relax at least one restriction pair to allow a complete perfect matching.',
      },
    };
  }

  const assignments: Record<string, string> = {};
  for (const [receiverId, giverId] of matchReceiverToGiver.entries()) {
    assignments[giverId] = receiverId;
  }

  return {
    assignments,
    graph,
    validation: {
      hasPerfectMatching: true,
      isolatedGivers: [],
      isolatedReceivers: [],
      message: `Perfect matching verified across all ${activeParticipants.length} active participants with ${graph.restrictedEdges} restriction${graph.restrictedEdges === 1 ? '' : 's'} enforced.`,
    },
  };
}
