import { ENV } from '@/config/env';
import type { CreateParticipantPayload, Participant, SecretSantaEvent, User } from '@/types';
import { awsRequest } from './api';

const BASE = ENV.ENDPOINTS.EVENTS;

export const participantsService = {
  async list(eventId: string): Promise<Participant[]> {
    return awsRequest<Participant[]>(`${BASE}/${eventId}/participants`);
  },

  async add(eventId: string, payload: CreateParticipantPayload): Promise<Participant> {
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
    return awsRequest<Participant>(`${BASE}/${eventId}/participants/${participantId}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
  },

  async remove(eventId: string, participantId: string): Promise<void> {
    return awsRequest<void>(`${BASE}/${eventId}/participants/${participantId}`, {
      method: 'DELETE',
    });
  },

  async joinByCode(inviteCode: string, _user?: User): Promise<SecretSantaEvent> {
    return awsRequest<SecretSantaEvent>(`${BASE}/join`, {
      method: 'POST',
      body: JSON.stringify({ inviteCode }),
    });
  },

  async getMyEvents(_userEmail?: string): Promise<SecretSantaEvent[]> {
    return awsRequest<SecretSantaEvent[]>(`${BASE}/me`);
  },
};
