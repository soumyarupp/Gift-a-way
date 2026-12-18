import { describe, test, expect } from '@jest/globals';
import request from 'supertest';
import app from '../../src/app.js';

describe('Frontend-Compatible /v1 API Integration Tests', () => {
  test('Login with seeded demo credentials, register new participant, and accept demo tokens', async () => {
    const loginRes = await request(app)
      .post('/v1/auth/login')
      .send({ email: 'clara@northstar.io', password: 'demo-password', clientId: 'demo-app-client-id' });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user.role).toBe('organizer');
    expect(loginRes.body.idToken).toBeTruthy();
    expect(loginRes.body.expiresAt).toBeGreaterThan(Date.now());

    const badLogin = await request(app)
      .post('/v1/auth/login')
      .send({ email: 'clara@northstar.io', password: 'wrong-password' });
    expect(badLogin.status).toBe(401);
    expect(badLogin.body.message).toBeTruthy();

    const regRes = await request(app)
      .post('/v1/auth/register')
      .send({
        name: 'Alex Rivera',
        email: 'alex@northstar.io',
        password: 'password123',
        role: 'participant',
        department: 'Engineering',
        inviteCode: 'SNOW-ENG-2026'
      });
    expect(regRes.status).toBe(201);
    expect(regRes.body.user.email).toBe('alex@northstar.io');
    expect(regRes.body.idToken).toBeTruthy();

    const myEventsRes = await request(app)
      .get('/v1/events/me')
      .set('Authorization', `Bearer ${regRes.body.idToken}`);
    expect(myEventsRes.status).toBe(200);
    expect(myEventsRes.body.some((e) => e.id === 'evt-2')).toBe(true);

    // Backend /v1/auth/demo endpoint for quick role login & role switcher
    const demoRoleRes = await request(app)
      .post('/v1/auth/demo')
      .send({ role: 'organizer' });
    expect(demoRoleRes.status).toBe(200);
    expect(demoRoleRes.body.user.email).toBe('clara@northstar.io');
    expect(demoRoleRes.body.idToken).toBeTruthy();

    const demoEventsRes = await request(app)
      .get('/v1/events')
      .set('Authorization', `Bearer ${demoRoleRes.body.idToken}`);
    expect(demoEventsRes.status).toBe(200);
    expect(Array.isArray(demoEventsRes.body)).toBe(true);
    expect(demoEventsRes.body.length).toBeGreaterThanOrEqual(4);

    // User profile update persists across /v1/users/me and participant records
    const profileUpdate = await request(app)
      .put('/v1/users/me')
      .set('Authorization', `Bearer ${regRes.body.idToken}`)
      .send({
        name: 'Alex R.',
        department: 'Platform Core',
        bio: 'Updated bio',
        giftPreferences: 'Tea and books'
      });
    expect(profileUpdate.status).toBe(200);
    expect(profileUpdate.body.name).toBe('Alex R.');
    expect(profileUpdate.body.avatarInitials).toBe('AR');
    expect(profileUpdate.body.giftPreferences).toBe('Tea and books');
  });

  test('Organizer full lifecycle: events CRUD, participants, restrictions, smart matching & dropout', async () => {
    const orgLogin = await request(app)
      .post('/v1/auth/login')
      .send({ email: 'clara@northstar.io', password: 'demo-password' });
    const orgToken = orgLogin.body.idToken;

    const createEvt = await request(app)
      .post('/v1/events')
      .set('Authorization', `Bearer ${orgToken}`)
      .send({
        name: 'Winter Test Exchange',
        description: 'Testing end-to-end Secret Santa workflow',
        eventDate: '2026-12-24',
        registrationDeadline: '2026-12-20',
        minBudget: 20,
        maxBudget: 50,
        participantLimit: 10,
        location: 'Lounge'
      });
    expect(createEvt.status).toBe(201);
    const eventId = createEvt.body.id;
    expect(createEvt.body.inviteCode).toBeTruthy();

    const p1 = await request(app)
      .post(`/v1/events/${eventId}/participants`)
      .set('Authorization', `Bearer ${orgToken}`)
      .send({ name: 'Alice', email: 'alice@test.io', department: 'Design' });
    const p2 = await request(app)
      .post(`/v1/events/${eventId}/participants`)
      .set('Authorization', `Bearer ${orgToken}`)
      .send({ name: 'Bob', email: 'bob@test.io', department: 'Infra' });
    const p3 = await request(app)
      .post(`/v1/events/${eventId}/participants`)
      .set('Authorization', `Bearer ${orgToken}`)
      .send({ name: 'Charlie', email: 'charlie@test.io', department: 'QA' });
    const p4 = await request(app)
      .post(`/v1/events/${eventId}/participants`)
      .set('Authorization', `Bearer ${orgToken}`)
      .send({ name: 'Dana', email: 'dana@test.io', department: 'Ops' });
    expect(p1.status).toBe(201);
    expect(p4.status).toBe(201);

    const restRes = await request(app)
      .post(`/v1/events/${eventId}/restrictions`)
      .set('Authorization', `Bearer ${orgToken}`)
      .send({ giverId: p1.body.id, recipientId: p2.body.id, reason: 'Same team' });
    expect(restRes.status).toBe(201);

    const statusBefore = await request(app)
      .get(`/v1/events/${eventId}/matching/status`)
      .set('Authorization', `Bearer ${orgToken}`);
    expect(statusBefore.status).toBe(200);
    expect(statusBefore.body.status).toBe('Not Run');
    expect(statusBefore.body.validation.hasPerfectMatching).toBe(true);

    const genRes = await request(app)
      .post(`/v1/events/${eventId}/matching/generate`)
      .set('Authorization', `Bearer ${orgToken}`);
    expect(genRes.status).toBe(200);
    expect(genRes.body.status).toBe('Valid Perfect Matching');
    // Privacy invariant: assignments map must never be exposed
    expect(genRes.body.assignments).toBeUndefined();

    const dropoutRes = await request(app)
      .post(`/v1/events/${eventId}/dropout`)
      .set('Authorization', `Bearer ${orgToken}`)
      .send({ participantId: p3.body.id, reason: 'Travel' });
    expect(dropoutRes.status).toBe(200);
    expect(dropoutRes.body.reassignmentStatus).toBe('Success');

    const historyRes = await request(app)
      .get(`/v1/events/${eventId}/dropout/history`)
      .set('Authorization', `Bearer ${orgToken}`);
    expect(historyRes.status).toBe(200);
    expect(historyRes.body.length).toBe(1);

    const delRes = await request(app)
      .delete(`/v1/events/${eventId}`)
      .set('Authorization', `Bearer ${orgToken}`);
    expect(delRes.status).toBe(204);
  });

  test('Participant assignment, reveal, gift status, wishlists, notifications, analytics & admin monitoring', async () => {
    const partLogin = await request(app)
      .post('/v1/auth/login')
      .send({ email: 'liam@northstar.io', password: 'demo-password' });
    const partToken = partLogin.body.idToken;

    const assignRes = await request(app)
      .get('/v1/assignments/me?eventId=evt-1')
      .set('Authorization', `Bearer ${partToken}`);
    expect(assignRes.status).toBe(200);
    expect(assignRes.body.matchingReady).toBe(true);
    expect(assignRes.body.recipient.name).toBe('Elena Rostova');
    expect(assignRes.body.isRevealed).toBe(false);

    const revealRes = await request(app)
      .post('/v1/assignments/me/reveal')
      .set('Authorization', `Bearer ${partToken}`)
      .send({ eventId: 'evt-1' });
    expect(revealRes.status).toBe(204);

    const giftStatusRes = await request(app)
      .put('/v1/assignments/me/gift-status')
      .set('Authorization', `Bearer ${partToken}`)
      .send({ eventId: 'evt-1', giftStatus: 'Purchased' });
    expect(giftStatusRes.status).toBe(200);
    expect(giftStatusRes.body).toBe('Purchased');

    const wishRes = await request(app)
      .put('/v1/wishlists/me')
      .set('Authorization', `Bearer ${partToken}`)
      .send({
        eventId: 'evt-1',
        preferencesNote: 'Dark roast coffee',
        items: [
          {
            id: 'wl-1',
            title: 'Ceramic Mug',
            description: 'Handmade stoneware mug',
            category: 'Cozy & Home',
            estimatedPrice: 30,
            priority: 'Must Have'
          },
          {
            id: 'wl-2',
            title: 'Coffee Beans',
            description: 'Whole bean light roast',
            category: 'Food & Drink',
            estimatedPrice: 25,
            priority: 'Would Love'
          }
        ]
      });
    expect(wishRes.status).toBe(200);
    expect(wishRes.body.status).toBe('Completed');

    const recipWish = await request(app)
      .get('/v1/wishlists/recipient?eventId=evt-1')
      .set('Authorization', `Bearer ${partToken}`);
    expect(recipWish.status).toBe(200);
    expect(recipWish.body.participantName).toBe('Elena Rostova');

    const partNotifs = await request(app)
      .get('/v1/notifications')
      .set('Authorization', `Bearer ${partToken}`);
    expect(partNotifs.status).toBe(200);
    expect(partNotifs.body.every((n) => n.recipientEmail === 'liam@northstar.io')).toBe(true);

    // RBAC: participant cannot access organizer analytics or admin monitoring
    const forbiddenAnalytics = await request(app)
      .get('/v1/analytics')
      .set('Authorization', `Bearer ${partToken}`);
    expect(forbiddenAnalytics.status).toBe(403);

    const adminLogin = await request(app)
      .post('/v1/auth/login')
      .send({ email: 'marcus.admin@giftaway.org', password: 'demo-password' });
    const monitorRes = await request(app)
      .get('/v1/admin/monitoring')
      .set('Authorization', `Bearer ${adminLogin.body.idToken}`);
    expect(monitorRes.status).toBe(200);
    expect(monitorRes.body.lambdaHealth).toBe('Healthy');
  });
});
