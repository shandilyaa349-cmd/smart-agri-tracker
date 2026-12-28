import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  FarmerToWorldClient,
  type RegistrableRole,
  type UserBlock,
  type UserProfile,
} from '@ftw/api-client';
import type { StatusTone } from '@ftw/ui-tokens';
import { getMobileConfig } from '../config/env';
import type { MobileRuntimeConfig } from '../config/urlGuard';
import { secureTokenStorage } from '../storage/secureTokens';
import type { LotDraftPayload, OfflineLotDraft, SyncQueueSummary } from '../storage/draftQueue';
import { lotDraftQueue } from '../storage/draftQueueInstance';
import { isRtlLocale, translate, type AppLocale, type TranslationKey } from '../i18n/translations';
import { loadSavedLocale, saveLocale } from '../storage/localeStorage';

export type WorkspaceRole = 'farmer' | 'buyer' | 'fpo';
export type AppMode = 'loading' | 'unauthenticated' | 'live' | 'offline_drafts';

export interface ToastMessage {
  id: number;
  tone: StatusTone;
  text: string;
}

interface AppContextValue {
  runtimeConfig: MobileRuntimeConfig;
  apiClient: FarmerToWorldClient;
  mode: AppMode;
  user: UserProfile | null;
  activeWorkspace: WorkspaceRole;
  setActiveWorkspace: (role: WorkspaceRole) => void;
  sessionExpiredNotice: boolean;
  clearSessionExpiredNotice: () => void;
  toast: ToastMessage | null;
  notify: (tone: StatusTone, text: string) => void;
  dismissToast: () => void;
  // Auth actions
  login: (email: string, password: string) => Promise<void>;
  register: (params: {
    email: string;
    password: string;
    full_name: string;
    role: RegistrableRole;
    organization_name?: string;
    country_code?: string;
    phone?: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
  deleteAccount: (password?: string) => Promise<void>;
  enterOfflineDraftMode: (workspace?: WorkspaceRole) => void;
  exitOfflineDraftMode: () => void;
  refreshProfile: () => Promise<void>;
  // Offline drafts & sync queue
  drafts: OfflineLotDraft[];
  pendingDraftCount: number;
  isSyncingDrafts: boolean;
  saveDraft: (params: {
    client_draft_id?: string;
    payload: LotDraftPayload;
    queueForSync: boolean;
  }) => Promise<OfflineLotDraft>;
  retryDraft: (clientDraftId: string) => Promise<void>;
  deleteDraft: (clientDraftId: string) => Promise<void>;
  syncDraftsNow: (options?: { force?: boolean }) => Promise<SyncQueueSummary>;
  // UGC blocks cache
  blocks: UserBlock[];
  blockedUserIds: Set<string>;
  refreshBlocks: () => Promise<void>;
  blockUser: (blockedUserId: string, reason?: string) => Promise<void>;
  unblockUser: (blockedUserId: string) => Promise<void>;
  // Localization (persisted in AsyncStorage)
  locale: AppLocale;
  isRtl: boolean;
  setLocale: (next: AppLocale) => Promise<void>;
  t: (key: TranslationKey) => string;
}

const AppContext = createContext<AppContextValue | null>(null);

function pickDefaultWorkspace(user: UserProfile | null): WorkspaceRole {
  if (!user) return 'farmer';
  if (user.roles.includes('fpo_manager')) return 'fpo';
  if (user.roles.includes('buyer')) return 'buyer';
  return 'farmer';
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const runtimeConfig = useMemo(() => getMobileConfig(), []);
  const [mode, setMode] = useState<AppMode>('loading');
  const [user, setUser] = useState<UserProfile | null>(null);
  const [activeWorkspace, setActiveWorkspace] = useState<WorkspaceRole>('farmer');
  const [sessionExpiredNotice, setSessionExpiredNotice] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [drafts, setDrafts] = useState<OfflineLotDraft[]>([]);
  const [isSyncingDrafts, setIsSyncingDrafts] = useState(false);
  const [blocks, setBlocks] = useState<UserBlock[]>([]);
  const [locale, setLocaleState] = useState<AppLocale>('en');
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const notify = useCallback((tone: StatusTone, text: string) => {
    const id = Date.now();
    setToast({ id, tone, text });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 5000);
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  const apiClient = useMemo(
    () =>
      new FarmerToWorldClient({
        baseUrl: runtimeConfig.rawApiBaseUrl,
        isDev: runtimeConfig.isDev,
        tokenStorage: secureTokenStorage,
        onSessionExpired: () => {
          setUser(null);
          setBlocks([]);
          setMode('unauthenticated');
          setSessionExpiredNotice(true);
        },
        onTokensRefreshed: (tokens) => {
          setUser(tokens.user);
        },
      }),
    [runtimeConfig.rawApiBaseUrl, runtimeConfig.isDev]
  );

  const loadDrafts = useCallback(async () => {
    const list = await lotDraftQueue.list();
    setDrafts(list);
  }, []);

  const refreshBlocks = useCallback(async () => {
    if (!apiClient.isConfigured()) return;
    try {
      const list = await apiClient.listBlocks();
      setBlocks(list);
    } catch {
      // ignore if offline or unauthenticated
    }
  }, [apiClient]);

  const refreshProfile = useCallback(async () => {
    const me = await apiClient.getMe();
    setUser(me);
  }, [apiClient]);

  useEffect(() => {
    let active = true;
    (async () => {
      const savedLocale = await loadSavedLocale();
      if (active) setLocaleState(savedLocale);
      await loadDrafts();
      if (!apiClient.isConfigured()) {
        if (active) setMode('unauthenticated');
        return;
      }
      const token = await secureTokenStorage.getAccessToken();
      if (!token) {
        if (active) setMode('unauthenticated');
        return;
      }
      try {
        const me = await apiClient.getMe();
        if (!active) return;
        setUser(me);
        setActiveWorkspace(pickDefaultWorkspace(me));
        setMode('live');
        void apiClient.listBlocks().then((list) => active && setBlocks(list)).catch(() => {});
      } catch {
        if (!active) return;
        setMode('unauthenticated');
      }
    })();
    return () => {
      active = false;
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, [apiClient, loadDrafts]);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await apiClient.login({ email: email.trim().toLowerCase(), password });
      setSessionExpiredNotice(false);
      setUser(res.user);
      setActiveWorkspace(pickDefaultWorkspace(res.user));
      setMode('live');
      await refreshBlocks();
      notify('success', `Signed in as ${res.user.full_name}.`);
    },
    [apiClient, notify, refreshBlocks]
  );

  const register = useCallback(
    async (params: {
      email: string;
      password: string;
      full_name: string;
      role: RegistrableRole;
      organization_name?: string;
      country_code?: string;
      phone?: string;
    }) => {
      const res = await apiClient.register({
        ...params,
        email: params.email.trim().toLowerCase(),
        full_name: params.full_name.trim(),
      });
      setSessionExpiredNotice(false);
      setUser(res.user);
      setActiveWorkspace(
        params.role === 'fpo_manager' ? 'fpo' : params.role === 'buyer' ? 'buyer' : 'farmer'
      );
      setMode('live');
      await refreshBlocks();
      notify('success', 'Account created. Welcome to Farmer-to-World.');
    },
    [apiClient, notify, refreshBlocks]
  );

  const logout = useCallback(async () => {
    try {
      if (apiClient.isConfigured()) {
        await apiClient.logout();
      } else {
        await secureTokenStorage.clearTokens();
      }
    } catch {
      await secureTokenStorage.clearTokens();
    }
    setUser(null);
    setBlocks([]);
    setMode('unauthenticated');
    notify('info', 'Signed out. Any unsynced offline drafts remain saved on this device.');
  }, [apiClient, notify]);

  const deleteAccount = useCallback(
    async (password?: string) => {
      await apiClient.deleteAccount({ confirm: 'DELETE', password: password || undefined });
      await lotDraftQueue.clearAll();
      setDrafts([]);
      setUser(null);
      setBlocks([]);
      setMode('unauthenticated');
      notify('success', 'Your account deletion request completed and local device data was cleared.');
    },
    [apiClient, notify]
  );

  const enterOfflineDraftMode = useCallback((workspace: WorkspaceRole = 'farmer') => {
    setActiveWorkspace(workspace);
    setMode('offline_drafts');
  }, []);

  const exitOfflineDraftMode = useCallback(() => {
    setMode('unauthenticated');
  }, []);

  const saveDraft = useCallback(
    async (params: {
      client_draft_id?: string;
      payload: LotDraftPayload;
      queueForSync: boolean;
    }) => {
      const saved = await lotDraftQueue.upsertDraft(params);
      await loadDrafts();
      return saved;
    },
    [loadDrafts]
  );

  const retryDraft = useCallback(
    async (clientDraftId: string) => {
      const updated = await lotDraftQueue.markForRetry(clientDraftId);
      setDrafts(updated);
    },
    []
  );

  const deleteDraft = useCallback(async (clientDraftId: string) => {
    const remaining = await lotDraftQueue.removeDraft(clientDraftId);
    setDrafts(remaining);
  }, []);

  const syncDraftsNow = useCallback(
    async (options?: { force?: boolean }): Promise<SyncQueueSummary> => {
      if (mode !== 'live' || !apiClient.isConfigured()) {
        notify('offline', 'Offline draft mode active. Drafts remain saved until you sign in to a live HTTPS API.');
        return { attempted: 0, synced: 0, failed: 0, offlineStopped: true, drafts };
      }
      const orgId = user?.organizations[0]?.id;
      if (!orgId) {
        notify('error', 'No organization linked to this account. Join or create an organization before syncing lots.');
        return { attempted: 0, synced: 0, failed: 0, offlineStopped: false, drafts };
      }
      setIsSyncingDrafts(true);
      try {
        const summary = await lotDraftQueue.syncPending((req) => apiClient.createLot(req), {
          force: options?.force,
          organizationId: orgId,
        });
        setDrafts(summary.drafts);
        if (summary.synced > 0) {
          notify('success', `Synced ${summary.synced} draft lot(s) to the server.`);
        } else if (summary.offlineStopped) {
          notify('offline', 'Server unreachable. Drafts remain safely queued for retry.');
        } else if (summary.failed > 0) {
          notify('warning', `${summary.failed} draft(s) could not sync. Check error details below.`);
        } else if (summary.attempted === 0) {
          notify('info', 'No pending drafts ready to sync.');
        }
        return summary;
      } finally {
        setIsSyncingDrafts(false);
      }
    },
    [apiClient, drafts, mode, notify, user]
  );

  const blockUser = useCallback(
    async (blockedUserId: string, reason?: string) => {
      await apiClient.blockUser({ blocked_user_id: blockedUserId, reason });
      await refreshBlocks();
      notify('success', 'User blocked. You can manage blocked users in Profile.');
    },
    [apiClient, notify, refreshBlocks]
  );

  const unblockUser = useCallback(
    async (blockedUserId: string) => {
      await apiClient.unblockUser(blockedUserId);
      await refreshBlocks();
      notify('info', 'User unblocked.');
    },
    [apiClient, notify, refreshBlocks]
  );

  const pendingDraftCount = useMemo(
    () => drafts.filter((d) => d.syncStatus === 'pending_sync' || d.syncStatus === 'failed').length,
    [drafts]
  );

  const blockedUserIds = useMemo(
    () => new Set(blocks.map((b) => b.blocked_user_id)),
    [blocks]
  );

  const setLocale = useCallback(async (next: AppLocale) => {
    setLocaleState(next);
    await saveLocale(next);
  }, []);

  const t = useCallback((key: TranslationKey) => translate(locale, key), [locale]);
  const isRtl = useMemo(() => isRtlLocale(locale), [locale]);

  const value: AppContextValue = {
    runtimeConfig,
    apiClient,
    mode,
    user,
    activeWorkspace,
    setActiveWorkspace,
    sessionExpiredNotice,
    clearSessionExpiredNotice: () => setSessionExpiredNotice(false),
    toast,
    notify,
    dismissToast,
    login,
    register,
    logout,
    deleteAccount,
    enterOfflineDraftMode,
    exitOfflineDraftMode,
    refreshProfile,
    drafts,
    pendingDraftCount,
    isSyncingDrafts,
    saveDraft,
    retryDraft,
    deleteDraft,
    syncDraftsNow,
    blocks,
    blockedUserIds,
    refreshBlocks,
    blockUser,
    unblockUser,
    locale,
    isRtl,
    setLocale,
    t,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
