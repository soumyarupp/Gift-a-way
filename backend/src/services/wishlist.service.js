import crypto from 'crypto';
import eventRepository from '../repositories/event.repository.js';
import participantRepository from '../repositories/participant.repository.js';
import wishlistRepository from '../repositories/wishlist.repository.js';
import assignmentRepository from '../repositories/assignment.repository.js';
import AppError from '../utils/AppError.js';

const ensureActiveParticipant = async (eventId, userId) => {
  const event = await eventRepository.findById(eventId);
  if (!event) {
    throw new AppError('Event not found', 404, 'EVENT_NOT_FOUND');
  }
  const participant = await participantRepository.findByEventAndUser(eventId, userId);
  if (!participant) {
    throw new AppError('You are not a participant in this event', 403, 'NOT_A_PARTICIPANT');
  }
  if (participant.status !== 'ACTIVE') {
    throw new AppError('Inactive participants cannot access or modify wishlists', 403, 'PARTICIPANT_INACTIVE');
  }
  return { event, participant };
};

const wishlistService = {
  async addItem(eventId, userId, itemData) {
    await ensureActiveParticipant(eventId, userId);

    const existing = await wishlistRepository.getByEventAndUser(eventId, userId);
    const existingItems = existing ? existing.items : [];

    if (existingItems.length >= 50) {
      throw new AppError('Wishlist cannot contain more than 50 items', 400, 'WISHLIST_LIMIT_REACHED');
    }

    const newItem = {
      itemId: `ITEM_${crypto.randomUUID().replace(/-/g, '').slice(0, 10).toUpperCase()}`,
      title: itemData.title,
      description: itemData.description || '',
      productUrl: itemData.productUrl || '',
      priority: itemData.priority || 'MEDIUM',
      createdAt: new Date().toISOString()
    };

    const updatedItems = [...existingItems, newItem];
    const saved = await wishlistRepository.upsert(
      eventId,
      userId,
      updatedItems,
      existing ? existing.version : null
    );

    return {
      wishlist: saved,
      addedItem: newItem
    };
  },

  async getMyWishlist(eventId, userId) {
    const event = await eventRepository.findById(eventId);
    if (!event) {
      throw new AppError('Event not found', 404, 'EVENT_NOT_FOUND');
    }
    const participant = await participantRepository.findByEventAndUser(eventId, userId);
    if (!participant) {
      throw new AppError('You are not a participant in this event', 403, 'NOT_A_PARTICIPANT');
    }

    const wishlist = await wishlistRepository.getByEventAndUser(eventId, userId);
    return (
      wishlist || {
        eventId,
        userId,
        items: [],
        version: 0
      }
    );
  },

  async updateItem(eventId, userId, itemId, updates) {
    await ensureActiveParticipant(eventId, userId);

    const existing = await wishlistRepository.getByEventAndUser(eventId, userId);
    if (!existing) {
      throw new AppError('Wishlist not found', 404, 'WISHLIST_NOT_FOUND');
    }

    const idx = existing.items.findIndex((item) => item.itemId === itemId);
    if (idx === -1) {
      throw new AppError('Wishlist item not found', 404, 'WISHLIST_ITEM_NOT_FOUND');
    }

    const updatedItem = {
      ...existing.items[idx],
      ...(updates.title !== undefined ? { title: updates.title } : {}),
      ...(updates.description !== undefined ? { description: updates.description } : {}),
      ...(updates.productUrl !== undefined ? { productUrl: updates.productUrl } : {}),
      ...(updates.priority !== undefined ? { priority: updates.priority } : {}),
      updatedAt: new Date().toISOString()
    };

    const updatedItems = [...existing.items];
    updatedItems[idx] = updatedItem;

    return wishlistRepository.upsert(eventId, userId, updatedItems, existing.version);
  },

  async deleteItem(eventId, userId, itemId) {
    await ensureActiveParticipant(eventId, userId);

    const existing = await wishlistRepository.getByEventAndUser(eventId, userId);
    if (!existing) {
      throw new AppError('Wishlist not found', 404, 'WISHLIST_NOT_FOUND');
    }

    const filteredItems = existing.items.filter((item) => item.itemId !== itemId);
    if (filteredItems.length === existing.items.length) {
      throw new AppError('Wishlist item not found', 404, 'WISHLIST_ITEM_NOT_FOUND');
    }

    return wishlistRepository.upsert(eventId, userId, filteredItems, existing.version);
  },

  async getRecipientWishlist(eventId, giverUserId) {
    const { event } = await ensureActiveParticipant(eventId, giverUserId);

    if (!event.currentDrawVersion || event.currentDrawVersion < 1) {
      throw new AppError('The Secret Santa draw has not been generated yet', 404, 'DRAW_NOT_READY');
    }

    const assignment = await assignmentRepository.getAssignmentForGiver(
      eventId,
      event.currentDrawVersion,
      giverUserId
    );
    if (!assignment) {
      throw new AppError('Assignment not found for your account', 404, 'ASSIGNMENT_NOT_FOUND');
    }

    const [recipient, wishlist] = await Promise.all([
      participantRepository.findByEventAndUser(eventId, assignment.recipientId),
      wishlistRepository.getByEventAndUser(eventId, assignment.recipientId)
    ]);

    return {
      eventId,
      recipient: recipient
        ? { userId: recipient.userId, name: recipient.name, city: recipient.city }
        : { userId: assignment.recipientId },
      items: wishlist ? wishlist.items : []
    };
  }
};

export default wishlistService;
