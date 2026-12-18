import { ENV } from '@/config/env';
import { mockBackendStore } from '@/mock-data/mockBackendStore';
import type { NotificationItem, UserRole } from '@/types';
import { awsRequest, isMockMode } from './api';

export const notificationsService = {
  async list(role?: UserRole, userEmail?: string): Promise<NotificationItem[]> {
    if (isMockMode()) return mockBackendStore.getNotifications(role, userEmail);
    return awsRequest<NotificationItem[]>(ENV.ENDPOINTS.NOTIFICATIONS);
  },

  async send(payload: {
    eventId: string;
    type: NotificationItem['type'];
    recipientEmail: string;
    recipientName: string;
    subject: string;
    message: string;
  }): Promise<NotificationItem> {
    if (isMockMode()) return mockBackendStore.sendNotification(payload);
    return awsRequest<NotificationItem>(ENV.ENDPOINTS.NOTIFICATIONS, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async markRead(id: string): Promise<void> {
    if (isMockMode()) return mockBackendStore.markNotificationRead(id);
    return awsRequest<void>(`${ENV.ENDPOINTS.NOTIFICATIONS}/${id}/read`, { method: 'PUT' });
  },
};
