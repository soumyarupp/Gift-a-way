import { ENV } from '@/config/env';
import { mockBackendStore } from '@/mock-data/mockBackendStore';
import type { CreateEventPayload, SecretSantaEvent, UpdateEventPayload } from '@/types';
import { awsRequest, isMockMode } from './api';

const BASE = ENV.ENDPOINTS.EVENTS;

export const eventsService = {
  async list(): Promise<SecretSantaEvent[]> {
    if (isMockMode()) return mockBackendStore.getEvents();
    return awsRequest<SecretSantaEvent[]>(BASE);
  },

  async getById(eventId: string): Promise<SecretSantaEvent> {
    if (isMockMode()) return mockBackendStore.getEventById(eventId);
    return awsRequest<SecretSantaEvent>(`${BASE}/${eventId}`);
  },

  async create(payload: CreateEventPayload, organizerId: string): Promise<SecretSantaEvent> {
    if (isMockMode()) return mockBackendStore.createEvent(payload, organizerId);
    return awsRequest<SecretSantaEvent>(BASE, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async update(eventId: string, payload: UpdateEventPayload): Promise<SecretSantaEvent> {
    if (isMockMode()) return mockBackendStore.updateEvent(eventId, payload);
    return awsRequest<SecretSantaEvent>(`${BASE}/${eventId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  async remove(eventId: string): Promise<void> {
    if (isMockMode()) return mockBackendStore.deleteEvent(eventId);
    return awsRequest<void>(`${BASE}/${eventId}`, { method: 'DELETE' });
  },
};
