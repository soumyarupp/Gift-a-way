import { ENV } from '@/config/env';
import type {
  DropoutReassignmentResult,
  GiftStatus,
  MatchingStatusResponse,
  MyAssignmentResponse,
  ReassignmentHistoryEntry,
} from '@/types';
import { awsRequest } from './api';

const BASE = ENV.ENDPOINTS.EVENTS;

export const matchingService = {
  async getStatus(eventId: string): Promise<MatchingStatusResponse> {
    return awsRequest<MatchingStatusResponse>(`${BASE}/${eventId}/matching/status`);
  },

  async generate(eventId: string, _triggeredBy?: string): Promise<MatchingStatusResponse> {
    return awsRequest<MatchingStatusResponse>(`${BASE}/${eventId}/matching/generate`, {
      method: 'POST',
    });
  },

  async processDropout(
    eventId: string,
    participantId: string,
    reason: string
  ): Promise<DropoutReassignmentResult> {
    return awsRequest<DropoutReassignmentResult>(`${BASE}/${eventId}/dropout`, {
      method: 'POST',
      body: JSON.stringify({ participantId, reason }),
    });
  },

  async getReassignmentHistory(eventId?: string): Promise<ReassignmentHistoryEntry[]> {
    return awsRequest<ReassignmentHistoryEntry[]>(
      eventId ? `${BASE}/${eventId}/dropout/history` : `${BASE}/dropout/history`
    );
  },

  async getMyAssignment(_userEmail: string, eventId: string): Promise<MyAssignmentResponse> {
    return awsRequest<MyAssignmentResponse>(
      `${ENV.ENDPOINTS.ASSIGNMENTS_ME}?eventId=${encodeURIComponent(eventId)}`
    );
  },

  async markRevealed(_userEmail: string, eventId: string): Promise<void> {
    return awsRequest<void>(`${ENV.ENDPOINTS.ASSIGNMENTS_ME}/reveal`, {
      method: 'POST',
      body: JSON.stringify({ eventId }),
    });
  },

  async updateMyGiftStatus(
    _userEmail: string,
    eventId: string,
    giftStatus: GiftStatus
  ): Promise<GiftStatus> {
    return awsRequest<GiftStatus>(`${ENV.ENDPOINTS.ASSIGNMENTS_ME}/gift-status`, {
      method: 'PUT',
      body: JSON.stringify({ eventId, giftStatus }),
    });
  },
};
