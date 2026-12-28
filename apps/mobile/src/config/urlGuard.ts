import { validateApiBaseUrl, type UrlValidationResult } from '@ftw/api-client';

export interface MobileRuntimeConfig {
  rawApiBaseUrl: string;
  apiValidation: UrlValidationResult;
  webBaseUrl: string;
  supportEmail: string;
  isDev: boolean;
}

export function resolveMobileConfig(params: {
  rawApiBaseUrl?: string;
  rawWebBaseUrl?: string;
  rawSupportEmail?: string;
  isDev: boolean;
}): MobileRuntimeConfig {
  const rawApiBaseUrl = (params.rawApiBaseUrl ?? '').trim();
  const apiValidation = validateApiBaseUrl(rawApiBaseUrl, { isDev: params.isDev });
  const webCandidate = (params.rawWebBaseUrl ?? '').trim().replace(/\/+$/, '');
  const webValidation = validateApiBaseUrl(webCandidate, { isDev: params.isDev });

  return {
    rawApiBaseUrl,
    apiValidation,
    webBaseUrl: webValidation.ok ? webValidation.baseUrl : '',
    supportEmail: (params.rawSupportEmail ?? '').trim() || '[OWNER_SUPPORT_EMAIL]',
    isDev: params.isDev,
  };
}
