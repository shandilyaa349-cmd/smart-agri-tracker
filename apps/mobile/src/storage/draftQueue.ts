/**
 * Pure offline crop lot draft persistence & sync queue with retry.
 * Storage adapter is injected so this module runs identically in React Native (AsyncStorage)
 * and Node 22 unit tests (in-memory adapter).
 */

import {
  ApiClientError,
  validateLotForm,
  type CreateLotRequest,
  type CropLot,
  type LotUnit,
} from '@ftw/api-client';

export type DraftSyncStatus = 'draft' | 'pending_sync' | 'syncing' | 'failed' | 'synced';

export interface LotDraftPayload {
  crop_name: string;
  variety: string;
  category_slug: string;
  grade: string;
  quantity_total: string;
  unit: LotUnit;
  price_per_unit: string;
  currency_code: string;
  harvest_date: string;
  expiry_date: string;
  origin_country: string;
  origin_region: string;
  packaging: string;
  min_order_quantity: string;
}

export interface OfflineLotDraft {
  client_draft_id: string;
  payload: LotDraftPayload;
  syncStatus: DraftSyncStatus;
  attempts: number;
  maxAttempts: number;
  lastError: string | null;
  lastAttemptAt: string | null;
  nextRetryAt: string | null;
  syncedLotId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface KeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export const LOT_DRAFTS_STORAGE_KEY = 'ftw.offline.lot_drafts.v1';

export function generateDraftId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `draft-${Date.now()}-${rand}`;
}

export function computeBackoffMs(attempts: number): number {
  const capped = Math.min(Math.max(attempts, 1), 5);
  return 5_000 * Math.pow(2, capped - 1);
}

export function draftToCreateLotRequest(
  draft: OfflineLotDraft,
  organizationId: string
): CreateLotRequest {
  const p = draft.payload;
  return {
    organization_id: organizationId,
    crop_name: p.crop_name.trim(),
    variety: p.variety.trim() || undefined,
    category_slug: p.category_slug.trim() || 'other',
    grade: p.grade.trim() || 'Standard',
    quantity_total: p.quantity_total.trim(),
    unit: p.unit,
    price_per_unit: p.price_per_unit.trim() || undefined,
    currency_code: p.currency_code.trim().toUpperCase() || 'INR',
    harvest_date: p.harvest_date.trim() || undefined,
    expiry_date: p.expiry_date.trim() || undefined,
    origin_country: p.origin_country.trim().toUpperCase() || 'IN',
    origin_region: p.origin_region.trim() || undefined,
    packaging: p.packaging.trim() || undefined,
    min_order_quantity: p.min_order_quantity.trim() || undefined,
    client_draft_id: draft.client_draft_id,
  };
}

export interface SyncQueueSummary {
  attempted: number;
  synced: number;
  failed: number;
  offlineStopped: boolean;
  drafts: OfflineLotDraft[];
}

export class DraftQueueStore {
  private readonly storage: KeyValueStorage;
  private readonly key: string;
  private readonly now: () => Date;

  constructor(storage: KeyValueStorage, options?: { key?: string; now?: () => Date }) {
    this.storage = storage;
    this.key = options?.key ?? LOT_DRAFTS_STORAGE_KEY;
    this.now = options?.now ?? (() => new Date());
  }

