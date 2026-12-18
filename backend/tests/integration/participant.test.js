import { describe, test, expect } from '@jest/globals';
import request from 'supertest';
import app from '../../src/app.js';
import { createAuthenticatedUser } from '../helpers/testUtils.js';

describe('Participant Management Integration Tests', () => {
  test('Join event, prevent duplicate join, update own details, leave before draw', async () => {
    const rahul = await createAuthenticatedUser({ name: 'Rahul', email: 'rahul@example.com' });
    const amit = await createAuthenticatedUser({ name: 'Amit', email: 'amit@example.com', city: 'Delhi' });

    const eventRes = await request(app)
      .post('/api/v1/events')
      .set('Authorization', `Bearer ${rahul.accessToken}`)
      .send({
        eventName: 'College Secret Santa',
        budgetMin: 300,
        budgetMax: 800,
        exchangeDate: '2026-12-25',
        joinDeadline: '2026-12-22'
      });
    const { eventId, invitation } = eventRes.body.data;

    const joinRes = await request(app)
      .post(`/api/v1/events/${eventId}/join`)
      .set('Authorization', `Bearer ${amit.accessToken}`)
      .send({ inviteCode: invitation.inviteCode });
    expect(joinRes.status).toBe(201);
    expect(joinRes.body.data.status).toBe('ACTIVE');

    const dupJoinRes = await request(app)
      .post(`/api/v1/events/${eventId}/join`)
      .set('Authorization', `Bearer ${amit.accessToken}`)
      .send({ inviteCode: invitation.inviteCode });
    expect(dupJoinRes.status).toBe(409);
    expect(dupJoinRes.body.error.code).toBe('DUPLICATE_PARTICIPANT');

    const listRes = await request(app)
      .get(`/api/v1/events/${eventId}/participants`)
      .set('Authorization', `Bearer ${amit.accessToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(2);

    const patchRes = await request(app)
      .patch(`/api/v1/events/${eventId}/participants/me`)
      .set('Authorization', `Bearer ${amit.accessToken}`)
      .send({ city: 'Pune' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.city).toBe('Pune');

    const leaveRes = await request(app)
      .post(`/api/v1/events/${eventId}/leave`)
      .set('Authorization', `Bearer ${amit.accessToken}`);
    expect(leaveRes.status).toBe(200);
    expect(leaveRes.body.data.status).toBe('LEFT');
    expect(leaveRes.body.data.reassigned).toBe(false);
  });

  test('Join by invite code route and reject join after registration closed', async () => {
    const rahul = await createAuthenticatedUser({ name: 'Rahul', email: 'rahul@example.com' });
    const priya = await createAuthenticatedUser({ name: 'Priya', email: 'priya@example.com' });
    const sneha = await createAuthenticatedUser({ name: 'Sneha', email: 'sneha@example.com' });

    const eventRes = await request(app)
      .post('/api/v1/events')
      .set('Authorization', `Bearer ${rahul.accessToken}`)
      .send({
        eventName: 'Office Exchange',
        budgetMin: 500,
        budgetMax: 1000,
        exchangeDate: '2026-12-28',
        joinDeadline: '2026-12-24'
      });
    const { eventId, invitation } = eventRes.body.data;

    const codeJoin = await request(app)
      .post('/api/v1/events/join')
      .set('Authorization', `Bearer ${priya.accessToken}`)
      .send({ inviteCode: invitation.inviteCode });
    expect(codeJoin.status).toBe(201);

    await request(app)
      .post(`/api/v1/events/${eventId}/close-registration`)
      .set('Authorization', `Bearer ${rahul.accessToken}`);

    const lateJoin = await request(app)
      .post(`/api/v1/events/${eventId}/join`)
      .set('Authorization', `Bearer ${sneha.accessToken}`)
      .send({ inviteCode: invitation.inviteCode });
    expect(lateJoin.status).toBe(409);
  });
});
