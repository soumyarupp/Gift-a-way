# Secret Santa Matching & Reassignment Algorithms

## 1. Why Not `Math.random()` or Greedy Selection?

A naive random shuffle or greedy sequential assignment often fails in two ways:
1. **Self-assignments** (last person left in the hat draws themselves).
2. **Constraint dead ends**: Even when a valid matching exists, picking recipients greedily without backtracking can trap the final giver with only restricted or already-taken recipients.

Gift-a-way models the draw as a **Maximum Bipartite Matching** problem and solves it with **Randomized Kuhn's Augmenting-Path Algorithm** (`src/algorithms/matching.algorithm.js`).

## 2. Mathematical Model

Let $P$ be the set of $N$ active participants ($N \ge 2$). We build a directed bipartite graph $G = (L \cup R, E)$:
- Left vertices $L$: Givers ($u \in P$)
- Right vertices $R$: Recipients ($v \in P$)
- Directed edge $(u, v) \in E$ exists if and only if:
  - $u \ne v$ (no self-assignment)
  - $(u, v) \notin \text{Restrictions}$ (directed restrictions respected: $u$ restricting $v$ does not restrict $v$ from drawing $u$)

We seek a perfect matching $M \subseteq E$ of size $|M| = N$ such that:
- $\forall i \in P: \sum_{j} x_{i,j} = 1$ (every giver has 1 recipient)
- $\forall j \in P: \sum_{i} x_{i,j} = 1$ (every recipient is drawn once)
- $x_{i,i} = 0$ and $x_{i,j} = 0$ for all restricted pairs

## 3. Step-by-Step Algorithm

1. **`generatePossibleRecipients`**: Filters out self and directed restrictions for each giver.
2. **`shuffleCandidates` & `buildMatchingGraph`**: Applies unbiased Fisher-Yates shuffling to each giver's adjacency list so repeated draws produce varied valid pairings.
3. **`findAugmentingPath`**: For each giver (also iterated in shuffled order), performs a DFS over eligible recipients:
   - If a recipient `r` is unmatched, match `giver -> r`.
   - If `r` is already matched to `otherGiver`, recursively search for an **augmenting path** starting at `otherGiver` to reassign `otherGiver` to an alternative recipient, freeing `r` for `giver`.
4. **`generateMatching`**: If any giver fails to find an augmenting path, **Hall's Marriage Condition** is violated — no valid matching exists. The engine immediately throws `422 IMPOSSIBLE_MATCHING` and **never** falls back to unrestricted random assignment.
5. **`validateMatching`** (`src/algorithms/matching.validator.js`): Independently verifies cardinality, bijection (no duplicate givers/recipients), no self-assignments, no restriction violations, and no inactive users before persisting to DynamoDB.

## 4. Time & Space Complexity

- **Time Complexity**: $O(V \cdot E)$ in the worst case, where $V = |P|$ is the number of active participants and $E \le V(V - 1)$ is the number of valid directed edges (since each of the $V$ DFS searches visits each edge at most once). In dense Secret Santa graphs, this completes in under a millisecond for typical groups (5–100+ participants).
- **Space Complexity**: $O(V + E)$ for the adjacency list and DFS visited tracking.

## 5. Dynamic Dropout & Reassignment (`src/algorithms/reassignment.algorithm.js`)

When a participant drops out **after** a draw (`DRAW_COMPLETED`):
1. **Policy check**: If `event.drawFrozen === true` (e.g., participants have already started buying gifts), self-dropout is blocked with `409 DRAW_FROZEN` so nobody buys a wasted gift without organizer intervention. The organizer can explicitly resolve or override via `POST /events/:eventId/reassign`.
2. **Minimum participants check**: If fewer than 2 active participants remain after removing the dropout, a Secret Santa exchange cannot exist (`422 INSUFFICIENT_PARTICIPANTS_FOR_REASSIGNMENT`).
3. **Graph reconstruction & matching**: Removes the inactive user from both sides of the bipartite graph and recomputes a fresh valid matching (`computeDropoutReassignment`).
4. **Atomic versioned persistence**: Increments `currentDrawVersion` (e.g., `v1 -> v2`), writes the new assignment version into `GiftAWayAssignments`, marks the participant `INACTIVE`, and logs an audit entry inside one DynamoDB transaction (`saveDrawAtomically`).
5. **Private notifications**: Dispatches `ASSIGNMENT_CHANGED` emails to remaining active participants without exposing the full mapping.
