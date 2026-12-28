import Constants from 'expo-constants';
import { resolveMobileConfig, type MobileRuntimeConfig } from './urlGuard';

const extra = (Constants.expoConfig?.extra ?? {}) as Record<string, unknown>;

export function getMobileConfig(): MobileRuntimeConfig {
  const rawApiBaseUrl =
    process.env.EXPO_PUBLIC_API_BASE_URL ||
    (typeof extra.apiBaseUrl === 'string' ? extra.apiBaseUrl : '');

  const rawWebBaseUrl =
    process.env.EXPO_PUBLIC_WEB_BASE_URL ||
    (typeof extra.webBaseUrl === 'string' ? extra.webBaseUrl : '');

  const rawSupportEmail =
    process.env.EXPO_PUBLIC_SUPPORT_EMAIL ||
    (typeof extra.supportEmail === 'string' ? extra.supportEmail : '[OWNER_SUPPORT_EMAIL]');

  return resolveMobileConfig({
    rawApiBaseUrl,
    rawWebBaseUrl,
    rawSupportEmail,
    isDev: typeof __DEV__ !== 'undefined' ? __DEV__ : false,
  });
}

export function getPolicyUrls(config: MobileRuntimeConfig) {
  if (!config.webBaseUrl) {
    return {
      privacy: null,
      terms: null,
      support: null,
      deleteAccount: null,
    };
  }
  return {
    privacy: `${config.webBaseUrl}/privacy.html`,
    terms: `${config.webBaseUrl}/terms.html`,
    support: `${config.webBaseUrl}/support.html`,
    deleteAccount: `${config.webBaseUrl}/delete-account.html`,
  };
}
