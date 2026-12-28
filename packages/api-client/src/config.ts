/**
 * Release-safe API base URL validator.
 * Prevents release builds from silently connecting to localhost, emulator loopbacks,
 * private LAN IPs, or plain HTTP endpoints.
 */

export type UrlValidationResult =
  | { ok: true; baseUrl: string }
  | { ok: false; code: 'MISSING_URL' | 'INVALID_URL' | 'INSECURE_HTTP' | 'LOCALHOST_BLOCKED' | 'PRIVATE_IP_BLOCKED'; reason: string };

const PRIVATE_IPV4_PATTERNS = [
  /^127\./,
  /^10\./,
  /^0\./,
  /^169\.254\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2[0-9]|3[0-1])\./,
];

function isLocalhostHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return (
    lower === 'localhost' ||
    lower.endsWith('.localhost') ||
    lower.endsWith('.local') ||
    lower === '::1' ||
    lower === '[::1]' ||
    lower === '0.0.0.0' ||
    lower === '10.0.2.2' ||
    lower === '10.0.3.2'
  );
}

function isPrivateIpHost(hostname: string): boolean {
  const clean = hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (PRIVATE_IPV4_PATTERNS.some((re) => re.test(clean))) {
    return true;
  }
  // IPv6 loopback, link-local, unique-local
  if (clean === '::1' || clean.startsWith('fe80:') || clean.startsWith('fc') || clean.startsWith('fd')) {
    return true;
  }
  return false;
}

export function validateApiBaseUrl(
  rawUrl: string | undefined | null,
  options: { isDev: boolean }
): UrlValidationResult {
  const trimmed = (rawUrl ?? '').trim();
  if (!trimmed) {
    return {
      ok: false,
      code: 'MISSING_URL',
      reason: 'EXPO_PUBLIC_API_BASE_URL is not configured. Set a live HTTPS API endpoint before connecting.',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      ok: false,
      code: 'INVALID_URL',
      reason: 'EXPO_PUBLIC_API_BASE_URL is not a valid URL.',
    };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      ok: false,
      code: 'INVALID_URL',
      reason: 'API URL must use https:// (or http:// only in local development).',
    };
  }

  if (!options.isDev) {
    if (isLocalhostHost(parsed.hostname)) {
      return {
        ok: false,
        code: 'LOCALHOST_BLOCKED',
        reason: 'Release builds cannot connect to localhost or local emulator addresses.',
      };
    }
    if (isPrivateIpHost(parsed.hostname)) {
      return {
        ok: false,
        code: 'PRIVATE_IP_BLOCKED',
        reason: 'Release builds cannot connect to private/internal IP addresses.',
      };
    }
    if (parsed.protocol !== 'https:') {
      return {
        ok: false,
        code: 'INSECURE_HTTP',
        reason: 'Release builds require an HTTPS API URL for encrypted data in transit.',
      };
    }
  }

  // Normalize without trailing slash
  const normalized = trimmed.replace(/\/+$/, '');
  return { ok: true, baseUrl: normalized };
}
