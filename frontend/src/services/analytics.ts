import { ENV } from '@/config/env';
import type {
  ActivityFeedItem,
  AnalyticsOverview,
  OrganizerSettings,
  SystemMonitoringData,
} from '@/types';
import { awsRequest } from './api';

export const analyticsService = {
  async getOverview(): Promise<AnalyticsOverview> {
    return awsRequest<AnalyticsOverview>(ENV.ENDPOINTS.ANALYTICS);
  },

  async getActivityFeed(): Promise<ActivityFeedItem[]> {
    return awsRequest<ActivityFeedItem[]>(`${ENV.ENDPOINTS.ANALYTICS}/activity`);
  },

  async getSystemMonitoring(): Promise<SystemMonitoringData> {
    return awsRequest<SystemMonitoringData>(ENV.ENDPOINTS.ADMIN_MONITORING);
  },

  async getOrganizerSettings(): Promise<OrganizerSettings> {
    return awsRequest<OrganizerSettings>('/settings/organizer');
  },

  async updateOrganizerSettings(next: OrganizerSettings): Promise<OrganizerSettings> {
    return awsRequest<OrganizerSettings>('/settings/organizer', {
      method: 'PUT',
      body: JSON.stringify(next),
    });
  },
};
