import { ENV } from '@/config/env';
import { mockBackendStore } from '@/mock-data/mockBackendStore';
import type { CreateParticipantPayload, Participant, SecretSantaEvent, User } from '@/types';
import { awsRequest, isMockMode } from './api';

const BASE = ENV.ENDPOINTS.EVENTS;

export const participantsService = {
  async list(eventId: string): Promise<Participant[]> {
    if (isMockMode()) return mockBackendStore.getParticipants(eventId);
    return awsRequest<Participant[]>(`${BASE}/${eventId}/participants`);
  },

  async add(eventId: string, payload: CreateParticipantPayload): Promise<Participant> {
    if (isMockMode()) return mockBackendStore.addParticipant(eventId, payload);
    return awsRequest<Participant>(`${BASE}/${eventId}/participants`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async update(
    eventId: string,
    participantId: string,
    updates: Partial<Participant>
  ): Promise<Participant> {
    if (isMockMode()) return mockBackendStore.updateParticipant(eventId, participantId, updates);
    return awsRequest<Participant>(`${BASE}/${eventId}/participants/${participantId}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
  },

  async remove(eventId: string, participantId: string): Promise<void> {
    if (isMockMode()) return mockBackendStore.deleteParticipant(eventId, participantId);
    return awsRequest<void>(`${BASE}/${eventId}/participants/${participantId}`, {
      method: 'DELETE',
    });
  },

  async joinByCode(inviteCode: string, user: User): Promise<SecretSantaEvent> {
    if (isMockMode()) return mockBackendStore.joinByInviteCode(inviteCode, user);
    return awsRequest<SecretSantaEvent>(`${BASE}/join`, {
      method: 'POST',
      body: JSON.stringify({ inviteCode }),
    });
  },

  async getMyEvents(userEmail: string): Promise<SecretSantaEvent[]> {
    if (isMockMode()) return mockBackendStore.getMyEvents(userEmail);
    return awsRequest<SecretSantaEvent[]>(`${BASE}/me`);
  },
};
