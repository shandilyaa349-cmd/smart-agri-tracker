/**
 * API client for the Farmer-to-World FastAPI backend.
 *
 * Environment safety:
 * - Reads NEXT_PUBLIC_API_BASE_URL strictly from env.
 * - Defaults to http://127.0.0.1:8000 ONLY when NODE_ENV !== 'production'.
 * - In production builds, NEVER silently falls back to localhost.
 */

export const ACCESS_TOKEN_KEY = 'ftw_access_token';
export const REFRESH_TOKEN_KEY = 'ftw_refresh_token';

export interface ResolvedApiConfig {
  ok: boolean;
  baseUrl: string | null;
  reason?: string;
}

export function resolveApiConfig(): ResolvedApiConfig {
  const raw = (process.env.NEXT_PUBLIC_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
  if (raw) {
    try {
      const parsed = new URL(raw);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return { ok: false, baseUrl: null, reason: `Unsupported API URL protocol: ${parsed.protocol}` };
      }
      return { ok: true, baseUrl: raw };
    } catch {
      return { ok: false, baseUrl: null, reason: `Invalid NEXT_PUBLIC_API_BASE_URL value: "${raw}"` };
    }
  }

  if (process.env.NODE_ENV !== 'production') {
    return { ok: true, baseUrl: 'http://127.0.0.1:8000' };
  }

  return {
    ok: false,
    baseUrl: null,
    reason: 'NEXT_PUBLIC_API_BASE_URL is not configured for this production build.',
  };
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly detail: string;
  public readonly fieldErrors: Record<string, string>;
  public readonly isConfigError: boolean;
  public readonly isNetworkError: boolean;

  constructor(opts: {
    status?: number;
    detail: string;
    fieldErrors?: Record<string, string>;
    isConfigError?: boolean;
    isNetworkError?: boolean;
  }) {
    super(opts.detail);
    this.name = 'ApiError';
    this.status = opts.status ?? 0;
    this.detail = opts.detail;
    this.fieldErrors = opts.fieldErrors ?? {};
    this.isConfigError = Boolean(opts.isConfigError);
    this.isNetworkError = Boolean(opts.isNetworkError);
  }
}

export function getStoredAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(ACCESS_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function getStoredRefreshToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(REFRESH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function storeTokens(accessToken: string, refreshToken: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
    window.localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
  } catch {
    // ignore quota / storage restrictions
  }
}

export function clearTokens(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(ACCESS_TOKEN_KEY);
    window.localStorage.removeItem(REFRESH_TOKEN_KEY);
  } catch {
    // ignore
  }
}

function parseErrorPayload(body: unknown, status: number): { detail: string; fieldErrors: Record<string, string> } {
  const fieldErrors: Record<string, string> = {};
  if (body && typeof body === 'object') {
    const rec = body as Record<string, unknown>;
    if (typeof rec.detail === 'string') {
      return { detail: rec.detail, fieldErrors };
    }
    if (Array.isArray(rec.detail)) {
      const msgs: string[] = [];
      for (const item of rec.detail) {
        if (item && typeof item === 'object') {
          const entry = item as Record<string, unknown>;
          const loc = Array.isArray(entry.loc) ? entry.loc.slice(1).join('.') : '';
          const msg = typeof entry.msg === 'string' ? entry.msg : 'Invalid value';
          if (loc) fieldErrors[loc] = msg;
          msgs.push(loc ? `${loc}: ${msg}` : msg);
        }
      }
      if (msgs.length > 0) return { detail: msgs.join('; '), fieldErrors };
    }
    if (typeof rec.message === 'string') {
      return { detail: rec.message, fieldErrors };
    }
  }
  return { detail: `Request failed (HTTP ${status}).`, fieldErrors };
}

let refreshPromise: Promise<boolean> | null = null;

