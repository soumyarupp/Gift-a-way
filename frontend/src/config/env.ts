/**
 * Centralized environment & AWS configuration.
 * All values come from Vite public env vars (VITE_*). No secrets are stored here.
 */
export type ApiMode = 'mock' | 'aws';

export const ENV = {
  APP_NAME: import.meta.env.VITE_APP_NAME || 'Gift-A-Way',
  APP_ENV: import.meta.env.VITE_APP_ENV || 'development',
  INITIAL_API_MODE: ((import.meta.env.VITE_API_MODE as ApiMode) || 'mock') as ApiMode,
  API_BASE_URL: import.meta.env.VITE_API_BASE_URL || 'https://api.santasort.example.com/v1',
  ENABLE_SNOW_EFFECTS: (import.meta.env.VITE_ENABLE_SNOW_EFFECTS ?? 'true') !== 'false',
  AWS: {
    REGION: import.meta.env.VITE_AWS_REGION || 'us-east-1',
    COGNITO_USER_POOL_ID: import.meta.env.VITE_COGNITO_USER_POOL_ID || 'us-east-1_DEMOPOOL',
    COGNITO_APP_CLIENT_ID: import.meta.env.VITE_COGNITO_APP_CLIENT_ID || 'demo-app-client-id',
    COGNITO_DOMAIN: import.meta.env.VITE_COGNITO_DOMAIN || 'santasort-auth.auth.us-east-1.amazoncognito.com',
  },
  ENDPOINTS: {
    EVENTS: import.meta.env.VITE_API_EVENTS_PATH || '/events',
    ASSIGNMENTS_ME: import.meta.env.VITE_API_ASSIGNMENTS_PATH || '/assignments/me',
    WISHLIST_ME: import.meta.env.VITE_API_WISHLIST_ME_PATH || '/wishlists/me',
    WISHLIST_RECIPIENT: import.meta.env.VITE_API_WISHLIST_RECIPIENT_PATH || '/wishlists/recipient',
    NOTIFICATIONS: import.meta.env.VITE_API_NOTIFICATIONS_PATH || '/notifications',
    ANALYTICS: import.meta.env.VITE_API_ANALYTICS_PATH || '/analytics',
    ADMIN_MONITORING: '/admin/monitoring',
  },
} as const;
