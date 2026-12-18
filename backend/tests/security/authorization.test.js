import { describe, test, expect } from '@jest/globals';
import request from 'supertest';
import app from '../../src/app.js';
import { createAuthenticatedUser } from '../helpers/testUtils.js';

describe('Role-Based Access Control & Authorization Security Tests', () => {
  test('Participants cannot perform organizer actions or modify other users restrictions/events', async () => {
    const organizer = await createAuthenticatedUser({ name: 'Organizer', email: 'org@example.com' });
    const participant = await createAuthenticatedUser({ name: 'Participant', email: 'part@example.com' });
    const other = await createAuthenticatedUser({ name: 'Other', email: 'other@example.com' });
    const outsider = await createAuthenticatedUser({ name: 'Outsider', email: 'out@example.com' });

    const eventRes = await request(app)
      .post('/api/v1/events')
      .set('Authorization', `Bearer ${organizer.accessToken}`)
      .send({
        eventName: 'Security Test Event',
        budgetMin: 500,
        budgetMax: 1000,
        exchangeDate: '2026-12-25',
        joinDeadline: '2026-12-20'
      });
    const { eventId, invitation } = eventRes.body.data;

    for (const u of [participant, other]) {
      await request(app)
        .post(`/api/v1/events/${eventId}/join`)
        .set('Authorization', `Bearer ${u.accessToken}`)
        .send({ inviteCode: invitation.inviteCode });
    }

    const drawAttempt = await request(app)
      .post(`/api/v1/events/${eventId}/draw`)
      .set('Authorization', `Bearer ${participant.accessToken}`);
    expect(drawAttempt.status).toBe(403);

    const reassignAttempt = await request(app)
      .post(`/api/v1/events/${eventId}/reassign`)
      .set('Authorization', `Bearer ${participant.accessToken}`)
      .send({});
    expect(reassignAttempt.status).toBe(403);

    const closeAttempt = await request(app)
      .post(`/api/v1/events/${eventId}/close-registration`)
      .set('Authorization', `Bearer ${participant.accessToken}`);
    expect(closeAttempt.status).toBe(403);

    const cancelAttempt = await request(app)
      .delete(`/api/v1/events/${eventId}`)
      .set('Authorization', `Bearer ${participant.accessToken}`);
    expect(cancelAttempt.status).toBe(403);

    const dashAttempt = await request(app)
      .get(`/api/v1/events/${eventId}/dashboard`)
      .set('Authorization', `Bearer ${participant.accessToken}`);
    expect(dashAttempt.status).toBe(403);

    const auditAttempt = await request(app)
      .get(`/api/v1/events/${eventId}/audit-logs`)
      .set('Authorization', `Bearer ${participant.accessToken}`);
    expect(auditAttempt.status).toBe(403);

    const restRes = await request(app)
      .post(`/api/v1/events/${eventId}/restrictions`)
      .set('Authorization', `Bearer ${other.accessToken}`)
      .send({ cannotDrawUserId: organizer.user.userId });
    expect(restRes.status).toBe(201);
    const restrictionId = restRes.body.data.restrictionId;

    const delRestAttempt = await request(app)
      .delete(`/api/v1/events/${eventId}/restrictions/${restrictionId}`)
      .set('Authorization', `Bearer ${participant.accessToken}`);
    expect(delRestAttempt.status).toBe(403);

    const selfRest = await request(app)
      .post(`/api/v1/events/${eventId}/restrictions`)
      .set('Authorization', `Bearer ${participant.accessToken}`)
      .send({ cannotDrawUserId: participant.user.userId });
    expect(selfRest.status).toBe(400);

    const outsiderEvent = await request(app)
      .get(`/api/v1/events/${eventId}`)
      .set('Authorization', `Bearer ${outsider.accessToken}`);
    expect(outsiderEvent.status).toBe(403);

    const outsiderParts = await request(app)
      .get(`/api/v1/events/${eventId}/participants`)
      .set('Authorization', `Bearer ${outsider.accessToken}`);
    expect(outsiderParts.status).toBe(403);

    const outsiderDrawStatus = await request(app)
      .get(`/api/v1/events/${eventId}/draw-status`)
      .set('Authorization', `Bearer ${outsider.accessToken}`);
    expect(outsiderDrawStatus.status).toBe(403);
  });
});
