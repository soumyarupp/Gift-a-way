import { describe, test, expect } from '@jest/globals';
import {
  generatePossibleRecipients,
  buildMatchingGraph,
  findAugmentingPath,
  generateMatching,
  validateMatching,
  generateSecretSantaDraw
} from '../../src/algorithms/matching.algorithm.js';

const makeParticipants = (names) =>
  names.map((name, idx) => ({
    userId: `USER_${idx + 1}`,
    name,
    status: 'ACTIVE'
  }));

describe('Secret Santa Matching Algorithm (Unit Tests)', () => {
  test('matches 2 participants with no restrictions', () => {
    const participants = makeParticipants(['Rahul', 'Priya']);
    const assignments = generateSecretSantaDraw(participants, []);

    expect(assignments).toHaveLength(2);
    expect(validateMatching(assignments, participants, [])).toBe(true);
    expect(assignments).toEqual(
      expect.arrayContaining([
        { giverId: 'USER_1', recipientId: 'USER_2' },
        { giverId: 'USER_2', recipientId: 'USER_1' }
      ])
    );
  });

  test('matches 5 participants with no restrictions', () => {
    const participants = makeParticipants(['Rahul', 'Amit', 'Priya', 'Sneha', 'Arjun']);
    const assignments = generateSecretSantaDraw(participants, []);

    expect(assignments).toHaveLength(5);
    expect(validateMatching(assignments, participants, [])).toBe(true);
  });

  test('matches 10 participants with multiple directed restrictions', () => {
    const participants = makeParticipants([
      'P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8', 'P9', 'P10'
    ]);
    const restrictions = [
      { userId: 'USER_1', cannotDrawUserId: 'USER_2' },
      { userId: 'USER_1', cannotDrawUserId: 'USER_3' },
      { userId: 'USER_2', cannotDrawUserId: 'USER_1' },
      { userId: 'USER_4', cannotDrawUserId: 'USER_5' },
      { userId: 'USER_6', cannotDrawUserId: 'USER_7' },
      { userId: 'USER_8', cannotDrawUserId: 'USER_9' },
      { userId: 'USER_10', cannotDrawUserId: 'USER_1' }
    ];

    const assignments = generateSecretSantaDraw(participants, restrictions);
    expect(assignments).toHaveLength(10);
    expect(validateMatching(assignments, participants, restrictions)).toBe(true);
  });

  test('respects directed restrictions asymmetrically (A cannot draw B does not forbid B -> A)', () => {
    const participants = makeParticipants(['A', 'B', 'C']);
    const restrictions = [
      { userId: 'USER_1', cannotDrawUserId: 'USER_2' },
      { userId: 'USER_2', cannotDrawUserId: 'USER_3' },
      { userId: 'USER_3', cannotDrawUserId: 'USER_1' }
    ];

    const assignments = generateSecretSantaDraw(participants, restrictions);
    expect(validateMatching(assignments, participants, restrictions)).toBe(true);
    expect(assignments).toEqual(
      expect.arrayContaining([
        { giverId: 'USER_1', recipientId: 'USER_3' },
        { giverId: 'USER_2', recipientId: 'USER_1' },
        { giverId: 'USER_3', recipientId: 'USER_2' }
      ])
    );
  });

  test('detects impossible matching when a participant has no eligible recipients', () => {
    const participants = makeParticipants(['Rahul', 'Priya', 'Amit']);
    const restrictions = [
      { userId: 'USER_1', cannotDrawUserId: 'USER_2' },
      { userId: 'USER_1', cannotDrawUserId: 'USER_3' }
    ];

    expect(() => generateSecretSantaDraw(participants, restrictions)).toThrow(
      /no eligible recipients|No valid Secret Santa matching/i
    );
  });

  test('detects impossible matching via Hall Marriage Theorem violation (2 givers share only 1 recipient)', () => {
    const participants = makeParticipants(['U1', 'U2', 'U3', 'U4']);
    const restrictions = [
      { userId: 'USER_1', cannotDrawUserId: 'USER_2' },
      { userId: 'USER_1', cannotDrawUserId: 'USER_4' },
      { userId: 'USER_2', cannotDrawUserId: 'USER_1' },
      { userId: 'USER_2', cannotDrawUserId: 'USER_4' }
    ];

    expect(() => generateSecretSantaDraw(participants, restrictions)).toThrow(
      /No valid Secret Santa matching exists/i
    );
  });

  test('backtracks out of a greedy dead end using augmenting paths', () => {
    const participants = makeParticipants(['U1', 'U2', 'U3', 'U4']);
    const graph = new Map([
      ['USER_1', ['USER_2', 'USER_3']],
      ['USER_2', ['USER_1', 'USER_4']],
      ['USER_3', ['USER_2']],
      ['USER_4', ['USER_1', 'USER_3']]
    ]);

    const recipientToGiver = new Map();
    expect(findAugmentingPath('USER_1', graph, recipientToGiver, new Set())).toBe(true);
    expect(findAugmentingPath('USER_2', graph, recipientToGiver, new Set())).toBe(true);
    expect(findAugmentingPath('USER_3', graph, recipientToGiver, new Set())).toBe(true);
    expect(findAugmentingPath('USER_4', graph, recipientToGiver, new Set())).toBe(true);

    const assignments = Array.from(recipientToGiver.entries()).map(([recipientId, giverId]) => ({
      giverId,
      recipientId
    }));
    expect(validateMatching(assignments, participants, [])).toBe(true);
  });

  test('produces varied valid outcomes across repeated draws', () => {
    const participants = makeParticipants(['P1', 'P2', 'P3', 'P4', 'P5', 'P6']);
    const signatures = new Set();

    for (let i = 0; i < 20; i += 1) {
      const assignments = generateSecretSantaDraw(participants, []);
      expect(validateMatching(assignments, participants, [])).toBe(true);
      const sig = assignments
        .slice()
        .sort((a, b) => a.giverId.localeCompare(b.giverId))
        .map((a) => `${a.giverId}->${a.recipientId}`)
        .join('|');
      signatures.add(sig);
    }

    expect(signatures.size).toBeGreaterThan(1);
  });

  test('handles large participant groups (60 participants with restrictions)', () => {
    const names = Array.from({ length: 60 }, (_, i) => `Member_${i + 1}`);
    const participants = makeParticipants(names);
    const restrictions = [];
    for (let i = 1; i <= 58; i += 2) {
      restrictions.push({ userId: `USER_${i}`, cannotDrawUserId: `USER_${i + 1}` });
    }

    const assignments = generateSecretSantaDraw(participants, restrictions);
    expect(assignments).toHaveLength(60);
    expect(validateMatching(assignments, participants, restrictions)).toBe(true);
  });

  test('throws error when fewer than 2 active participants are provided', () => {
    const single = makeParticipants(['OnlyOne']);
    expect(() => generateSecretSantaDraw(single, [])).toThrow(/At least 2 active participants/);
  });

  test('helper generatePossibleRecipients & buildMatchingGraph work accurately', () => {
    const participants = makeParticipants(['A', 'B', 'C']);
    const recipients = generatePossibleRecipients('USER_1', participants, new Set(['USER_2']));
    expect(recipients).toEqual(['USER_3']);

    const graph = buildMatchingGraph(participants, [{ userId: 'USER_1', cannotDrawUserId: 'USER_2' }]);
    expect(graph.get('USER_1')).toEqual(['USER_3']);
    expect(generateMatching(graph, ['USER_1', 'USER_2', 'USER_3'])).toHaveLength(3);
  });
});
