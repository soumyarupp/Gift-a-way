import { ENV } from '@/config/env';

const SESSION_STORAGE_KEY = 'santasort_session';

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status = 500, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

interface StoredSessionShape {
  accessToken?: string;
  idToken?: string;
  refreshToken?: string;
  expiresAt?: number;
  user?: { email?: string };
}

function readStoredSession(): StoredSessionShape | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StoredSessionShape;
  } catch {
    return null;
  }
}

export function getStoredToken(): string | null {
  const parsed = readStoredSession();
  if (!parsed) return null;
  // Prefer Cognito accessToken (token_use: 'access') as required by backend JWT verifier
  return parsed.accessToken || parsed.idToken || null;
}

let refreshInFlight: Promise<string | null> | null = null;

async function tryRefreshAccessToken(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    const session = readStoredSession();
    if (!session?.refreshToken) return null;

    try {
      const res = await fetch(`${ENV.API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          refreshToken: session.refreshToken,
          email: session.user?.email
        })
      });
      if (!res.ok) return null;
      const refreshed = (await res.json()) as {
        accessToken: string;
        idToken?: string;
        expiresAt?: number;
      };
      const updated: StoredSessionShape = {
        ...session,
        accessToken: refreshed.accessToken,
        idToken: refreshed.idToken || session.idToken,
        expiresAt: refreshed.expiresAt || Date.now() + 3600 * 1000
      };
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(updated));
      return refreshed.accessToken;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

/**
 * Centralized backend HTTP client.
 * Dispatches authenticated JSON requests to the configured API base URL.
 */
export async function awsRequest<T>(
  path: string,
  options: RequestInit = {},
  allowRefresh = true
): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const url = `${ENV.API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
  const response = await fetch(url, {
    ...options,
    headers,
  });

  if (response.status === 401 && allowRefresh && !path.startsWith('/auth/')) {
    const newToken = await tryRefreshAccessToken();
    if (newToken) {
      return awsRequest<T>(path, options, false);
    }
  }

  if (!response.ok) {
    let errorMessage = `Request failed (${response.status})`;
    let errorCode: string | undefined;
    try {
      const errBody = (await response.json()) as { message?: string; error?: string; code?: string };
      errorMessage = errBody.message || errBody.error || errorMessage;
      errorCode = errBody.code;
    } catch {
      // ignore non-json error body
    }
    throw new ApiError(errorMessage, response.status, errorCode);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}
