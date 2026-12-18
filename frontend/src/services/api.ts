import { ENV, type ApiMode } from '@/config/env';

const API_MODE_STORAGE_KEY = 'santasort_api_mode';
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

export function getApiMode(): ApiMode {
  try {
    const saved = localStorage.getItem(API_MODE_STORAGE_KEY);
    if (saved === 'mock' || saved === 'aws') return saved;
  } catch {
    // ignore storage errors
  }
  return ENV.INITIAL_API_MODE;
}

export function setApiMode(mode: ApiMode): void {
  try {
    localStorage.setItem(API_MODE_STORAGE_KEY, mode);
  } catch {
    // ignore
  }
}

export function getStoredToken(): string | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { idToken?: string; accessToken?: string };
    return parsed.idToken || parsed.accessToken || null;
  } catch {
    return null;
  }
}

/**
 * Centralized API Gateway HTTP client.
 * When `getApiMode() === 'aws'`, dispatches authenticated requests to Amazon API Gateway.
 * If the AWS endpoint is unreachable, callers can surface clean error states or fallback when appropriate.
 */
export async function awsRequest<T>(
  path: string,
  options: RequestInit = {}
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

  if (!response.ok) {
    let errorMessage = `Request failed (${response.status})`;
    try {
      const errBody = (await response.json()) as { message?: string; error?: string };
      errorMessage = errBody.message || errBody.error || errorMessage;
    } catch {
      // ignore non-json error body
    }
    throw new ApiError(errorMessage, response.status);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export function isMockMode(): boolean {
  return getApiMode() === 'mock';
}
