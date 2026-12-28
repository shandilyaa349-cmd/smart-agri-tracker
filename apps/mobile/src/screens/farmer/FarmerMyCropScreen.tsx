import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  validateLotForm,
  type CropLot,
  type LotLedgerEntry,
  type LotUnit,
} from '@ftw/api-client';
import { colors, spacing, typography } from '@ftw/ui-tokens';
import {
  Banner,
  Card,
  ChipSelector,
  EmptyState,
  GhostDangerButton,
  KeyValueRow,
  ModalSheet,
  PrimaryButton,
  SecondaryButton,
  SectionHeader,
  StatusBadge,
  TextField,
} from '../../components/ui';
import type { LotDraftPayload, OfflineLotDraft } from '../../storage/draftQueue';
import { useApp } from '../../state/AppContext';

const UNIT_OPTIONS: Array<{ value: LotUnit; label: string }> = [
  { value: 'kg', label: 'kg' },
  { value: 'mt', label: 'mt (tonne)' },
  { value: 'crate', label: 'crate' },
  { value: 'box', label: 'box' },
];

const EMPTY_DRAFT: LotDraftPayload = {
  crop_name: '',
  variety: '',
  category_slug: 'fresh-fruits',
  grade: '',
  quantity_total: '',
  unit: 'mt',
  price_per_unit: '',
  currency_code: 'INR',
  harvest_date: '',
  expiry_date: '',
  origin_country: 'IN',
  origin_region: '',
  packaging: '',
  min_order_quantity: '',
};

function draftTone(status: OfflineLotDraft['syncStatus']) {
  switch (status) {
    case 'synced':
      return 'success';
    case 'pending_sync':
    case 'syncing':
      return 'warning';
    case 'failed':
      return 'error';
    default:
      return 'offline';
  }
}

