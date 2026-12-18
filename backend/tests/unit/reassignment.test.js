import { describe, test, expect } from '@jest/globals';
import {
  getActiveParticipants,
  generateNewMatching,
  validateReassignment,
  computeDropoutReassignment
} from '../../src/algorithms/reassignment.algorithm.js';

const makeParticipants = (specs) =>
  specs.map(([userId, name, status = 'ACTIVE']) => ({ userId, name, status }));

describe('Dynamic Dropout & Reassignment Algorithm (Unit Tests)', () => {
  test('filters active participants correctly', () => {
    const participants = makeParticipants([
      ['U1', 'Rahul', 'ACTIVE'],
      ['U2', 'Amit', 'INACTIVE'],
      ['U3', 'Priya', 'ACTIVE'],
      ['U4', 'Sneha', 'LEFT']
    ]);

    const active = getActiveParticipants(participants, ['U3']);
    expect(active.map((p) => p.userId)).toEqual(['U1']);
  });

  test('reassigns remaining participants when Sneha drops out after draw', () => {
    const participants = makeParticipants([
      ['U1', 'Rahul'],
      ['U2', 'Amit'],
      ['U3', 'Priya'],
      ['U4', 'Sneha'],
      ['U5', 'Arjun']
    ]);

    const restrictions = [
      { userId: 'U1', cannotDrawUserId: 'U3' },
      { userId: 'U2', cannotDrawUserId: 'U1' },
      { userId: 'U3', cannotDrawUserId: 'U4' }
    ];

    const result = computeDropoutReassignment({
      participants,
      restrictions,
      dropoutUserId: 'U4'
    });

    expect(result.remainingActive).toHaveLength(4);
    expect(result.assignments).toHaveLength(4);

    const allIds = result.assignments.flatMap((a) => [a.giverId, a.recipientId]);
    expect(allIds).not.toContain('U4');

    expect(
      validateReassignment(result.assignments, result.remainingActive, restrictions, ['U4'])
    ).toBe(true);
  });

  test('rejects reassignment when only 1 active participant remains', () => {
    const participants = makeParticipants([
      ['U1', 'Rahul', 'ACTIVE'],
      ['U2', 'Amit', 'ACTIVE'],
      ['U3', 'Priya', 'INACTIVE']
    ]);

    expect(() =>
      computeDropoutReassignment({
        participants,
        restrictions: [],
        dropoutUserId: 'U2'
      })
    ).toThrow(/fewer than 2 active participants remain/i);
  });

  test('detects impossible reassignment when dropout leaves infeasible restriction graph', () => {
    const participants = makeParticipants([
      ['U1', 'Rahul'],
      ['U2', 'Amit'],
      ['U3', 'Sneha']
    ]);
    const restrictions = [{ userId: 'U1', cannotDrawUserId: 'U2' }];

    expect(() =>
      computeDropoutReassignment({
        participants,
        restrictions,
        dropoutUserId: 'U3'
      })
    ).toThrow(/no eligible recipients|No valid Secret Santa matching/i);
  });

  test('validateReassignment throws if an inactive user appears in assignment', () => {
    const active = makeParticipants([
      ['U1', 'Rahul'],
      ['U2', 'Amit']
    ]);
    const badAssignments = [
      { giverId: 'U1', recipientId: 'U3' },
      { giverId: 'U3', recipientId: 'U1' }
    ];

    expect(() =>
      validateReassignment(badAssignments, active, [], ['U3'])
    ).toThrow(/Invalid or inactive/i);
  });

  test('generateNewMatching works directly for active subset', () => {
    const active = makeParticipants([
      ['U1', 'Rahul'],
      ['U2', 'Amit'],
      ['U3', 'Priya']
    ]);
    const assignments = generateNewMatching(active, []);
    expect(assignments).toHaveLength(3);
  });
});
