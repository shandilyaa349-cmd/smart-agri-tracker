import * as SecureStore from 'expo-secure-store';
import type { TokenStorageAdapter } from '@ftw/api-client';

const ACCESS_TOKEN_KEY = 'ftw.auth.access_token';
const REFRESH_TOKEN_KEY = 'ftw.auth.refresh_token';

/**
 * Hardware-backed encrypted token storage on Android/iOS via expo-secure-store.
 * No tokens are stored in AsyncStorage or plaintext logs.
 */
export const secureTokenStorage: TokenStorageAdapter = {
  async getAccessToken(): Promise<string | null> {
    try {
      return await SecureStore.getItemAsync(ACCESS_TOKEN_KEY);
    } catch {
      return null;
    }
  },
  async getRefreshToken(): Promise<string | null> {
    try {
      return await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
    } catch {
      return null;
    }
  },
  async setTokens(tokens: { access_token: string; refresh_token: string }): Promise<void> {
    await SecureStore.setItemAsync(ACCESS_TOKEN_KEY, tokens.access_token);
    await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, tokens.refresh_token);
  },
  async clearTokens(): Promise<void> {
    try {
      await SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY);
    } catch {
      // ignore if absent
    }
    try {
      await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
    } catch {
      // ignore if absent
    }
  },
};
