/**
 * Structured error model for API client calls.
 */

export type ApiErrorCode =
  | 'OFFLINE'
  | 'TIMEOUT'
  | 'CONFIG_ERROR'
  | 'AUTH_EXPIRED'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'VALIDATION_ERROR'
  | 'RATE_LIMITED'
  | 'SERVER_ERROR'
  | 'NETWORK_ERROR'
  | 'UNKNOWN';

export interface FieldError {
  field: string;
  message: string;
}

export class ApiClientError extends Error {
  public readonly code: ApiErrorCode;
  public readonly status: number | null;
  public readonly detail: string;
  public readonly isOffline: boolean;
  public readonly isAuthExpired: boolean;
  public readonly isConfigError: boolean;
  public readonly fieldErrors: FieldError[];

  constructor(params: {
    code: ApiErrorCode;
    detail: string;
    status?: number | null;
    isOffline?: boolean;
    isAuthExpired?: boolean;
    isConfigError?: boolean;
    fieldErrors?: FieldError[];
    cause?: unknown;
  }) {
    super(params.detail);
    this.name = 'ApiClientError';
    this.code = params.code;
    this.status = params.status ?? null;
    this.detail = params.detail;
    this.isOffline = params.isOffline ?? params.code === 'OFFLINE';
    this.isAuthExpired = params.isAuthExpired ?? params.code === 'AUTH_EXPIRED';
    this.isConfigError = params.isConfigError ?? params.code === 'CONFIG_ERROR';
    this.fieldErrors = params.fieldErrors ?? [];
    if (params.cause !== undefined) {
      (this as Error & { cause?: unknown }).cause = params.cause;
    }
  }
}

export function isOfflineNetworkError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  const msg = err.message.toLowerCase();
  return (
    err.name === 'TypeError' &&
    (msg.includes('network request failed') ||
      msg.includes('failed to fetch') ||
      msg.includes('fetch failed') ||
      msg.includes('networkerror') ||
      msg.includes('internet connection appears to be offline') ||
      msg.includes('unable to resolve host') ||
      msg.includes('econnrefused') ||
      msg.includes('enotfound'))
  );
}

export function mapHttpStatusToCode(status: number): ApiErrorCode {
  if (status === 401) return 'UNAUTHORIZED';
  if (status === 403) return 'FORBIDDEN';
  if (status === 404) return 'NOT_FOUND';
  if (status === 409) return 'CONFLICT';
  if (status === 422 || status === 400) return 'VALIDATION_ERROR';
  if (status === 429) return 'RATE_LIMITED';
  if (status >= 500) return 'SERVER_ERROR';
  return 'UNKNOWN';
}

export function parseFastApiErrorBody(body: unknown, fallbackStatus: number): {
  detail: string;
  serverCode?: string;
  fieldErrors: FieldError[];
} {
  const fieldErrors: FieldError[] = [];
  if (body && typeof body === 'object') {
    const obj = body as Record<string, unknown>;
    const serverCode = typeof obj.code === 'string' ? obj.code : undefined;

    if (typeof obj.detail === 'string') {
      return { detail: obj.detail, serverCode, fieldErrors };
    }

    if (Array.isArray(obj.detail)) {
      const messages: string[] = [];
      for (const item of obj.detail) {
        if (item && typeof item === 'object') {
          const entry = item as Record<string, unknown>;
          const loc = Array.isArray(entry.loc) ? entry.loc.map(String).join('.') : 'field';
          const msg = typeof entry.msg === 'string' ? entry.msg : 'Invalid value';
          fieldErrors.push({ field: loc, message: msg });
          messages.push(`${loc}: ${msg}`);
        }
      }
      if (messages.length > 0) {
        return { detail: messages.join('; '), serverCode, fieldErrors };
      }
    }
  }
  return {
    detail: `Request failed with status ${fallbackStatus}.`,
    fieldErrors,
  };
}
