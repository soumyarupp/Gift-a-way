import { ENV } from '@/config/env';
import type { NotificationItem, UserRole } from '@/types';
import { awsRequest } from './api';

export const notificationsService = {
  async list(role?: UserRole, _userEmail?: string): Promise<NotificationItem[]> {
    const query = role ? `?scope=${encodeURIComponent(role)}` : '';
    return awsRequest<NotificationItem[]>(`${ENV.ENDPOINTS.NOTIFICATIONS}${query}`);
  },

  async send(payload: {
    eventId: string;
    type: NotificationItem['type'];
    recipientEmail: string;
    recipientName: string;
    subject: string;
    message: string;
  }): Promise<NotificationItem> {
    return awsRequest<NotificationItem>(ENV.ENDPOINTS.NOTIFICATIONS, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async markRead(id: string): Promise<void> {
    return awsRequest<void>(`${ENV.ENDPOINTS.NOTIFICATIONS}/${id}/read`, { method: 'PUT' });
  },
};
