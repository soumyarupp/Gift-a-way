import { ENV } from '@/config/env';
import { mockBackendStore } from '@/mock-data/mockBackendStore';
import type { ParticipantWishlistSummary, WishlistItem } from '@/types';
import { awsRequest, isMockMode } from './api';

export const wishlistsService = {
  async getMine(userEmail: string, eventId: string): Promise<ParticipantWishlistSummary> {
    if (isMockMode()) return mockBackendStore.getMyWishlist(userEmail, eventId);
    return awsRequest<ParticipantWishlistSummary>(
      `${ENV.ENDPOINTS.WISHLIST_ME}?eventId=${encodeURIComponent(eventId)}`
    );
  },

  async updateMine(
    userEmail: string,
    eventId: string,
    items: WishlistItem[],
    preferencesNote: string
  ): Promise<ParticipantWishlistSummary> {
    if (isMockMode()) return mockBackendStore.updateMyWishlist(userEmail, eventId, items, preferencesNote);
    return awsRequest<ParticipantWishlistSummary>(ENV.ENDPOINTS.WISHLIST_ME, {
      method: 'PUT',
      body: JSON.stringify({ eventId, items, preferencesNote }),
    });
  },

  async getRecipientWishlist(
    userEmail: string,
    eventId: string
  ): Promise<ParticipantWishlistSummary | null> {
    if (isMockMode()) return mockBackendStore.getRecipientWishlist(userEmail, eventId);
    return awsRequest<ParticipantWishlistSummary | null>(
      `${ENV.ENDPOINTS.WISHLIST_RECIPIENT}?eventId=${encodeURIComponent(eventId)}`
    );
  },

  async listForOrganizer(eventId: string): Promise<ParticipantWishlistSummary[]> {
    if (isMockMode()) return mockBackendStore.getOrganizerWishlists(eventId);
    return awsRequest<ParticipantWishlistSummary[]>(
      `${ENV.ENDPOINTS.EVENTS}/${eventId}/wishlists`
    );
  },
};
