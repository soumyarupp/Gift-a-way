import { ENV } from '@/config/env';
import type { CreateRestrictionPayload, Restriction } from '@/types';
import { awsRequest } from './api';

const BASE = ENV.ENDPOINTS.EVENTS;

export const restrictionsService = {
  async list(eventId: string): Promise<Restriction[]> {
    return awsRequest<Restriction[]>(`${BASE}/${eventId}/restrictions`);
  },

  async add(eventId: string, payload: CreateRestrictionPayload): Promise<Restriction> {
    return awsRequest<Restriction>(`${BASE}/${eventId}/restrictions`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async remove(eventId: string, restrictionId: string): Promise<void> {
    return awsRequest<void>(`${BASE}/${eventId}/restrictions/${restrictionId}`, {
      method: 'DELETE',
    });
  },
};
