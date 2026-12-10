import { useAuthStore } from '../store/auth';

const API_BASE = import.meta.env.VITE_API_URL ?? '/api/v1';

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function rawFetch<T>(path: string, options: RequestInit = {}, retry = true): Promise<T> {
  const { accessToken, refreshToken, activeOrgId, activeWorkspaceId, setTokens, clearSession } =
    useAuthStore.getState();

  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }
  if (activeOrgId) {
    headers.set('X-Organization-Id', activeOrgId);
  }
  if (activeWorkspaceId) {
    headers.set('X-Workspace-Id', activeWorkspaceId);
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });

  if (res.status === 401 && retry && refreshToken && !path.startsWith('/auth/')) {
    const refreshRes = await fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    if (refreshRes.ok) {
      const refreshData = await refreshRes.json();
      setTokens(refreshData.data.accessToken, refreshData.data.refreshToken);
      return rawFetch<T>(path, options, false);
    } else {
      clearSession();
    }
  }

  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success) {
    throw new ApiClientError(
      res.status,
      json?.error?.code ?? 'REQUEST_FAILED',
      json?.error?.message ?? 'Request failed',
      json?.error?.details
    );
  }

  return json.data as T;
}

export const api = {
  get: <T>(path: string) => rawFetch<T>(path, { method: 'GET' }),
  post: <T>(path: string, body?: unknown) =>
    rawFetch<T>(path, { method: 'POST', body: body ? JSON.stringify(body) : undefined }),
  patch: <T>(path: string, body?: unknown) =>
    rawFetch<T>(path, { method: 'PATCH', body: body ? JSON.stringify(body) : undefined }),
  put: <T>(path: string, body?: unknown) =>
    rawFetch<T>(path, { method: 'PUT', body: body ? JSON.stringify(body) : undefined }),
  delete: <T>(path: string) => rawFetch<T>(path, { method: 'DELETE' }),
};