  public async list(): Promise<OfflineLotDraft[]> {
    const raw = await this.storage.getItem(this.key);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as OfflineLotDraft[]) : [];
    } catch {
      return [];
    }
  }

  private async saveAll(drafts: OfflineLotDraft[]): Promise<void> {
    await this.storage.setItem(this.key, JSON.stringify(drafts));
  }

  public async upsertDraft(params: {
    client_draft_id?: string;
    payload: LotDraftPayload;
    queueForSync: boolean;
  }): Promise<OfflineLotDraft> {
    const drafts = await this.list();
    const nowIso = this.now().toISOString();
    const existingIdx = params.client_draft_id
      ? drafts.findIndex((d) => d.client_draft_id === params.client_draft_id)
      : -1;

    const status: DraftSyncStatus = params.queueForSync ? 'pending_sync' : 'draft';

    if (existingIdx >= 0) {
      const updated: OfflineLotDraft = {
        ...drafts[existingIdx],
        payload: { ...params.payload },
        syncStatus: drafts[existingIdx].syncStatus === 'synced' ? 'synced' : status,
        lastError: null,
        nextRetryAt: null,
        updatedAt: nowIso,
      };
      drafts[existingIdx] = updated;
      await this.saveAll(drafts);
      return updated;
    }

    const created: OfflineLotDraft = {
      client_draft_id: params.client_draft_id ?? generateDraftId(),
      payload: { ...params.payload },
      syncStatus: status,
      attempts: 0,
      maxAttempts: 5,
      lastError: null,
      lastAttemptAt: null,
      nextRetryAt: null,
      syncedLotId: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    drafts.unshift(created);
    await this.saveAll(drafts);
    return created;
  }

  public async markForRetry(clientDraftId: string): Promise<OfflineLotDraft[]> {
    const drafts = await this.list();
    const nowIso = this.now().toISOString();
    const updated = drafts.map((d) =>
      d.client_draft_id === clientDraftId && d.syncStatus !== 'synced'
        ? {
            ...d,
            syncStatus: 'pending_sync' as const,
            lastError: null,
            nextRetryAt: null,
            updatedAt: nowIso,
          }
        : d
    );
    await this.saveAll(updated);
    return updated;
  }

  public async removeDraft(clientDraftId: string): Promise<OfflineLotDraft[]> {
    const drafts = await this.list();
    const remaining = drafts.filter((d) => d.client_draft_id !== clientDraftId);
    await this.saveAll(remaining);
    return remaining;
  }

  public async clearAll(): Promise<void> {
    await this.storage.removeItem(this.key);
  }

  /**
   * Attempts to upload all pending (or due failed) drafts via uploadFn.
   * Stops immediately on offline/config errors while preserving drafts intact.
   */
  public async syncPending(
    uploadFn: (req: CreateLotRequest) => Promise<CropLot>,
    options: { force?: boolean; organizationId: string }
  ): Promise<SyncQueueSummary> {
    const drafts = await this.list();
    const nowMs = this.now().getTime();
    let attempted = 0;
    let synced = 0;
    let failed = 0;
    let offlineStopped = false;

    for (let i = 0; i < drafts.length; i += 1) {
      const d = drafts[i];
      if (d.syncStatus === 'synced') continue;
      if (d.syncStatus === 'draft') continue;
      if (!options.force && d.syncStatus === 'failed') {
        if (d.attempts >= d.maxAttempts) continue;
        if (d.nextRetryAt && Date.parse(d.nextRetryAt) > nowMs) continue;
      }

      const check = validateLotForm(d.payload);
      if (!check.valid) {
        drafts[i] = {
          ...d,
          syncStatus: 'failed',
          lastError: Object.values(check.errors)[0] || 'Fix validation errors before syncing.',
          lastAttemptAt: this.now().toISOString(),
          updatedAt: this.now().toISOString(),
        };
        failed += 1;
        await this.saveAll(drafts);
        continue;
      }

      attempted += 1;
      drafts[i] = {
        ...d,
        syncStatus: 'syncing',
        attempts: d.attempts + 1,
        lastAttemptAt: this.now().toISOString(),
        updatedAt: this.now().toISOString(),
      };
      await this.saveAll(drafts);

      try {
        const createdLot = await uploadFn(
          draftToCreateLotRequest(drafts[i], options.organizationId)
        );
        drafts[i] = {
          ...drafts[i],
          syncStatus: 'synced',
          syncedLotId: createdLot.id,
          lastError: null,
          nextRetryAt: null,
          updatedAt: this.now().toISOString(),
        };
        synced += 1;
        await this.saveAll(drafts);
      } catch (err) {
        const isOffline =
          err instanceof ApiClientError && (err.isOffline || err.isConfigError || err.code === 'TIMEOUT');
        const message =
          err instanceof ApiClientError
            ? err.detail
            : err instanceof Error
              ? err.message
              : 'Sync failed. Draft remains saved locally.';

        const retryAt = new Date(this.now().getTime() + computeBackoffMs(drafts[i].attempts)).toISOString();
        drafts[i] = {
          ...drafts[i],
          syncStatus: 'failed',
          lastError: message,
          nextRetryAt: isOffline ? null : retryAt,
          updatedAt: this.now().toISOString(),
        };
        failed += 1;
        await this.saveAll(drafts);

        if (isOffline) {
          offlineStopped = true;
          break;
        }
      }
    }

    return { attempted, synced, failed, offlineStopped, drafts };
  }
}