export function FarmerMyCropScreen() {
  const {
    apiClient,
    mode,
    drafts,
    pendingDraftCount,
    isSyncingDrafts,
    saveDraft,
    retryDraft,
    deleteDraft,
    syncDraftsNow,
    notify,
  } = useApp();

  const [lots, setLots] = useState<CropLot[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingDraftId, setEditingDraftId] = useState<string | undefined>(undefined);
  const [editingLotId, setEditingLotId] = useState<string | undefined>(undefined);
  const [form, setForm] = useState<LotDraftPayload>({ ...EMPTY_DRAFT });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [ledgerLot, setLedgerLot] = useState<CropLot | null>(null);
  const [ledgerEntries, setLedgerEntries] = useState<LotLedgerEntry[]>([]);
  const [ledgerLoading, setLedgerLoading] = useState(false);

  const loadLots = useCallback(async () => {
    if (mode !== 'live') {
      setLots([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await apiClient.listLots();
      setLots(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch server lots.');
    } finally {
      setLoading(false);
    }
  }, [apiClient, mode]);

  useEffect(() => {
    void loadLots();
  }, [loadLots]);

  const openNewForm = () => {
    setEditingDraftId(undefined);
    setEditingLotId(undefined);
    setForm({ ...EMPTY_DRAFT });
    setFormErrors({});
    setFormOpen(true);
  };

  const openEditDraft = (draft: OfflineLotDraft) => {
    setEditingDraftId(draft.client_draft_id);
    setEditingLotId(undefined);
    setForm({ ...draft.payload });
    setFormErrors({});
    setFormOpen(true);
  };

  const openEditLot = (lot: CropLot) => {
    setEditingDraftId(undefined);
    setEditingLotId(lot.id);
    setForm({
      crop_name: lot.crop_name,
      variety: lot.variety ?? '',
      category_slug: lot.category_slug ?? '',
      grade: lot.grade ?? '',
      quantity_total: lot.quantity_total,
      unit: lot.unit,
      price_per_unit: lot.price_per_unit ?? '',
      currency_code: lot.currency_code ?? 'INR',
      harvest_date: lot.harvest_date ?? '',
      expiry_date: lot.expiry_date ?? '',
      origin_country: lot.origin_country ?? 'IN',
      origin_region: lot.origin_region ?? '',
      packaging: lot.packaging ?? '',
      min_order_quantity: lot.min_order_quantity ?? '',
    });
    setFormErrors({});
    setFormOpen(true);
  };

  const handleSaveOffline = async (queueForSync: boolean) => {
    const check = validateLotForm(form);
    setFormErrors(check.errors);
    if (!check.valid) return;
    setSaving(true);
    try {
      await saveDraft({
        client_draft_id: editingDraftId,
        payload: form,
        queueForSync,
      });
      notify(
        queueForSync ? 'warning' : 'offline',
        queueForSync
          ? 'Draft queued locally for sync.'
          : 'Draft saved offline on this device.'
      );
      setFormOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitOnline = async () => {
    const check = validateLotForm(form);
    setFormErrors(check.errors);
    if (!check.valid) return;
    if (mode !== 'live') {
      await handleSaveOffline(true);
      return;
    }
    setSaving(true);
    try {
      if (editingLotId) {
        await apiClient.updateLot(editingLotId, {
          variety: form.variety.trim() || undefined,
          grade: form.grade.trim() || undefined,
          price_per_unit: form.price_per_unit.trim() || undefined,
          currency_code: form.currency_code.trim().toUpperCase() || 'INR',
          harvest_date: form.harvest_date.trim() || undefined,
          expiry_date: form.expiry_date.trim() || undefined,
          packaging: form.packaging.trim() || undefined,
          min_order_quantity: form.min_order_quantity.trim() || undefined,
        });
        notify('success', 'Crop lot updated.');
      } else {
        const draft = await saveDraft({
          client_draft_id: editingDraftId,
          payload: form,
          queueForSync: true,
        });
        const summary = await syncDraftsNow({ force: true });
        if (summary.synced > 0) {
          notify('success', `Lot "${draft.payload.crop_name}" synced to server.`);
        }
      }
      setFormOpen(false);
      await loadLots();
    } catch (err) {
      await saveDraft({
        client_draft_id: editingDraftId,
        payload: form,
        queueForSync: true,
      });
      notify(
        'offline',
        `Saved offline for retry: ${err instanceof Error ? err.message : 'Server unreachable'}`
      );
      setFormOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async (lotId: string) => {
    try {
      await apiClient.publishLot(lotId);
      notify('success', 'Lot submitted for review/publishing.');
      await loadLots();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to publish lot.');
    }
  };

  const openLedger = async (lot: CropLot) => {
    setLedgerLot(lot);
    setLedgerLoading(true);
    setLedgerEntries([]);
    try {
      const entries = await apiClient.getLotLedger(lot.id);
      setLedgerEntries(entries);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to load quantity ledger.');
    } finally {
      setLedgerLoading(false);
    }
  };

  const handleSyncAll = async () => {
    await syncDraftsNow({ force: true });
    await loadLots();
  };

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadLots} />}
    >
      <SectionHeader
        title="My Crop Lots"
        subtitle="Create live lots or save offline drafts with automatic retry tracking."
        right={<PrimaryButton label="+ New Lot" onPress={openNewForm} />}
      />

      {error ? (
        <Banner tone="error" title="Could not load lots" message={error} actionLabel="Retry" onAction={loadLots} />
      ) : null}

      <SectionHeader
        title={`Offline Drafts (${drafts.length})`}
        subtitle="Stored locally in AsyncStorage on this device."
        right={
          pendingDraftCount > 0 && mode === 'live' ? (
            <SecondaryButton
              label={isSyncingDrafts ? 'Syncing...' : 'Sync All'}
              compact
              onPress={handleSyncAll}
              disabled={isSyncingDrafts}
            />
          ) : undefined
        }
      />

      {drafts.length === 0 ? (
        <EmptyState
          title="No local drafts"
          message="Drafts created offline or queued during weak connectivity appear here until synced."
          actionLabel="Create Offline Draft"
          onAction={openNewForm}
        />
      ) : (
        drafts.map((d) => (
          <Card key={d.client_draft_id}>
            <View style={styles.rowBetween}>
              <Text style={styles.cardTitle}>{d.payload.crop_name || 'Untitled crop'}</Text>
              <StatusBadge label={d.syncStatus.replace('_', ' ')} tone={draftTone(d.syncStatus)} />
            </View>
            <KeyValueRow
              label="Quantity"
              value={`${d.payload.quantity_total} ${d.payload.unit}`}
            />
            {d.payload.grade ? <KeyValueRow label="Grade" value={d.payload.grade} /> : null}
            {d.payload.price_per_unit ? (
              <KeyValueRow
                label="Price"
                value={`${d.payload.price_per_unit} ${d.payload.currency_code} / ${d.payload.unit}`}
              />
            ) : null}
            <KeyValueRow label="Sync attempts" value={`${d.attempts} / ${d.maxAttempts}`} />
            {d.lastError ? (
              <Banner tone="error" title="Last sync issue" message={d.lastError} style={{ marginTop: spacing.sm }} />
            ) : null}
            <View style={styles.cardActions}>
              {d.syncStatus !== 'synced' ? (
                <SecondaryButton label="Edit" compact onPress={() => openEditDraft(d)} />
              ) : null}
              {d.syncStatus === 'failed' || d.syncStatus === 'draft' ? (
                <SecondaryButton
                  label="Queue & Retry"
                  compact
                  onPress={async () => {
                    await retryDraft(d.client_draft_id);
                    if (mode === 'live') await handleSyncAll();
                  }}
                />
              ) : null}
              <GhostDangerButton label="Delete" onPress={() => void deleteDraft(d.client_draft_id)} />
            </View>
          </Card>
        ))
      )}

      <SectionHeader
        title={`Server Lots (${lots.length})`}
        subtitle={
          mode === 'live'
            ? 'Synced inventory backed by an immutable quantity ledger.'
            : 'Sign in to a live HTTPS API to view synced lots.'
        }
      />

      {mode !== 'live' ? (
        <EmptyState
          title="Offline Draft Mode"
          message="Live server lots are unavailable until you connect and sign in."
        />
      ) : lots.length === 0 && !loading ? (
        <EmptyState
          title="No server lots yet"
          message="Create and sync your first crop lot so matching buyers can discover it."
          actionLabel="Add Crop Lot"
          onAction={openNewForm}
        />
      ) : (
        lots.map((lot) => (
          <Card key={lot.id}>
            <View style={styles.rowBetween}>
              <Text style={styles.cardTitle}>
                {lot.crop_name}
                {lot.variety ? ` • ${lot.variety}` : ''}
              </Text>
              <StatusBadge
                label={lot.status}
                tone={lot.status === 'published' ? 'success' : lot.status === 'draft' ? 'neutral' : 'info'}
              />
            </View>
            {lot.is_synthetic ? (
              <StatusBadge label="Synthetic fixture data" tone="warning" style={{ marginBottom: spacing.xs }} />
            ) : null}
            <KeyValueRow
              label="Available / Total"
              value={`${lot.quantity_available} / ${lot.quantity_total} ${lot.unit}`}
            />
            {lot.grade ? <KeyValueRow label="Grade" value={lot.grade} /> : null}
            {lot.price_per_unit ? (
              <KeyValueRow
                label="Price"
                value={`${lot.price_per_unit} ${lot.currency_code} / ${lot.unit}`}
              />
            ) : null}
            {lot.harvest_date ? <KeyValueRow label="Harvest" value={lot.harvest_date} /> : null}
            <KeyValueRow label="Moderation" value={String(lot.moderation_status)} />
            <View style={styles.cardActions}>
              <SecondaryButton label="Edit" compact onPress={() => openEditLot(lot)} />
              <SecondaryButton label="Ledger" compact onPress={() => void openLedger(lot)} />
              {lot.status === 'draft' ? (
                <PrimaryButton label="Publish" onPress={() => void handlePublish(lot.id)} />
              ) : null}
            </View>
          </Card>
        ))
      )}

      <ModalSheet
        visible={formOpen}
        title={editingLotId ? 'Edit Crop Lot' : editingDraftId ? 'Edit Offline Draft' : 'New Crop Lot'}
        subtitle="Quantities use exact decimal values and explicit metric units."
        onClose={() => setFormOpen(false)}
      >
        <TextField
          label="Crop name *"
          value={form.crop_name}
          onChangeText={(v) => setForm((f) => ({ ...f, crop_name: v }))}
          placeholder="e.g., G9 Cavendish Banana"
          errorText={formErrors.crop_name}
        />
        <TextField
          label="Variety"
          value={form.variety}
          onChangeText={(v) => setForm((f) => ({ ...f, variety: v }))}
          placeholder="e.g., Grand Naine"
        />
        <TextField
          label="Grade"
          value={form.grade}
          onChangeText={(v) => setForm((f) => ({ ...f, grade: v }))}
          placeholder="e.g., Export Grade A"
        />
        <TextField
          label="Total quantity *"
          value={form.quantity_total}
          onChangeText={(v) => setForm((f) => ({ ...f, quantity_total: v }))}
          placeholder="e.g., 5.0"
          keyboardType="decimal-pad"
          errorText={formErrors.quantity_total}
        />
        <ChipSelector
          label="Unit *"
          options={UNIT_OPTIONS}
          selected={form.unit}
          onSelect={(u) => setForm((f) => ({ ...f, unit: u }))}
        />
        <TextField
          label="Indicative price per unit"
          value={form.price_per_unit}
          onChangeText={(v) => setForm((f) => ({ ...f, price_per_unit: v }))}
          placeholder="e.g., 320"
          keyboardType="decimal-pad"
          errorText={formErrors.price_per_unit}
        />
        <TextField
          label="Currency code (ISO-4217)"
          value={form.currency_code}
          onChangeText={(v) => setForm((f) => ({ ...f, currency_code: v }))}
          placeholder="INR, USD, or AED"
          autoCapitalize="characters"
          errorText={formErrors.currency_code}
        />
        <TextField
          label="Harvest date (YYYY-MM-DD)"
          value={form.harvest_date}
          onChangeText={(v) => setForm((f) => ({ ...f, harvest_date: v }))}
          placeholder="2027-01-15"
          errorText={formErrors.harvest_date}
        />
        <TextField
          label="Expiry date (YYYY-MM-DD)"
          value={form.expiry_date}
          onChangeText={(v) => setForm((f) => ({ ...f, expiry_date: v }))}
          placeholder="2027-02-10"
          errorText={formErrors.expiry_date}
        />
        <TextField
          label="Origin country (ISO-2)"
          value={form.origin_country}
          onChangeText={(v) => setForm((f) => ({ ...f, origin_country: v }))}
          placeholder="IN"
          autoCapitalize="characters"
        />
        <TextField
          label="Origin region / district"
          value={form.origin_region}
          onChangeText={(v) => setForm((f) => ({ ...f, origin_region: v }))}
          placeholder="e.g., Jalgaon, Maharashtra"
        />
        <TextField
          label="Packaging"
          value={form.packaging}
          onChangeText={(v) => setForm((f) => ({ ...f, packaging: v }))}
          placeholder="e.g., 13 kg ventilated cartons"
        />
        <TextField
          label="Minimum order quantity"
          value={form.min_order_quantity}
          onChangeText={(v) => setForm((f) => ({ ...f, min_order_quantity: v }))}
          placeholder="e.g., 1.0"
          keyboardType="decimal-pad"
          errorText={formErrors.min_order_quantity}
        />
        <View style={{ gap: spacing.sm, marginTop: spacing.sm }}>
          {mode === 'live' ? (
            <PrimaryButton
              label={editingLotId ? 'Save Changes' : 'Save & Sync Now'}
              onPress={handleSubmitOnline}
              loading={saving}
              large
            />
          ) : null}
          {!editingLotId ? (
            <SecondaryButton
              label={mode === 'live' ? 'Save as Offline Draft Only' : 'Save Offline Draft'}
              onPress={() => void handleSaveOffline(mode !== 'live')}
            />
          ) : null}
        </View>
      </ModalSheet>

      <ModalSheet
        visible={Boolean(ledgerLot)}
        title="Quantity Ledger"
        subtitle={ledgerLot ? `${ledgerLot.crop_name} (${ledgerLot.unit})` : ''}
        onClose={() => setLedgerLot(null)}
      >
        {ledgerLoading ? (
          <Text style={{ color: colors.inkSecondary }}>Loading immutable ledger entries...</Text>
        ) : ledgerEntries.length === 0 ? (
          <Text style={{ color: colors.inkSecondary }}>No ledger entries recorded yet.</Text>
        ) : (
          ledgerEntries.map((entry) => (
            <Card key={entry.id}>
              <KeyValueRow label="Type" value={entry.entry_type} />
              <KeyValueRow label="Delta" value={entry.quantity_delta} />
              {entry.balance_after ? <KeyValueRow label="Balance" value={entry.balance_after} /> : null}
              {entry.note ? <KeyValueRow label="Note" value={entry.note} /> : null}
              <KeyValueRow label="Recorded" value={entry.created_at.slice(0, 19).replace('T', ' ')} />
            </Card>
          ))
        )}
      </ModalSheet>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  cardTitle: {
    fontSize: typography.fontSize.md,
    fontWeight: typography.fontWeight.bold,
    color: colors.ink,
    flex: 1,
  },
  cardActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
});
