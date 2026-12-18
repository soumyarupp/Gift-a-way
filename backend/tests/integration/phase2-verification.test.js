import { describe, test, expect, beforeEach } from '@jest/globals';
import request from 'supertest';
import app from '../../src/app.js';
import env from '../../src/config/env.js';
import { v1Store } from '../../src/v1/v1.store.js';
import { v1Repository } from '../../src/v1/v1.repository.js';
import { runScheduledReminders } from '../../src/scheduled/reminder.js';
import notificationService from '../../src/services/notification.service.js';
import auditRepository from '../../src/repositories/audit.repository.js';
import { generateSecretSantaDraw, validateMatching } from '../../src/algorithms/matching.algorithm.js';
import { computeDropoutReassignment } from '../../src/algorithms/reassignment.algorithm.js';
import { createAuthenticatedUser } from '../helpers/testUtils.js';

describe('Phase 2 & 3 Complete Feature Verification', () => {
  beforeEach(() => {
    v1Store.reset();
    notificationService.clearLocalOutbox();
  });

  describe('1. Authentication & Authorization (/api/v1 & /v1)', () => {
    test('/api/v1 supports register, email verification, resend code, login, refresh, logout, forgot & reset password', async () => {
      const regRes = await request(app).post('/api/v1/auth/register').send({
        name: 'Verify User',
        email: 'verify.user@example.com',
        password: 'Password123',
        city: 'Mumbai'
      });
      expect(regRes.status).toBe(201);
      expect(regRes.body.data.userConfirmed).toBe(false);
      const firstCode = regRes.body.data.localVerificationCode;
      expect(firstCode).toMatch(/^\d{6}$/);

      // Unverified login blocked
      const unverifiedLogin = await request(app).post('/api/v1/auth/login').send({
        email: 'verify.user@example.com',
        password: 'Password123'
      });
      expect(unverifiedLogin.status).toBe(403);

      // Resend verification code
      const resendRes = await request(app).post('/api/v1/auth/resend-verification').send({
        email: 'verify.user@example.com'
      });
      expect(resendRes.status).toBe(200);
      const newCode = resendRes.body.data.localVerificationCode;
      expect(newCode).toMatch(/^\d{6}$/);

      // Wrong code rejected
      const badVerify = await request(app).post('/api/v1/auth/verify-email').send({
        email: 'verify.user@example.com',
        code: '000000'
      });
      expect(badVerify.status).toBe(400);

      // Correct code succeeds
      const goodVerify = await request(app).post('/api/v1/auth/verify-email').send({
        email: 'verify.user@example.com',
        code: newCode
      });
      expect(goodVerify.status).toBe(200);
      expect(goodVerify.body.data.confirmed).toBe(true);

      // Login succeeds
      const loginRes = await request(app).post('/api/v1/auth/login').send({
        email: 'verify.user@example.com',
        password: 'Password123'
      });
      expect(loginRes.status).toBe(200);
      const { accessToken, refreshToken } = loginRes.body.data.tokens;

      // Refresh succeeds
      const refreshRes = await request(app).post('/api/v1/auth/refresh').send({ refreshToken });
      expect(refreshRes.status).toBe(200);
      expect(refreshRes.body.data.accessToken).toBeTruthy();

      // Forgot & reset password
      const forgotRes = await request(app)
        .post('/api/v1/auth/forgot-password')
        .send({ email: 'verify.user@example.com' });
      expect(forgotRes.status).toBe(200);
      const resetCode = forgotRes.body.data.localResetCode;
      expect(resetCode).toMatch(/^\d{6}$/);

      const resetRes = await request(app)
        .post('/api/v1/auth/reset-password')
        .send({ email: 'verify.user@example.com', code: resetCode, newPassword: 'NewPassword456' });
      expect(resetRes.status).toBe(200);

      const newPassLogin = await request(app).post('/api/v1/auth/login').send({
        email: 'verify.user@example.com',
        password: 'NewPassword456'
      });
      expect(newPassLogin.status).toBe(200);

      // Logout revokes token
      const logoutRes = await request(app)
        .post('/api/v1/auth/logout')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ refreshToken });
      expect(logoutRes.status).toBe(200);

      const postLogout = await request(app)
        .get('/api/v1/users/me')
        .set('Authorization', `Bearer ${accessToken}`);
      expect(postLogout.status).toBe(401);
    });

    test('/v1 supports email verification, forgot/reset password, refresh & logout', async () => {
      const regRes = await request(app).post('/v1/auth/register').send({
        name: 'V1 Verified User',
        email: 'v1.verify@example.com',
        password: 'Password123',
        role: 'participant',
        requireVerification: true
      });
      expect(regRes.status).toBe(201);
      expect(regRes.body.requiresVerification).toBe(true);
      expect(regRes.body.accessToken).toBeUndefined();

      // Unverified login blocked
      const preVerifyLogin = await request(app).post('/v1/auth/login').send({
        email: 'v1.verify@example.com',
        password: 'Password123'
      });
      expect(preVerifyLogin.status).toBe(403);

      // Verify email
      const verifyRes = await request(app).post('/v1/auth/verify-email').send({
        email: 'v1.verify@example.com',
        code: regRes.body.localVerificationCode
      });
      expect(verifyRes.status).toBe(200);
      expect(verifyRes.body.confirmed).toBe(true);

      // Forgot & reset password
      const forgotRes = await request(app)
        .post('/v1/auth/forgot-password')
        .send({ email: 'v1.verify@example.com' });
      expect(forgotRes.status).toBe(200);

      const resetRes = await request(app).post('/v1/auth/reset-password').send({
        email: 'v1.verify@example.com',
        code: forgotRes.body.localResetCode,
        newPassword: 'ResetPassword99'
      });
      expect(resetRes.status).toBe(200);

      // Login with new password
      const loginRes = await request(app).post('/v1/auth/login').send({
        email: 'v1.verify@example.com',
        password: 'ResetPassword99'
      });
      expect(loginRes.status).toBe(200);
      const { accessToken, refreshToken } = loginRes.body;

      // Refresh
      const refreshRes = await request(app).post('/v1/auth/refresh').send({ refreshToken });
      expect(refreshRes.status).toBe(200);
      expect(refreshRes.body.accessToken).toBeTruthy();

      // Logout revokes token
      const logoutRes = await request(app)
        .post('/v1/auth/logout')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ refreshToken });
      expect(logoutRes.status).toBe(200);

      const afterLogout = await request(app)
        .get('/v1/users/me')
        .set('Authorization', `Bearer ${accessToken}`);
      expect(afterLogout.status).toBe(401);
    });

    test('/v1 organizer isolation: Organizer B cannot view, update, delete, or read notifications for Organizer A event', async () => {
      const orgB = await request(app).post('/v1/auth/register').send({
        name: 'Organizer Beta',
        email: 'org.beta@test.io',
        password: 'Password123',
        role: 'organizer'
      });
      expect(orgB.status).toBe(201);

      const getRes = await request(app)
        .get('/v1/events/evt-1')
        .set('Authorization', `Bearer ${orgB.body.accessToken}`);
      expect(getRes.status).toBe(403);

      const putRes = await request(app)
        .put('/v1/events/evt-1')
        .set('Authorization', `Bearer ${orgB.body.accessToken}`)
        .send({ name: 'Hijacked' });
      expect(putRes.status).toBe(403);

      const delRes = await request(app)
        .delete('/v1/events/evt-1')
        .set('Authorization', `Bearer ${orgB.body.accessToken}`);
      expect(delRes.status).toBe(403);

      const orgBNotifs = await request(app)
        .get('/v1/notifications')
        .set('Authorization', `Bearer ${orgB.body.accessToken}`);
      expect(orgBNotifs.status).toBe(200);
      expect(orgBNotifs.body).toHaveLength(0);
    });
  });

  describe('2. Event Management, Deadlines & Budgets', () => {
    test('/api/v1 enforces joinDeadline <= exchangeDate and blocks joining after deadline passes', async () => {
      const org = await createAuthenticatedUser({ name: 'Org', email: 'org.dl@example.com' });
      const part = await createAuthenticatedUser({ name: 'Part', email: 'part.dl@example.com' });

      const badDates = await request(app)
        .post('/api/v1/events')
        .set('Authorization', `Bearer ${org.accessToken}`)
        .send({
          eventName: 'Invalid Dates Event',
          budgetMin: 100,
          budgetMax: 500,
          exchangeDate: '2026-12-10',
          joinDeadline: '2026-12-20'
        });
      expect(badDates.status).toBe(400);

      const pastDeadlineEvent = await request(app)
        .post('/api/v1/events')
        .set('Authorization', `Bearer ${org.accessToken}`)
        .send({
          eventName: 'Expired Join Event',
          budgetMin: 100,
          budgetMax: 500,
          exchangeDate: '2026-12-25',
          joinDeadline: '2020-01-01'
        });
      expect(pastDeadlineEvent.status).toBe(201);

      const lateJoin = await request(app)
        .post(`/api/v1/events/${pastDeadlineEvent.body.data.eventId}/join`)
        .set('Authorization', `Bearer ${part.accessToken}`)
        .send({ inviteCode: pastDeadlineEvent.body.data.invitation.inviteCode });
      expect(lateJoin.status).toBe(409);
      expect(lateJoin.body.error.code).toBe('JOIN_DEADLINE_PASSED');
    });

    test('/v1 enforces registrationDeadline <= eventDate, blocks expired join, and enforces participantLimit', async () => {
      const orgLogin = await request(app)
        .post('/v1/auth/login')
        .send({ email: 'clara@northstar.io', password: 'demo-password' });
      const orgToken = orgLogin.body.accessToken;

      const badDates = await request(app)
        .post('/v1/events')
        .set('Authorization', `Bearer ${orgToken}`)
        .send({
          name: 'Bad Dates Event',
          eventDate: '2026-12-10',
          registrationDeadline: '2026-12-20',
          minBudget: 10,
          maxBudget: 50,
          participantLimit: 5
        });
      expect(badDates.status).toBe(400);

      const expiredEvt = await request(app)
        .post('/v1/events')
        .set('Authorization', `Bearer ${orgToken}`)
        .send({
          name: 'Expired Deadline Event',
          eventDate: '2026-12-25',
          registrationDeadline: '2020-01-01',
          minBudget: 10,
          maxBudget: 50,
          participantLimit: 5
        });
      expect(expiredEvt.status).toBe(201);

      const p1 = await request(app).post('/v1/auth/register').send({
        name: 'User One',
        email: 'u1@test.io',
        password: 'password123',
        role: 'participant'
      });

      const lateJoin = await request(app)
        .post('/v1/events/join')
        .set('Authorization', `Bearer ${p1.body.accessToken}`)
        .send({ inviteCode: expiredEvt.body.inviteCode });
      expect(lateJoin.status).toBe(409);
      expect(lateJoin.body.code).toBe('JOIN_DEADLINE_PASSED');

      // Open event with limit 2
      const openEvt = await request(app)
        .post('/v1/events')
        .set('Authorization', `Bearer ${orgToken}`)
        .send({
          name: 'Open Limited Event',
          eventDate: '2026-12-28',
          registrationDeadline: '2026-12-26',
          minBudget: 10,
          maxBudget: 50,
          participantLimit: 2
        });
      expect(openEvt.status).toBe(201);

      const p2 = await request(app).post('/v1/auth/register').send({
        name: 'User Two',
        email: 'u2@test.io',
        password: 'password123',
        role: 'participant'
      });
      const p3 = await request(app).post('/v1/auth/register').send({
        name: 'User Three',
        email: 'u3@test.io',
        password: 'password123',
        role: 'participant'
      });

      expect(
        (
          await request(app)
            .post('/v1/events/join')
            .set('Authorization', `Bearer ${p1.body.accessToken}`)
            .send({ inviteCode: openEvt.body.inviteCode })
        ).status
      ).toBe(200);
      expect(
        (
          await request(app)
            .post('/v1/events/join')
            .set('Authorization', `Bearer ${p2.body.accessToken}`)
            .send({ inviteCode: openEvt.body.inviteCode })
        ).status
      ).toBe(200);
      expect(
        (
          await request(app)
            .post('/v1/events/join')
            .set('Authorization', `Bearer ${p3.body.accessToken}`)
            .send({ inviteCode: openEvt.body.inviteCode })
        ).status
      ).toBe(409);
    });
  });

  describe('3. Matching Algorithm, Concurrency & Dropout Edge Cases', () => {
    test.each([2, 3, 4, 5, 10, 25, 60, 100])(
      'generateSecretSantaDraw produces valid bijection for N=%i participants',
      (count) => {
        const participants = Array.from({ length: count }, (_, i) => ({
          userId: `U_${i + 1}`,
          name: `Member ${i + 1}`,
          status: 'ACTIVE'
        }));
        const restrictions =
          count >= 4
            ? [
                { userId: 'U_1', cannotDrawUserId: 'U_2' },
                { userId: 'U_2', cannotDrawUserId: 'U_1' }
              ]
            : [];

        const pairs = generateSecretSantaDraw(participants, restrictions);
        expect(pairs).toHaveLength(count);
        expect(validateMatching(pairs, participants, restrictions)).toBe(true);
      }
    );

    test('generateSecretSantaDraw rejects N=0 and N=1', () => {
      expect(() => generateSecretSantaDraw([], [])).toThrow(/At least 2/);
      expect(() =>
        generateSecretSantaDraw([{ userId: 'U_1', name: 'Solo', status: 'ACTIVE' }], [])
      ).toThrow(/At least 2/);
    });

    test('computeDropoutReassignment handles 2-cycle dropout in N=4 and impossible N=2->1 dropout', () => {
      const four = [
        { userId: 'A', name: 'A', status: 'ACTIVE' },
        { userId: 'B', name: 'B', status: 'ACTIVE' },
        { userId: 'C', name: 'C', status: 'ACTIVE' },
        { userId: 'D', name: 'D', status: 'ACTIVE' }
      ];
      const reassigned = computeDropoutReassignment({
        participants: four,
        restrictions: [{ userId: 'A', cannotDrawUserId: 'C' }],
        dropoutUserId: 'B'
      });
      expect(reassigned.assignments).toHaveLength(3);
      expect(
        validateMatching(
          reassigned.assignments,
          reassigned.remainingActive,
          [{ userId: 'A', cannotDrawUserId: 'C' }],
          ['B']
        )
      ).toBe(true);

      const two = [
        { userId: 'A', name: 'A', status: 'ACTIVE' },
        { userId: 'B', name: 'B', status: 'ACTIVE' }
      ];
      expect(() =>
        computeDropoutReassignment({ participants: two, restrictions: [], dropoutUserId: 'B' })
      ).toThrow(/fewer than 2 active participants/i);
    });

    test('/v1 prevents duplicate draws and concurrent draw corruption via DynamoDB version locking', async () => {
      const orgLogin = await request(app)
        .post('/v1/auth/login')
        .send({ email: 'clara@northstar.io', password: 'demo-password' });
      const orgToken = orgLogin.body.accessToken;

      // evt-2 is seeded as Registration Open with 5 Registered participants
      const [r1, r2, r3] = await Promise.all([
        request(app).post('/v1/events/evt-2/matching/generate').set('Authorization', `Bearer ${orgToken}`),
        request(app).post('/v1/events/evt-2/matching/generate').set('Authorization', `Bearer ${orgToken}`),
        request(app).post('/v1/events/evt-2/matching/generate').set('Authorization', `Bearer ${orgToken}`)
      ]);

      const statuses = [r1.status, r2.status, r3.status];
      expect(statuses.filter((s) => s === 200)).toHaveLength(1);
      expect(statuses.filter((s) => s === 409)).toHaveLength(2);

      // Subsequent draw also blocked with 409
      const dupRes = await request(app)
        .post('/v1/events/evt-2/matching/generate')
        .set('Authorization', `Bearer ${orgToken}`);
      expect(dupRes.status).toBe(409);

      // Concurrent dropout on evt-1 for same participant only succeeds once
      const [d1, d2] = await Promise.all([
        request(app)
          .post('/v1/events/evt-1/dropout')
          .set('Authorization', `Bearer ${orgToken}`)
          .send({ participantId: 'p-8', reason: 'Travel' }),
        request(app)
          .post('/v1/events/evt-1/dropout')
          .set('Authorization', `Bearer ${orgToken}`)
          .send({ participantId: 'p-8', reason: 'Travel' })
      ]);
      const dropoutStatuses = [d1.status, d2.status];
      expect(dropoutStatuses.filter((s) => s === 200)).toHaveLength(1);
      expect(dropoutStatuses.filter((s) => s === 409)).toHaveLength(1);
    });
  });

  describe('4. Notifications, Scheduled Reminders & Email Failure Handling', () => {
    test('/api/v1 & /v1 dispatch invitation, assignment, reminder emails, and EventBridge scheduled reminders', async () => {
      const rahul = await createAuthenticatedUser({ name: 'Rahul', email: 'rahul.notif@example.com' });
      const amit = await createAuthenticatedUser({ name: 'Amit', email: 'amit.notif@example.com' });

      const evtRes = await request(app)
        .post('/api/v1/events')
        .set('Authorization', `Bearer ${rahul.accessToken}`)
        .send({
          eventName: 'Notification Test Exchange',
          budgetMin: 200,
          budgetMax: 600,
          exchangeDate: '2026-12-25',
          joinDeadline: '2026-12-20'
        });
      const { eventId, invitation } = evtRes.body.data;

      const inviteRes = await request(app)
        .post(`/api/v1/events/${eventId}/invite`)
        .set('Authorization', `Bearer ${rahul.accessToken}`)
        .send({ emails: ['amit.notif@example.com', 'guest.notif@example.com'] });
      expect(inviteRes.status).toBe(200);
      expect(inviteRes.body.data.results.every((r) => r.status === 'SENT')).toBe(true);

      await request(app)
        .post(`/api/v1/events/${eventId}/join`)
        .set('Authorization', `Bearer ${amit.accessToken}`)
        .send({ inviteCode: invitation.inviteCode });

      const drawRes = await request(app)
        .post(`/api/v1/events/${eventId}/draw`)
        .set('Authorization', `Bearer ${rahul.accessToken}`);
      expect(drawRes.status).toBe(201);

      const remindRes = await request(app)
        .post(`/api/v1/events/${eventId}/remind`)
        .set('Authorization', `Bearer ${rahul.accessToken}`);
      expect(remindRes.status).toBe(200);
      expect(remindRes.body.data.sentTo).toBe(2);

      // Test EventBridge scheduled reminder handler for /v1 events on 2026-12-23 (1 day before evt-1 on 2026-12-24)
      await request(app)
        .post('/v1/auth/login')
        .send({ email: 'clara@northstar.io', password: 'demo-password' });
      notificationService.clearLocalOutbox();

      const firstRun = await runScheduledReminders(new Date('2026-12-23T09:00:00Z'));
      expect(firstRun.eventsProcessed).toBeGreaterThanOrEqual(1);
      expect(firstRun.remindersSent).toBeGreaterThanOrEqual(8);

      // Idempotent on same day: second run sends 0 duplicate reminders
      const secondRun = await runScheduledReminders(new Date('2026-12-23T15:00:00Z'));
      expect(secondRun.remindersSent).toBe(0);
    });

    test('Email failure does not crash or roll back draw and records FAILED status with retries', async () => {
      const rahul = await createAuthenticatedUser({ name: 'Rahul', email: 'rahul.fail@example.com' });
      const amit = await createAuthenticatedUser({ name: 'Amit', email: 'amit.fail@example.com' });

      const evtRes = await request(app)
        .post('/api/v1/events')
        .set('Authorization', `Bearer ${rahul.accessToken}`)
        .send({
          eventName: 'Email Failure Resilience Test',
          budgetMin: 200,
          budgetMax: 600,
          exchangeDate: '2026-12-25',
          joinDeadline: '2026-12-20'
        });
      const { eventId, invitation } = evtRes.body.data;

      await request(app)
        .post(`/api/v1/events/${eventId}/join`)
        .set('Authorization', `Bearer ${amit.accessToken}`)
        .send({ inviteCode: invitation.inviteCode });

      const origPush = notificationService.localOutbox.push;
      notificationService.localOutbox.push = () => {
        throw new Error('Simulated SES throttling error');
      };

      try {
        const remindRes = await request(app)
          .post(`/api/v1/events/${eventId}/remind`)
          .set('Authorization', `Bearer ${rahul.accessToken}`);
        expect(remindRes.status).toBe(200);
        expect(remindRes.body.data.results).toHaveLength(2);
        expect(remindRes.body.data.results.every((r) => r.status === 'FAILED')).toBe(true);
        expect(remindRes.body.data.results.every((r) => r.attempts === 2)).toBe(true);

        const storedNotifs = await auditRepository.listNotifications(eventId);
        const failedNotifs = storedNotifs.filter((n) => n.status === 'FAILED');
        expect(failedNotifs).toHaveLength(2);
        expect(failedNotifs[0].lastError).toContain('Simulated SES throttling error');
      } finally {
        notificationService.localOutbox.push = origPush;
        expect(env.emailMode).toBe('local');
      }
    });
  });

  describe('5. /v1 Privacy, Wishlist & Restriction Checks', () => {
    test('/v1 participant cannot see another event details, cannot read cross-event wishlist, and can CRUD own wishlist', async () => {
      const partLogin = await request(app)
        .post('/v1/auth/login')
        .send({ email: 'liam@northstar.io', password: 'demo-password' });
      const partToken = partLogin.body.accessToken;

      const forbiddenEvent = await request(app)
        .get('/v1/events/evt-3')
        .set('Authorization', `Bearer ${partToken}`);
      expect(forbiddenEvent.status).toBe(403);

      const forbiddenAssign = await request(app)
        .get('/v1/assignments/me?eventId=evt-3')
        .set('Authorization', `Bearer ${partToken}`);
      expect(forbiddenAssign.status).toBe(403);

      const forbiddenWishlist = await request(app)
        .get('/v1/wishlists/me?eventId=evt-3')
        .set('Authorization', `Bearer ${partToken}`);
      expect(forbiddenWishlist.status).toBe(403);

      const addWish = await request(app)
        .put('/v1/wishlists/me')
        .set('Authorization', `Bearer ${partToken}`)
        .send({
          eventId: 'evt-1',
          preferencesNote: 'Updated note',
          items: [
            { id: 'i1', title: 'Book', description: 'Sci-fi', category: 'Books', estimatedPrice: 20, priority: 'Must Have' },
            { id: 'i2', title: 'Mug', description: 'Ceramic', category: 'Cozy & Home', estimatedPrice: 25, priority: 'Would Love' }
          ]
        });
      expect(addWish.status).toBe(200);
      expect(addWish.body.items).toHaveLength(2);

      const editDelWish = await request(app)
        .put('/v1/wishlists/me')
        .set('Authorization', `Bearer ${partToken}`)
        .send({
          eventId: 'evt-1',
          preferencesNote: 'Edited note',
          items: [
            { id: 'i1', title: 'Hardcover Book', description: 'Sci-fi', category: 'Books', estimatedPrice: 28, priority: 'Must Have' }
          ]
        });
      expect(editDelWish.status).toBe(200);
      expect(editDelWish.body.items).toHaveLength(1);
      expect(editDelWish.body.items[0].title).toBe('Hardcover Book');
      expect(editDelWish.body.status).toBe('In Progress');
    });

    test('/v1 restriction CRUD, post-draw lock, and impossible matching/dropout scenarios', async () => {
      const orgLogin = await request(app)
        .post('/v1/auth/login')
        .send({ email: 'clara@northstar.io', password: 'demo-password' });
      const orgToken = orgLogin.body.accessToken;

      const evtRes = await request(app)
        .post('/v1/events')
        .set('Authorization', `Bearer ${orgToken}`)
        .send({
          name: 'Impossible Matching Test',
          eventDate: '2026-12-25',
          registrationDeadline: '2026-12-20',
          minBudget: 15,
          maxBudget: 40,
          participantLimit: 10
        });
      const eventId = evtRes.body.id;

      const p1 = await request(app)
        .post(`/v1/events/${eventId}/participants`)
        .set('Authorization', `Bearer ${orgToken}`)
        .send({ name: 'P1', email: 'p1@imp.io', department: 'A' });
      const p2 = await request(app)
        .post(`/v1/events/${eventId}/participants`)
        .set('Authorization', `Bearer ${orgToken}`)
        .send({ name: 'P2', email: 'p2@imp.io', department: 'B' });
      const p3 = await request(app)
        .post(`/v1/events/${eventId}/participants`)
        .set('Authorization', `Bearer ${orgToken}`)
        .send({ name: 'P3', email: 'p3@imp.io', department: 'C' });

      const r1 = await request(app)
        .post(`/v1/events/${eventId}/restrictions`)
        .set('Authorization', `Bearer ${orgToken}`)
        .send({ giverId: p1.body.id, recipientId: p2.body.id, reason: 'Rule 1' });
      const r2 = await request(app)
        .post(`/v1/events/${eventId}/restrictions`)
        .set('Authorization', `Bearer ${orgToken}`)
        .send({ giverId: p1.body.id, recipientId: p3.body.id, reason: 'Rule 2' });
      expect(r1.status).toBe(201);
      expect(r2.status).toBe(201);

      const badMatch = await request(app)
        .post(`/v1/events/${eventId}/matching/generate`)
        .set('Authorization', `Bearer ${orgToken}`);
      expect(badMatch.status).toBe(200);
      expect(badMatch.body.status).toBe('No Valid Matching');
      expect(badMatch.body.validation.hasPerfectMatching).toBe(false);

      const delRest = await request(app)
        .delete(`/v1/events/${eventId}/restrictions/${r2.body.id}`)
        .set('Authorization', `Bearer ${orgToken}`);
      expect(delRest.status).toBe(204);

      const goodMatch = await request(app)
        .post(`/v1/events/${eventId}/matching/generate`)
        .set('Authorization', `Bearer ${orgToken}`);
      expect(goodMatch.status).toBe(200);
      expect(goodMatch.body.status).toBe('Valid Perfect Matching');

      // Cannot modify restrictions after draw
      const lockedRest = await request(app)
        .post(`/v1/events/${eventId}/restrictions`)
        .set('Authorization', `Bearer ${orgToken}`)
        .send({ giverId: p2.body.id, recipientId: p1.body.id, reason: 'Late' });
      expect(lockedRest.status).toBe(409);

      // Dropout P3 -> impossible reassignment (P1 cannot draw P2)
      const badDropout = await request(app)
        .post(`/v1/events/${eventId}/dropout`)
        .set('Authorization', `Bearer ${orgToken}`)
        .send({ participantId: p3.body.id, reason: 'Sick' });
      expect(badDropout.status).toBe(200);
      expect(badDropout.body.reassignmentStatus).toBe('No Valid Reassignment');

      // Verify existing draw for P1 and P2 was NOT corrupted by failed reassignment
      const reloaded = await v1Repository.getEventById(eventId);
      expect(reloaded.matchingCompleted).toBe(true);
    });
  });
});