async function tryRefresh(baseUrl: string): Promise<boolean> {
  const refreshToken = getStoredRefreshToken();
  if (!refreshToken) return false;
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    try {
      const res = await fetch(`${baseUrl}/api/v1/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });
      if (!res.ok) {
        clearTokens();
        return false;
      }
      const data = await res.json();
      if (data?.access_token && data?.refresh_token) {
        storeTokens(data.access_token, data.refresh_token);
        return true;
      }
      clearTokens();
      return false;
    } catch {
      return false;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined | null>;
  auth?: boolean;
  timeoutMs?: number;
  _retried?: boolean;
}

export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const cfg = resolveApiConfig();
  if (!cfg.ok || !cfg.baseUrl) {
    throw new ApiError({
      detail: cfg.reason ?? 'API base URL is not configured.',
      isConfigError: true,
    });
  }

  const normalized = path.startsWith('/') ? path : `/${path}`;
  const url = new URL(`${cfg.baseUrl}${normalized}`);
  if (options.query) {
    for (const [k, v] of Object.entries(options.query)) {
      if (v !== undefined && v !== null && v !== '') {
        url.searchParams.set(k, String(v));
      }
    }
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  const useAuth = options.auth ?? true;
  if (useAuth) {
    const token = getStoredAccessToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 15000);

  let response: Response;
  try {
    response = await fetch(url.toString(), {
      method: options.method ?? 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
      cache: 'no-store',
    });
  } catch (err) {
    clearTimeout(timeout);
    if (err instanceof Error && err.name === 'AbortError') {
      throw new ApiError({ detail: 'The request timed out. Please try again.', isNetworkError: true });
    }
    throw new ApiError({
      detail: 'Unable to reach the Farmer-to-World API server. Check connectivity and backend status.',
      isNetworkError: true,
    });
  } finally {
    clearTimeout(timeout);
  }

  if (response.status === 401 && useAuth && !options._retried && getStoredRefreshToken()) {
    const refreshed = await tryRefresh(cfg.baseUrl);
    if (refreshed) {
      return apiRequest<T>(path, { ...options, _retried: true });
    }
  }

  let parsed: unknown = null;
  if (response.status !== 204) {
    const ct = response.headers.get('content-type') ?? '';
    if (ct.includes('application/json')) {
      try {
        parsed = await response.json();
      } catch {
        parsed = null;
      }
    } else {
      try {
        const text = await response.text();
        parsed = text ? { detail: text } : null;
      } catch {
        parsed = null;
      }
    }
  }

  if (!response.ok) {
    const errInfo = parseErrorPayload(parsed, response.status);
    throw new ApiError({
      status: response.status,
      detail: errInfo.detail,
      fieldErrors: errInfo.fieldErrors,
    });
  }

  return parsed as T;
}

export function formatMoney(amount: string | number | null | undefined, currency?: string | null): string {
  if (amount === null || amount === undefined || amount === '') return 'On quote';
  const num = typeof amount === 'number' ? amount : Number(amount);
  const code = (currency || 'USD').toUpperCase();
  if (!Number.isFinite(num)) return `${amount} ${code}`;
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: code,
      maximumFractionDigits: num % 1 === 0 ? 0 : 2,
    }).format(num);
  } catch {
    return `${num.toFixed(2)} ${code}`;
  }
}

export function formatQuantity(qty: string | number | null | undefined, unit?: string | null): string {
  if (qty === null || qty === undefined || qty === '') return '—';
  const num = typeof qty === 'number' ? qty : Number(qty);
  const formatted = Number.isFinite(num)
    ? new Intl.NumberFormat('en-US', { maximumFractionDigits: 3 }).format(num)
    : String(qty);
  return unit ? `${formatted} ${unit.toUpperCase()}` : formatted;
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

export function humanize(value: string | null | undefined): string {
  if (!value) return '—';
  return value
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export const COUNTRY_NAMES: Record<string, string> = {
  IN: 'India',
  AE: 'United Arab Emirates',
  SA: 'Saudi Arabia',
  OM: 'Oman',
  QA: 'Qatar',
  GB: 'United Kingdom',
  NL: 'Netherlands',
  DE: 'Germany',
  SG: 'Singapore',
  MY: 'Malaysia',
  US: 'United States',
};

export function countryLabel(code: string | null | undefined): string {
  if (!code) return 'Global';
  const upper = code.toUpperCase();
  return COUNTRY_NAMES[upper] ? `${COUNTRY_NAMES[upper]} (${upper})` : upper;
}
