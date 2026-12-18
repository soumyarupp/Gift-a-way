import { ENV } from '@/config/env';
import type { CreateEventPayload, SecretSantaEvent, UpdateEventPayload } from '@/types';
import { awsRequest } from './api';

const BASE = ENV.ENDPOINTS.EVENTS;

export const eventsService = {
  async list(): Promise<SecretSantaEvent[]> {
    return awsRequest<SecretSantaEvent[]>(BASE);
  },

  async getById(eventId: string): Promise<SecretSantaEvent> {
    return awsRequest<SecretSantaEvent>(`${BASE}/${eventId}`);
  },

  async create(payload: CreateEventPayload, _organizerId?: string): Promise<SecretSantaEvent> {
    return awsRequest<SecretSantaEvent>(BASE, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async update(eventId: string, payload: UpdateEventPayload): Promise<SecretSantaEvent> {
    return awsRequest<SecretSantaEvent>(`${BASE}/${eventId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  async remove(eventId: string): Promise<void> {
    return awsRequest<void>(`${BASE}/${eventId}`, { method: 'DELETE' });
  },
};
