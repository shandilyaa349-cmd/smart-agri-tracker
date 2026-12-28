import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ApiClientError, type CropLot } from '@ftw/api-client';
import { DraftQueueStore, type KeyValueStorage, type LotDraftPayload } from '../src/storage/draftQueue';

function createMemoryStorage(): KeyValueStorage {
  const map = new Map<string, string>();
  return {
    getItem: async (k) => map.get(k) ?? null,
    setItem: async (k, v) => {
      map.set(k, v);
    },
    removeItem: async (k) => {
      map.delete(k);
    },
  };
}

const SAMPLE_PAYLOAD: LotDraftPayload = {
  crop_name: 'G9 Cavendish Banana',
  variety: 'Grand Naine',
  category_slug: 'fresh-fruits',
  grade: 'Export Grade A',
  quantity_total: '5.0',
  unit: 'mt',
  price_per_unit: '320',
  currency_code: 'USD',
  harvest_date: '2027-02-01',
  expiry_date: '2027-02-20',
  origin_country: 'IN',
  origin_region: 'Jalgaon',
  packaging: '13kg carton',
  min_order_quantity: '1.0',
};

function makeLot(id: string): CropLot {
  return {
    id,
    organization_id: 'org-1',
    farm_id: null,
    crop_name: SAMPLE_PAYLOAD.crop_name,
    variety: SAMPLE_PAYLOAD.variety,
    category_slug: 'fresh-fruits',
    grade: 'Export Grade A',
    quantity_total: '5.0',
    quantity_available: '5.0',
    quantity_reserved: '0.0',
    unit: 'mt',
    price_per_unit: '320',
    currency_code: 'USD',
    harvest_date: '2027-02-01',
    expiry_date: '2027-02-20',
    origin_country: 'IN',
    origin_region: 'Jalgaon',
    packaging: '13kg carton',
    min_order_quantity: '1.0',
    status: 'draft',
    moderation_status: 'pending',
    client_draft_id: 'draft-1',
    created_at: '2026-12-27T00:00:00Z',
    updated_at: '2026-12-27T00:00:00Z',
  };
}

describe('DraftQueueStore', () => {
  it('persists offline drafts and syncs successfully', async () => {
    const store = new DraftQueueStore(createMemoryStorage());
    const saved = await store.upsertDraft({
      client_draft_id: 'draft-1',
      payload: SAMPLE_PAYLOAD,
      queueForSync: true,
    });
    assert.equal(saved.syncStatus, 'pending_sync');

    const summary = await store.syncPending(
      async (req) => {
        assert.equal(req.organization_id, 'org-1');
        assert.equal(req.category_slug, 'fresh-fruits');
        assert.equal(req.grade, 'Export Grade A');
        assert.equal(req.client_draft_id, 'draft-1');
        assert.equal(req.quantity_total, '5.0');
        return makeLot('lot-abc');
      },
      { organizationId: 'org-1' }
    );
    assert.equal(summary.synced, 1);
    assert.equal(summary.failed, 0);
    assert.equal(summary.drafts[0].syncStatus, 'synced');
    assert.equal(summary.drafts[0].syncedLotId, 'lot-abc');
  });

  it('stops on offline error and preserves draft for retry', async () => {
    const store = new DraftQueueStore(createMemoryStorage());
    await store.upsertDraft({ client_draft_id: 'd1', payload: SAMPLE_PAYLOAD, queueForSync: true });
    await store.upsertDraft({ client_draft_id: 'd2', payload: SAMPLE_PAYLOAD, queueForSync: true });

    const summary = await store.syncPending(
      async () => {
        throw new ApiClientError({ code: 'OFFLINE', detail: 'No internet', isOffline: true });
      },
      { organizationId: 'org-1' }
    );
    assert.equal(summary.offlineStopped, true);
    assert.equal(summary.attempted, 1);
    assert.equal(summary.failed, 1);
    assert.equal(summary.drafts[0].syncStatus, 'failed');
    assert.equal(summary.drafts[1].syncStatus, 'pending_sync');
  });

  it('allows manual retry and deletion after failure', async () => {
    const store = new DraftQueueStore(createMemoryStorage());
    await store.upsertDraft({ client_draft_id: 'd1', payload: SAMPLE_PAYLOAD, queueForSync: true });
    await store.syncPending(
      async () => {
        throw new Error('Temporary 503');
      },
      { organizationId: 'org-1' }
    );

    const retried = await store.markForRetry('d1');
    assert.equal(retried[0].syncStatus, 'pending_sync');
    assert.equal(retried[0].lastError, null);

    const remaining = await store.removeDraft('d1');
    assert.equal(remaining.length, 0);
  });

  it('flags invalid draft payload without calling uploadFn', async () => {
    const store = new DraftQueueStore(createMemoryStorage());
    await store.upsertDraft({
      client_draft_id: 'bad',
      payload: { ...SAMPLE_PAYLOAD, quantity_total: '0' },
      queueForSync: true,
    });
    let called = false;
    const summary = await store.syncPending(
      async () => {
        called = true;
        return makeLot('x');
      },
      { organizationId: 'org-1' }
    );
    assert.equal(called, false);
    assert.equal(summary.failed, 1);
    assert.equal(summary.drafts[0].syncStatus, 'failed');
  });
});
