import { ENV } from '@/config/env';
import { mockBackendStore } from '@/mock-data/mockBackendStore';
import type {
  ActivityFeedItem,
  AnalyticsOverview,
  OrganizerSettings,
  SystemMonitoringData,
} from '@/types';
import { awsRequest, isMockMode } from './api';

export const analyticsService = {
  async getOverview(): Promise<AnalyticsOverview> {
    if (isMockMode()) return mockBackendStore.getAnalytics();
    return awsRequest<AnalyticsOverview>(ENV.ENDPOINTS.ANALYTICS);
  },

  async getActivityFeed(): Promise<ActivityFeedItem[]> {
    if (isMockMode()) return mockBackendStore.getActivityFeed();
    return awsRequest<ActivityFeedItem[]>(`${ENV.ENDPOINTS.ANALYTICS}/activity`);
  },

  async getSystemMonitoring(): Promise<SystemMonitoringData> {
    if (isMockMode()) return mockBackendStore.getSystemMonitoring();
    return awsRequest<SystemMonitoringData>(ENV.ENDPOINTS.ADMIN_MONITORING);
  },

  async getOrganizerSettings(): Promise<OrganizerSettings> {
    if (isMockMode()) return mockBackendStore.getOrganizerSettings();
    return awsRequest<OrganizerSettings>('/settings/organizer');
  },

  async updateOrganizerSettings(next: OrganizerSettings): Promise<OrganizerSettings> {
    if (isMockMode()) return mockBackendStore.updateOrganizerSettings(next);
    return awsRequest<OrganizerSettings>('/settings/organizer', {
      method: 'PUT',
      body: JSON.stringify(next),
    });
  },
};
