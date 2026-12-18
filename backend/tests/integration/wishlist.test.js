import { describe, test, expect } from '@jest/globals';
import request from 'supertest';
import app from '../../src/app.js';
import { createAuthenticatedUser } from '../helpers/testUtils.js';

describe('Wishlist Management Integration Tests', () => {
  test('Create, add, update, delete wishlist items and view assigned recipient wishlist after draw', async () => {
    const rahul = await createAuthenticatedUser({ name: 'Rahul', email: 'rahul@example.com' });
    const priya = await createAuthenticatedUser({ name: 'Priya', email: 'priya@example.com' });
    const outsider = await createAuthenticatedUser({ name: 'Outsider', email: 'outsider@example.com' });

    const eventRes = await request(app)
      .post('/api/v1/events')
      .set('Authorization', `Bearer ${rahul.accessToken}`)
      .send({
        eventName: 'Friends Exchange',
        budgetMin: 500,
        budgetMax: 1500,
        exchangeDate: '2026-12-25',
        joinDeadline: '2026-12-20'
      });
    const { eventId, invitation } = eventRes.body.data;

    await request(app)
      .post(`/api/v1/events/${eventId}/join`)
      .set('Authorization', `Bearer ${priya.accessToken}`)
      .send({ inviteCode: invitation.inviteCode });

    const addRes = await request(app)
      .post(`/api/v1/events/${eventId}/wishlist/items`)
      .set('Authorization', `Bearer ${priya.accessToken}`)
      .send({
        title: 'Wireless Headphones',
        description: 'Over-ear noise cancelling',
        productUrl: 'https://example.com/headphones',
        priority: 'HIGH'
      });
    expect(addRes.status).toBe(201);
    const itemId = addRes.body.data.addedItem.itemId;

    const updateRes = await request(app)
      .patch(`/api/v1/events/${eventId}/wishlist/items/${itemId}`)
      .set('Authorization', `Bearer ${priya.accessToken}`)
      .send({ priority: 'MEDIUM', description: 'Black color preferred' });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.items[0].priority).toBe('MEDIUM');

    const add2Res = await request(app)
      .post(`/api/v1/events/${eventId}/wishlist/items`)
      .set('Authorization', `Bearer ${priya.accessToken}`)
      .send({ title: 'Coffee Mug', priority: 'LOW' });
    const item2Id = add2Res.body.data.addedItem.itemId;

    const delRes = await request(app)
      .delete(`/api/v1/events/${eventId}/wishlist/items/${item2Id}`)
      .set('Authorization', `Bearer ${priya.accessToken}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.data.items).toHaveLength(1);

    const outsiderRes = await request(app)
      .get(`/api/v1/events/${eventId}/wishlist/me`)
      .set('Authorization', `Bearer ${outsider.accessToken}`);
    expect(outsiderRes.status).toBe(403);

    const preDrawRecRes = await request(app)
      .get(`/api/v1/events/${eventId}/recipient/wishlist`)
      .set('Authorization', `Bearer ${rahul.accessToken}`);
    expect(preDrawRecRes.status).toBe(404);

    const drawRes = await request(app)
      .post(`/api/v1/events/${eventId}/draw`)
      .set('Authorization', `Bearer ${rahul.accessToken}`);
    expect(drawRes.status).toBe(201);

    const recWishlistRes = await request(app)
      .get(`/api/v1/events/${eventId}/recipient/wishlist`)
      .set('Authorization', `Bearer ${rahul.accessToken}`);
    expect(recWishlistRes.status).toBe(200);
    expect(recWishlistRes.body.data.recipient.userId).toBe(priya.user.userId);
    expect(recWishlistRes.body.data.items).toHaveLength(1);
    expect(recWishlistRes.body.data.items[0].title).toBe('Wireless Headphones');
  });
});
