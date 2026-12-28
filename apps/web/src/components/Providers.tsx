'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  apiRequest,
  clearTokens,
  getStoredAccessToken,
  resolveApiConfig,
  storeTokens,
} from '@/lib/api';
import { DICTIONARY, LOCALE_OPTIONS, type LocaleCode } from '@/lib/i18n';
import type { TokenResponse, UserProfile } from '@/lib/types';

interface AppContextValue {
  user: UserProfile | null;
  authLoading: boolean;
  apiConfigured: boolean;
  apiConfigReason: string | null;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  locale: LocaleCode;
  setLocale: (code: LocaleCode) => void;
  t: (typeof DICTIONARY)['en'];
  refreshUser: () => Promise<UserProfile | null>;
  setSession: (tokens: TokenResponse) => void;
  logout: () => Promise<void>;
  primaryOrgId: string | null;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [locale, setLocaleState] = useState<LocaleCode>('en');

  const cfg = resolveApiConfig();

  const applyLocale = useCallback((code: LocaleCode) => {
    setLocaleState(code);
    const meta = LOCALE_OPTIONS.find((l) => l.code === code) ?? LOCALE_OPTIONS[0];
    if (typeof document !== 'undefined') {
      document.documentElement.lang = code;
      document.documentElement.dir = meta.dir;
    }
    try {
      window.localStorage.setItem('ftw_locale', code);
    } catch {
      // ignore
    }
  }, []);

  const applyTheme = useCallback((next: 'light' | 'dark') => {
    setTheme(next);
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', next);
    }
    try {
      window.localStorage.setItem('ftw_theme', next);
    } catch {
      // ignore
    }
  }, []);

  const toggleTheme = useCallback(() => {
    applyTheme(theme === 'light' ? 'dark' : 'light');
  }, [applyTheme, theme]);

  const refreshUser = useCallback(async (): Promise<UserProfile | null> => {
    if (!resolveApiConfig().ok) {
      setUser(null);
      setAuthLoading(false);
      return null;
    }
    const token = getStoredAccessToken();
    if (!token) {
      setUser(null);
      setAuthLoading(false);
      return null;
    }
    try {
      const profile = await apiRequest<UserProfile>('/api/v1/me');
      setUser(profile);
      return profile;
    } catch {
      clearTokens();
      setUser(null);
      return null;
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const setSession = useCallback((tokens: TokenResponse) => {
    storeTokens(tokens.access_token, tokens.refresh_token);
    setUser(tokens.user);
    setAuthLoading(false);
  }, []);

  const logout = useCallback(async () => {
    try {
      const refreshToken =
        typeof window !== 'undefined' ? window.localStorage.getItem('ftw_refresh_token') : null;
      await apiRequest('/api/v1/auth/logout', {
        method: 'POST',
        body: refreshToken ? { refresh_token: refreshToken } : {},
        auth: false,
      });
    } catch {
      // clear locally regardless
    } finally {
      clearTokens();
      setUser(null);
    }
  }, []);

  useEffect(() => {
    try {
      const savedTheme = window.localStorage.getItem('ftw_theme');
      if (savedTheme === 'dark' || savedTheme === 'light') {
        applyTheme(savedTheme);
      }
      const savedLocale = window.localStorage.getItem('ftw_locale') as LocaleCode | null;
      if (savedLocale && savedLocale in DICTIONARY) {
        applyLocale(savedLocale);
      }
    } catch {
      // ignore
    }
    void refreshUser();
  }, [applyLocale, applyTheme, refreshUser]);

  const primaryOrgId = user?.organizations?.[0]?.id ?? null;

  return (
    <AppContext.Provider
      value={{
        user,
        authLoading,
        apiConfigured: cfg.ok,
        apiConfigReason: cfg.reason ?? null,
        theme,
        toggleTheme,
        locale,
        setLocale: applyLocale,
        t: DICTIONARY[locale],
        refreshUser,
        setSession,
        logout,
        primaryOrgId,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProviders');
  }
  return ctx;
}
