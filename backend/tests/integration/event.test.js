import { describe, test, expect } from '@jest/globals';
import request from 'supertest';
import app from '../../src/app.js';
import cognitoProvider from '../../src/config/cognito.js';
import { createAuthenticatedUser } from '../helpers/testUtils.js';

describe('Auth & Event Management Integration Tests', () => {
  test('Authentication: valid token, missing token, invalid token, expired token, refresh & logout', async () => {
    const rahul = await createAuthenticatedUser({
      name: 'Rahul',
      email: 'rahul@example.com',
      city: 'Kolkata'
    });

    const missingRes = await request(app).get('/api/v1/users/me');
    expect(missingRes.status).toBe(401);

    const invalidRes = await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', 'Bearer invalid.jwt.token');
    expect(invalidRes.status).toBe(401);

    const expiredToken = cognitoProvider.localSimulator.signJwt(
      { sub: rahul.user.userId, email: rahul.user.email, token_use: 'access' },
      -10
    );
    const expiredRes = await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${expiredToken}`);
    expect(expiredRes.status).toBe(401);
    expect(expiredRes.body.error.code).toBe('TOKEN_EXPIRED');

    const validRes = await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${rahul.accessToken}`);
    expect(validRes.status).toBe(200);
    expect(validRes.body.data.email).toBe('rahul@example.com');

    const patchRes = await request(app)
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${rahul.accessToken}`)
      .send({ city: 'Bangalore' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.city).toBe('Bangalore');

    const refreshRes = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: rahul.refreshToken });
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.accessToken).toBeTruthy();

    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${rahul.accessToken}`)
      .send({ refreshToken: rahul.refreshToken });
    expect(logoutRes.status).toBe(200);

    const postLogoutRes = await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${rahul.accessToken}`);
    expect(postLogoutRes.status).toBe(401);
  });

  test('Events: create, list, update, invalid budget, unauthorized update, close registration, cancel', async () => {
    const rahul = await createAuthenticatedUser({ name: 'Rahul', email: 'rahul@example.com' });
    const priya = await createAuthenticatedUser({ name: 'Priya', email: 'priya@example.com' });

    const badBudget = await request(app)
      .post('/api/v1/events')
      .set('Authorization', `Bearer ${rahul.accessToken}`)
      .send({
        eventName: 'Christmas 2026',
        budgetMin: 2000,
        budgetMax: 500,
        exchangeDate: '2026-12-25',
        joinDeadline: '2026-12-20'
      });
    expect(badBudget.status).toBe(400);

    const createRes = await request(app)
      .post('/api/v1/events')
      .set('Authorization', `Bearer ${rahul.accessToken}`)
      .send({
        eventName: 'Christmas 2026',
        description: 'Christmas gift exchange',
        budgetMin: 500,
        budgetMax: 1000,
        exchangeDate: '2026-12-25',
        joinDeadline: '2026-12-20'
      });
    expect(createRes.status).toBe(201);
    const eventId = createRes.body.data.eventId;
    expect(createRes.body.data.invitation.inviteCode).toMatch(/^GIFT/);

    const updateRes = await request(app)
      .patch(`/api/v1/events/${eventId}`)
      .set('Authorization', `Bearer ${rahul.accessToken}`)
      .send({ budgetMax: 1500 });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.budgetMax).toBe(1500);

    const unauthUpdate = await request(app)
      .patch(`/api/v1/events/${eventId}`)
      .set('Authorization', `Bearer ${priya.accessToken}`)
      .send({ eventName: 'Hijacked Event' });
    expect(unauthUpdate.status).toBe(403);

    const listRes = await request(app)
      .get('/api/v1/events')
      .set('Authorization', `Bearer ${rahul.accessToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);

    const closeRes = await request(app)
      .post(`/api/v1/events/${eventId}/close-registration`)
      .set('Authorization', `Bearer ${rahul.accessToken}`);
    expect(closeRes.status).toBe(200);
    expect(closeRes.body.data.status).toBe('REGISTRATION_CLOSED');

    const cancelRes = await request(app)
      .delete(`/api/v1/events/${eventId}`)
      .set('Authorization', `Bearer ${rahul.accessToken}`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.status).toBe('CANCELLED');
  });
});
