import { ENV } from '@/config/env';
import { mockBackendStore } from '@/mock-data/mockBackendStore';
import type {
  DropoutReassignmentResult,
  GiftStatus,
  MatchingStatusResponse,
  MyAssignmentResponse,
  ReassignmentHistoryEntry,
} from '@/types';
import { awsRequest, isMockMode } from './api';

const BASE = ENV.ENDPOINTS.EVENTS;

export const matchingService = {
  async getStatus(eventId: string): Promise<MatchingStatusResponse> {
    if (isMockMode()) return mockBackendStore.getMatchingStatus(eventId);
    return awsRequest<MatchingStatusResponse>(`${BASE}/${eventId}/matching/status`);
  },

  async generate(eventId: string, triggeredBy: string): Promise<MatchingStatusResponse> {
    if (isMockMode()) return mockBackendStore.generateMatching(eventId, triggeredBy);
    return awsRequest<MatchingStatusResponse>(`${BASE}/${eventId}/matching/generate`, {
      method: 'POST',
    });
  },

  async processDropout(
    eventId: string,
    participantId: string,
    reason: string
  ): Promise<DropoutReassignmentResult> {
    if (isMockMode()) return mockBackendStore.processDropout(eventId, participantId, reason);
    return awsRequest<DropoutReassignmentResult>(`${BASE}/${eventId}/dropout`, {
      method: 'POST',
      body: JSON.stringify({ participantId, reason }),
    });
  },

  async getReassignmentHistory(eventId?: string): Promise<ReassignmentHistoryEntry[]> {
    if (isMockMode()) return mockBackendStore.getReassignmentHistory(eventId);
    return awsRequest<ReassignmentHistoryEntry[]>(
      eventId ? `${BASE}/${eventId}/dropout/history` : `${BASE}/dropout/history`
    );
  },

  async getMyAssignment(userEmail: string, eventId: string): Promise<MyAssignmentResponse> {
    if (isMockMode()) return mockBackendStore.getMyAssignment(userEmail, eventId);
    return awsRequest<MyAssignmentResponse>(`${ENV.ENDPOINTS.ASSIGNMENTS_ME}?eventId=${encodeURIComponent(eventId)}`);
  },

  async markRevealed(userEmail: string, eventId: string): Promise<void> {
    if (isMockMode()) return mockBackendStore.markAssignmentRevealed(userEmail, eventId);
    return awsRequest<void>(`${ENV.ENDPOINTS.ASSIGNMENTS_ME}/reveal`, {
      method: 'POST',
      body: JSON.stringify({ eventId }),
    });
  },

  async updateMyGiftStatus(
    userEmail: string,
    eventId: string,
    giftStatus: GiftStatus
  ): Promise<GiftStatus> {
    if (isMockMode()) return mockBackendStore.updateMyGiftStatus(userEmail, eventId, giftStatus);
    return awsRequest<GiftStatus>(`${ENV.ENDPOINTS.ASSIGNMENTS_ME}/gift-status`, {
      method: 'PUT',
      body: JSON.stringify({ eventId, giftStatus }),
    });
  },
};
