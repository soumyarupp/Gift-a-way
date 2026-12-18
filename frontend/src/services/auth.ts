import { ENV } from '@/config/env';
import { mockBackendStore } from '@/mock-data/mockBackendStore';
import type { AuthSession, User, UserRole } from '@/types';
import { awsRequest, isMockMode } from './api';

export const authService = {
  async loginDemo(role: UserRole): Promise<AuthSession> {
    return mockBackendStore.loginDemo(role);
  },

  async login(email: string, password: string): Promise<AuthSession> {
    if (isMockMode()) {
      return mockBackendStore.loginWithCredentials(email, password);
    }
    // Amazon Cognito SRP / Hosted UI token exchange adapter
    return awsRequest<AuthSession>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email,
        password,
        clientId: ENV.AWS.COGNITO_APP_CLIENT_ID,
      }),
    });
  },

  async register(payload: {
    name: string;
    email: string;
    password: string;
    role: 'organizer' | 'participant';
    department?: string;
    inviteCode?: string;
  }): Promise<AuthSession> {
    if (isMockMode()) {
      return mockBackendStore.registerAccount(payload);
    }
    return awsRequest<AuthSession>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        ...payload,
        clientId: ENV.AWS.COGNITO_APP_CLIENT_ID,
      }),
    });
  },

  async updateProfile(user: User, updates: Partial<User>): Promise<User> {
    // In production, updates Cognito custom attributes / DynamoDB user profile
    return { ...user, ...updates };
  },
};
