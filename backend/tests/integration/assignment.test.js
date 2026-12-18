import { describe, test, expect } from '@jest/globals';
import request from 'supertest';
import app from '../../src/app.js';
import notificationService from '../../src/services/notification.service.js';
import { createAuthenticatedUser } from '../helpers/testUtils.js';

describe('Draw, Restrictions, Concurrency & Dynamic Dropout Integration Tests', () => {
  const setupFiveParticipantEvent = async () => {
    const rahul = await createAuthenticatedUser({ name: 'Rahul', email: 'rahul@example.com', city: 'Kolkata' });
    const amit = await createAuthenticatedUser({ name: 'Amit', email: 'amit@example.com', city: 'Delhi' });
    const priya = await createAuthenticatedUser({ name: 'Priya', email: 'priya@example.com', city: 'Mumbai' });
    const sneha = await createAuthenticatedUser({ name: 'Sneha', email: 'sneha@example.com', city: 'Pune' });
    const arjun = await createAuthenticatedUser({ name: 'Arjun', email: 'arjun@example.com', city: 'Chennai' });

    const eventRes = await request(app)
      .post('/api/v1/events')
      .set('Authorization', `Bearer ${rahul.accessToken}`)
      .send({
        eventName: 'Winter Secret Santa 2026',
        budgetMin: 500,
        budgetMax: 1000,
        exchangeDate: '2026-12-25',
        joinDeadline: '2026-12-20'
      });

    const { eventId, invitation } = eventRes.body.data;
    const users = [rahul, amit, priya, sneha, arjun];

    for (const u of [amit, priya, sneha, arjun]) {
      await request(app)
        .post(`/api/v1/events/${eventId}/join`)
        .set('Authorization', `Bearer ${u.accessToken}`)
        .send({ inviteCode: invitation.inviteCode });
    }

    await request(app)
      .post(`/api/v1/events/${eventId}/restrictions`)
      .set('Authorization', `Bearer ${rahul.accessToken}`)
      .send({ cannotDrawUserId: priya.user.userId });

    await request(app)
      .post(`/api/v1/events/${eventId}/restrictions`)
      .set('Authorization', `Bearer ${amit.accessToken}`)
      .send({ cannotDrawUserId: rahul.user.userId });

    await request(app)
      .post(`/api/v1/events/${eventId}/restrictions`)
      .set('Authorization', `Bearer ${priya.accessToken}`)
      .send({ cannotDrawUserId: sneha.user.userId });

    return { eventId, rahul, amit, priya, sneha, arjun, users };
  };

  test('Full draw respects restrictions, dispatches isolated emails, and blocks duplicate draws', async () => {
    const { eventId, rahul, amit, priya, sneha, users } = await setupFiveParticipantEvent();

    notificationService.clearLocalOutbox();

    const drawRes = await request(app)
      .post(`/api/v1/events/${eventId}/draw`)
      .set('Authorization', `Bearer ${rahul.accessToken}`);
    expect(drawRes.status).toBe(201);
    expect(drawRes.body.data.drawVersion).toBe(1);
    expect(drawRes.body.data.participantCount).toBe(5);
    expect(drawRes.body.data.assignments).toBeUndefined();

    const dupDrawRes = await request(app)
      .post(`/api/v1/events/${eventId}/draw`)
      .set('Authorization', `Bearer ${rahul.accessToken}`);
    expect(dupDrawRes.status).toBe(409);

    const assignments = new Map();
    for (const u of users) {
      const res = await request(app)
        .get(`/api/v1/events/${eventId}/my-assignment`)
        .set('Authorization', `Bearer ${u.accessToken}`);
      expect(res.status).toBe(200);
      assignments.set(u.user.userId, res.body.data.recipient.userId);
    }

    const uniqueRecipients = new Set(assignments.values());
    expect(uniqueRecipients.size).toBe(5);
    for (const [giver, rec] of assignments.entries()) {
      expect(giver).not.toBe(rec);
    }

    expect(assignments.get(rahul.user.userId)).not.toBe(priya.user.userId);
    expect(assignments.get(amit.user.userId)).not.toBe(rahul.user.userId);
    expect(assignments.get(priya.user.userId)).not.toBe(sneha.user.userId);

    const assignmentEmails = notificationService.localOutbox.filter((e) =>
      e.subject.includes('Your Secret Santa Assignment')
    );
    expect(assignmentEmails).toHaveLength(5);
    for (const email of assignmentEmails) {
      const owner = users.find((u) => u.user.email === email.to);
      const expectedRecId = assignments.get(owner.user.userId);
      const expectedRec = users.find((u) => u.user.userId === expectedRecId);
      expect(email.textBody).toContain(expectedRec.user.name);
    }
  });

  test('Concurrent draw requests only allow one draw execution via DynamoDB version locking', async () => {
    const { eventId, rahul } = await setupFiveParticipantEvent();

    const [res1, res2, res3] = await Promise.all([
      request(app).post(`/api/v1/events/${eventId}/draw`).set('Authorization', `Bearer ${rahul.accessToken}`),
      request(app).post(`/api/v1/events/${eventId}/draw`).set('Authorization', `Bearer ${rahul.accessToken}`),
      request(app).post(`/api/v1/events/${eventId}/draw`).set('Authorization', `Bearer ${rahul.accessToken}`)
    ]);

    const statuses = [res1.status, res2.status, res3.status];
    expect(statuses.filter((s) => s === 201)).toHaveLength(1);
    expect(statuses.filter((s) => s === 409)).toHaveLength(2);
  });

  test('Dynamic dropout after draw reassigns remaining participants atomically & handles multiple dropouts', async () => {
    const { eventId, rahul, amit, priya, sneha, arjun } = await setupFiveParticipantEvent();

    await request(app)
      .post(`/api/v1/events/${eventId}/draw`)
      .set('Authorization', `Bearer ${rahul.accessToken}`);

    const dropoutRes = await request(app)
      .post(`/api/v1/events/${eventId}/leave`)
      .set('Authorization', `Bearer ${sneha.accessToken}`);
    expect(dropoutRes.status).toBe(200);
    expect(dropoutRes.body.data.reassigned).toBe(true);
    expect(dropoutRes.body.data.drawVersion).toBe(2);
    expect(dropoutRes.body.data.remainingActiveCount).toBe(4);

    const snehaAssignRes = await request(app)
      .get(`/api/v1/events/${eventId}/my-assignment`)
      .set('Authorization', `Bearer ${sneha.accessToken}`);
    expect(snehaAssignRes.status).toBe(403);

    const remaining = [rahul, amit, priya, arjun];
    const v2Recipients = new Set();
    for (const u of remaining) {
      const res = await request(app)
        .get(`/api/v1/events/${eventId}/my-assignment`)
        .set('Authorization', `Bearer ${u.accessToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data.drawVersion).toBe(2);
      expect(res.body.data.recipient.userId).not.toBe(sneha.user.userId);
      expect(res.body.data.recipient.userId).not.toBe(u.user.userId);
      v2Recipients.add(res.body.data.recipient.userId);
    }
    expect(v2Recipients.size).toBe(4);

    const drop2 = await request(app)
      .post(`/api/v1/events/${eventId}/leave`)
      .set('Authorization', `Bearer ${arjun.accessToken}`);
    expect(drop2.status).toBe(200);
    expect(drop2.body.data.drawVersion).toBe(3);
    expect(drop2.body.data.remainingActiveCount).toBe(3);

    const drop3 = await request(app)
      .post(`/api/v1/events/${eventId}/leave`)
      .set('Authorization', `Bearer ${priya.accessToken}`);
    expect(drop3.status).toBe(422);
    expect(drop3.body.error.code).toBe('IMPOSSIBLE_MATCHING');
  });

  test('Concurrent dropout requests do not corrupt assignments', async () => {
    const { eventId, rahul, sneha, arjun } = await setupFiveParticipantEvent();

    await request(app)
      .post(`/api/v1/events/${eventId}/draw`)
      .set('Authorization', `Bearer ${rahul.accessToken}`);

    const [leave1, leave2] = await Promise.all([
      request(app).post(`/api/v1/events/${eventId}/leave`).set('Authorization', `Bearer ${sneha.accessToken}`),
      request(app).post(`/api/v1/events/${eventId}/leave`).set('Authorization', `Bearer ${arjun.accessToken}`)
    ]);

    const statuses = [leave1.status, leave2.status];
    expect(statuses).toContain(200);
    expect(statuses.every((s) => s === 200 || s === 409)).toBe(true);
  });

  test('Frozen draw blocks participant self-dropout until organizer overrides', async () => {
    const { eventId, rahul, sneha } = await setupFiveParticipantEvent();

    await request(app)
      .post(`/api/v1/events/${eventId}/draw`)
      .set('Authorization', `Bearer ${rahul.accessToken}`);

    await request(app)
      .patch(`/api/v1/events/${eventId}`)
      .set('Authorization', `Bearer ${rahul.accessToken}`)
      .send({ drawFrozen: true });

    const blockedLeave = await request(app)
      .post(`/api/v1/events/${eventId}/leave`)
      .set('Authorization', `Bearer ${sneha.accessToken}`);
    expect(blockedLeave.status).toBe(409);
    expect(blockedLeave.body.error.code).toBe('DRAW_FROZEN');

    const orgReassign = await request(app)
      .post(`/api/v1/events/${eventId}/reassign`)
      .set('Authorization', `Bearer ${rahul.accessToken}`)
      .send({ dropoutUserId: sneha.user.userId, forceReassign: true });
    expect(orgReassign.status).toBe(200);
    expect(orgReassign.body.data.drawVersion).toBe(2);
  });
});
