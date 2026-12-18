import { ENV } from '@/config/env';
import type { AuthSession, RegisterResponse, User, UserRole } from '@/types';
import { awsRequest } from './api';

export const authService = {
  async loginDemo(role: UserRole): Promise<AuthSession> {
    return awsRequest<AuthSession>('/auth/demo', {
      method: 'POST',
      body: JSON.stringify({ role }),
    });
  },

  async login(email: string, password: string): Promise<AuthSession> {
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
  }): Promise<RegisterResponse> {
    return awsRequest<RegisterResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        ...payload,
        clientId: ENV.AWS.COGNITO_APP_CLIENT_ID,
      }),
    });
  },

  async verifyEmail(email: string, code: string): Promise<{ confirmed: boolean }> {
    return awsRequest<{ confirmed: boolean }>('/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ email, code }),
    });
  },

  async resendVerification(email: string): Promise<{ codeDeliveryDetails?: unknown }> {
    return awsRequest<{ codeDeliveryDetails?: unknown }>('/auth/resend-verification', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },

  async forgotPassword(email: string): Promise<{ message?: string }> {
    return awsRequest<{ message?: string }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },

  async resetPassword(email: string, code: string, newPassword: string): Promise<{ reset: boolean }> {
    return awsRequest<{ reset: boolean }>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ email, code, newPassword }),
    });
  },

  async logout(refreshToken?: string): Promise<void> {
    await awsRequest<{ loggedOut: boolean }>('/auth/logout', {
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
    });
  },

  async updateProfile(_user: User, updates: Partial<User>): Promise<User> {
    return awsRequest<User>('/users/me', {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
  },
};
