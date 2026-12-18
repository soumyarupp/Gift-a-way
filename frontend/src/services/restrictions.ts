import { ENV } from '@/config/env';
import { mockBackendStore } from '@/mock-data/mockBackendStore';
import type { CreateRestrictionPayload, Restriction } from '@/types';
import { awsRequest, isMockMode } from './api';

const BASE = ENV.ENDPOINTS.EVENTS;

export const restrictionsService = {
  async list(eventId: string): Promise<Restriction[]> {
    if (isMockMode()) return mockBackendStore.getRestrictions(eventId);
    return awsRequest<Restriction[]>(`${BASE}/${eventId}/restrictions`);
  },

  async add(eventId: string, payload: CreateRestrictionPayload): Promise<Restriction> {
    if (isMockMode()) return mockBackendStore.addRestriction(eventId, payload);
    return awsRequest<Restriction>(`${BASE}/${eventId}/restrictions`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async remove(eventId: string, restrictionId: string): Promise<void> {
    if (isMockMode()) return mockBackendStore.deleteRestriction(eventId, restrictionId);
    return awsRequest<void>(`${BASE}/${eventId}/restrictions/${restrictionId}`, {
      method: 'DELETE',
    });
  },
};
