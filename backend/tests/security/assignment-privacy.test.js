import { describe, test, expect } from '@jest/globals';
import request from 'supertest';
import app from '../../src/app.js';
import { createAuthenticatedUser } from '../helpers/testUtils.js';

describe('Assignment & Wishlist Privacy Security Tests', () => {
  test('Participant and organizer cannot see full assignment mapping or another participant assignment', async () => {
    const rahul = await createAuthenticatedUser({ name: 'Rahul', email: 'rahul@example.com' });
    const priya = await createAuthenticatedUser({ name: 'Priya', email: 'priya@example.com' });
    const amit = await createAuthenticatedUser({ name: 'Amit', email: 'amit@example.com' });

    const eventRes = await request(app)
      .post('/api/v1/events')
      .set('Authorization', `Bearer ${rahul.accessToken}`)
      .send({
        eventName: 'Privacy Test Event',
        budgetMin: 500,
        budgetMax: 1000,
        exchangeDate: '2026-12-25',
        joinDeadline: '2026-12-20'
      });
    const { eventId, invitation } = eventRes.body.data;

    for (const u of [priya, amit]) {
      await request(app)
        .post(`/api/v1/events/${eventId}/join`)
        .set('Authorization', `Bearer ${u.accessToken}`)
        .send({ inviteCode: invitation.inviteCode });
    }

    await request(app)
      .post(`/api/v1/events/${eventId}/wishlist/items`)
      .set('Authorization', `Bearer ${priya.accessToken}`)
      .send({ title: 'Priya Secret Gift' });

    await request(app)
      .post(`/api/v1/events/${eventId}/wishlist/items`)
      .set('Authorization', `Bearer ${amit.accessToken}`)
      .send({ title: 'Amit Secret Gift' });

    const drawRes = await request(app)
      .post(`/api/v1/events/${eventId}/draw`)
      .set('Authorization', `Bearer ${rahul.accessToken}`);
    expect(drawRes.status).toBe(201);

    const dashRes = await request(app)
      .get(`/api/v1/events/${eventId}/dashboard`)
      .set('Authorization', `Bearer ${rahul.accessToken}`);
    expect(dashRes.status).toBe(200);
    expect(JSON.stringify(dashRes.body)).not.toContain('recipientId');

    const auditRes = await request(app)
      .get(`/api/v1/events/${eventId}/audit-logs`)
      .set('Authorization', `Bearer ${rahul.accessToken}`);
    expect(auditRes.status).toBe(200);
    expect(JSON.stringify(auditRes.body)).not.toContain('recipientId');

    const rahulAssign = await request(app)
      .get(`/api/v1/events/${eventId}/my-assignment?userId=${amit.user.userId}`)
      .set('Authorization', `Bearer ${rahul.accessToken}`);
    expect(rahulAssign.status).toBe(200);

    const amitAssign = await request(app)
      .get(`/api/v1/events/${eventId}/my-assignment`)
      .set('Authorization', `Bearer ${amit.accessToken}`);
    expect(amitAssign.status).toBe(200);
    expect(rahulAssign.body.data.recipient.userId).not.toBe(amitAssign.body.data.recipient.userId);

    const recWishlist = await request(app)
      .get(`/api/v1/events/${eventId}/recipient/wishlist`)
      .set('Authorization', `Bearer ${rahul.accessToken}`);
    expect(recWishlist.status).toBe(200);
    expect(recWishlist.body.data.recipient.userId).toBe(rahulAssign.body.data.recipient.userId);
  });
});
