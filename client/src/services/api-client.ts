import type { ApiResponse, HealthData, ReadinessData } from '@jual-lah/shared';
import type { AuthUser, AuthStatus, LoginChallenge } from '@/features/auth/types/auth.types';

const API_BASE_URL: string =
  (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '/api';

export class ApiRequestError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.code = code;
  }
}

interface RequestOptions {
  /** Bearer access token for authenticated requests. */
  accessToken?: string;
  /** Send credentials (cookies) — required for auth endpoints. */
  withCredentials?: boolean;
  method?: string;
  body?: unknown;
  signal?: AbortSignal;
}

type RefreshHandler = () => Promise<string>;

/** Registered by the auth store; performs a single-flight session refresh. */
let refreshHandler: RefreshHandler | null = null;
let logoutHandler: (() => void) | null = null;

export function registerAuthHandlers(handlers: {
  refresh: RefreshHandler;
  onSessionInvalid: () => void;
}): void {
  refreshHandler = handlers.refresh;
  logoutHandler = handlers.onSessionInvalid;
}

function parseEnvelope<T>(body: unknown, status: number): T {
  const envelope = body as ApiResponse<T> & { code?: string };
  if (!envelope.success) {
    throw new ApiRequestError(envelope.message, status, envelope.code);
  }
  if (envelope.data === undefined) {
    throw new ApiRequestError('Missing data in response payload', status);
  }
  return envelope.data;
}

async function rawRequest<T>(path: string, init: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, init);
  } catch {
    throw new ApiRequestError('BACKEND_UNREACHABLE', 0);
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new ApiRequestError('INVALID_RESPONSE', response.status);
  }
  return parseEnvelope<T>(body, response.status);
}

interface RetryState {
  retryAttempted: boolean;
}

/** Central request handler: attaches token, single-flight refresh on 401. */
async function authedRequest<T>(path: string, options: RequestOptions, retry: RetryState): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (options.accessToken) {
    headers.Authorization = `Bearer ${options.accessToken}`;
  }
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method ?? 'GET',
      headers,
      credentials: options.withCredentials ? 'include' : 'same-origin',
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
    });
  } catch {
    throw new ApiRequestError('BACKEND_UNREACHABLE', 0);
  }

  if (response.status === 401 && retry.retryAttempted === false) {
    retry.retryAttempted = true;
    if (refreshHandler) {
      try {
        const newToken = await refreshHandler();
        return authedRequest<T>(path, { ...options, accessToken: newToken }, retry);
      } catch {
        logoutHandler?.();
        throw new ApiRequestError('SESSION_EXPIRED', 401, 'SESSION_EXPIRED');
      }
    }
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new ApiRequestError('INVALID_RESPONSE', response.status);
  }
  return parseEnvelope<T>(body, response.status);
}

/** GET without auth handling (health, status). */
export async function requestPublic<T>(path: string): Promise<T> {
  return rawRequest<T>(path, { headers: { Accept: 'application/json' } });
}

/** POST/GET/PATCH with the authedRequest pipeline. */
export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  return authedRequest<T>(path, options, { retryAttempted: false });
}

/* ── Typed API surface ─────────────────────────────────────────────────── */

export function fetchHealth(): Promise<HealthData> {
  return requestPublic<HealthData>('/health');
}

export async function fetchReadiness(): Promise<ReadinessData> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/ready`, { headers: { Accept: 'application/json' } });
  } catch {
    throw new ApiRequestError('BACKEND_UNREACHABLE', 0);
  }
  const body = (await response.json()) as ApiResponse<ReadinessData>;
  if (body.success && body.data) {
    return body.data;
  }
  throw new ApiRequestError(body.message || 'Readiness check failed', response.status);
}

export function fetchAuthStatus(): Promise<AuthStatus> {
  return requestPublic<AuthStatus>('/auth/status');
}

export async function fetchChallenge(): Promise<LoginChallenge> {
  const res = await request<{ nonce: string; expiresIn: number }>('/auth/challenge', {
    method: 'POST',
    withCredentials: true,
  });
  return { nonce: res.nonce, expiresIn: res.expiresIn };
}

export async function submitGoogleCredential(params: {
  credential: string;
  nonce: string;
  language: string;
}): Promise<{ user: AuthUser; accessToken: string; isNewUser: boolean }> {
  return request('/auth/google', {
    method: 'POST',
    withCredentials: true,
    body: params,
  });
}

export function refreshSessionRequest(): Promise<{ user: AuthUser; accessToken: string }> {
  return authedRequest<{ user: AuthUser; accessToken: string }>('/auth/refresh', {
    method: 'POST',
    withCredentials: true,
  }, { retryAttempted: true });
}

export function logoutRequest(): Promise<{ revoked: boolean }> {
  return authedRequest<{ revoked: boolean }>('/auth/logout', {
    method: 'POST',
    withCredentials: true,
  }, { retryAttempted: true });
}

export function logoutAllRequest(accessToken: string): Promise<{ revokedCount: number }> {
  return authedRequest<{ revokedCount: number }>('/auth/logout-all', {
    method: 'POST',
    accessToken,
    withCredentials: true,
  }, { retryAttempted: false });
}

export function fetchCurrentUser(accessToken: string): Promise<{ user: AuthUser }> {
  return authedRequest<{ user: AuthUser }>('/auth/me', { accessToken }, { retryAttempted: false });
}

export function updateProfile(
  accessToken: string,
  fields: { displayName?: string; businessName?: string | null; businessType?: string | null },
): Promise<{ user: AuthUser }> {
  return authedRequest<{ user: AuthUser }>('/users/me', {
    method: 'PATCH',
    accessToken,
    body: fields,
  }, { retryAttempted: false });
}

export function completeOnboarding(
  accessToken: string,
  payload: { status: 'completed'; businessName?: string; businessType?: string } | { status: 'skipped' },
): Promise<{ user: AuthUser }> {
  return authedRequest<{ user: AuthUser }>('/users/me/onboarding', {
    method: 'POST',
    accessToken,
    withCredentials: true,
    body: payload,
  }, { retryAttempted: false });
}

export function updatePreferences(
  accessToken: string,
  prefs: { preferredLanguage: 'ms' | 'en' | 'zh' },
): Promise<{ user: AuthUser }> {
  return authedRequest<{ user: AuthUser }>('/users/me/preferences', {
    method: 'PATCH',
    accessToken,
    body: prefs,
  }, { retryAttempted: false });
}
