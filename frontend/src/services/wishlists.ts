import { ENV } from '@/config/env';
import type { ParticipantWishlistSummary, WishlistItem } from '@/types';
import { awsRequest } from './api';

export const wishlistsService = {
  async getMine(_userEmail: string, eventId: string): Promise<ParticipantWishlistSummary> {
    return awsRequest<ParticipantWishlistSummary>(
      `${ENV.ENDPOINTS.WISHLIST_ME}?eventId=${encodeURIComponent(eventId)}`
    );
  },

  async updateMine(
    _userEmail: string,
    eventId: string,
    items: WishlistItem[],
    preferencesNote: string
  ): Promise<ParticipantWishlistSummary> {
    return awsRequest<ParticipantWishlistSummary>(ENV.ENDPOINTS.WISHLIST_ME, {
      method: 'PUT',
      body: JSON.stringify({ eventId, items, preferencesNote }),
    });
  },

  async getRecipientWishlist(
    _userEmail: string,
    eventId: string
  ): Promise<ParticipantWishlistSummary | null> {
    return awsRequest<ParticipantWishlistSummary | null>(
      `${ENV.ENDPOINTS.WISHLIST_RECIPIENT}?eventId=${encodeURIComponent(eventId)}`
    );
  },

  async listForOrganizer(eventId: string): Promise<ParticipantWishlistSummary[]> {
    return awsRequest<ParticipantWishlistSummary[]>(
      `${ENV.ENDPOINTS.EVENTS}/${eventId}/wishlists`
    );
  },
};
