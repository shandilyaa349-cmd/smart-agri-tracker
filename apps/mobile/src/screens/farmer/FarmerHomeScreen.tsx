import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { CropLot } from '@ftw/api-client';
import { colors, spacing, typography } from '@ftw/ui-tokens';
import {
  Banner,
  Card,
  KeyValueRow,
  PrimaryButton,
  SecondaryButton,
  SectionHeader,
  StatusBadge,
} from '../../components/ui';
import { useApp } from '../../state/AppContext';

export function FarmerHomeScreen(props: { onNavigateTab: (tab: string) => void }) {
  const { apiClient, mode, user, drafts, pendingDraftCount, isSyncingDrafts, syncDraftsNow, t } = useApp();
  const [lots, setLots] = useState<CropLot[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
      setError(err instanceof Error ? err.message : 'Unable to load lots.');
    } finally {
      setLoading(false);
    }
  }, [apiClient, mode]);

  useEffect(() => {
    void loadLots();
  }, [loadLots]);

  const publishedCount = lots.filter((l) => l.status === 'published').length;
  const draftCount = drafts.length;

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadLots} />}
    >
      <SectionHeader
        title={user ? `Hello, ${user.full_name}` : 'Farmer Workspace'}
        subtitle="Track harvests, save offline drafts, and respond to verified buyer RFQs."
        right={
          <StatusBadge
            label={mode === 'live' ? 'Live API' : 'Offline Draft Mode'}
            tone={mode === 'live' ? 'success' : 'offline'}
          />
        }
      />

      {mode === 'offline_drafts' ? (
        <Banner
          tone="offline"
          title="Working in Offline Draft Mode"
          message="Crop drafts you save stay on this device inside local storage. No fake buyer requests or orders are shown. Sign in when connected to a live HTTPS API to sync."
        />
      ) : null}

      {error ? (
        <Banner tone="error" title="Could not refresh lots" message={error} actionLabel="Retry" onAction={loadLots} />
      ) : null}

      <View style={styles.statGrid}>
        <Card style={styles.statCard}>
          <Text style={styles.statNumber}>{mode === 'live' ? lots.length : '—'}</Text>
          <Text style={styles.statLabel}>Server Lots</Text>
        </Card>
        <Card style={styles.statCard}>
          <Text style={styles.statNumber}>{mode === 'live' ? publishedCount : '—'}</Text>
          <Text style={styles.statLabel}>Published</Text>
        </Card>
        <Card style={styles.statCard}>
          <Text style={styles.statNumber}>{draftCount}</Text>
          <Text style={styles.statLabel}>Local Drafts</Text>
        </Card>
      </View>

      {pendingDraftCount > 0 ? (
        <Banner
          tone="warning"
          title={`${pendingDraftCount} draft(s) queued to sync`}
          message={
            mode === 'live'
              ? 'Tap Sync Now to upload queued drafts to your server account.'
              : 'Drafts remain safely queued until you sign in online.'
          }
          actionLabel={mode === 'live' ? (isSyncingDrafts ? 'Syncing...' : 'Sync Now') : undefined}
          onAction={mode === 'live' ? () => void syncDraftsNow({ force: true }) : undefined}
        />
      ) : null}

      <Card>
        <Text style={styles.cardTitle}>{t('lbl_quick_actions')}</Text>
        <View style={styles.actions}>
          <PrimaryButton label={t('btn_add_crop')} onPress={() => props.onNavigateTab('crop')} large />
          <SecondaryButton label={t('btn_browse_rfqs')} onPress={() => props.onNavigateTab('buyers')} />
          <SecondaryButton label={t('btn_trade_tools')} onPress={() => props.onNavigateTab('tools')} />
          <SecondaryButton label={t('btn_notifications_disputes')} onPress={() => props.onNavigateTab('alerts')} />
          <SecondaryButton label={t('btn_open_messages')} onPress={() => props.onNavigateTab('messages')} />
        </View>
      </Card>

      <Card>
        <Text style={styles.cardTitle}>How this marketplace works</Text>
        <KeyValueRow label="Role" value="Facilitator (no payment custody)" />
        <KeyValueRow label="Lot Pooling" value="FPO pooling requires explicit consent" />
        <KeyValueRow label="Matching" value="Deterministic rules (no AI required)" />
        <KeyValueRow label="Offline Safety" value="Drafts persist locally with retry queue" />
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  statGrid: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
  },
  statNumber: {
    fontSize: typography.fontSize.xxl,
    fontWeight: typography.fontWeight.bold,
    color: colors.forestGreenDark,
  },
  statLabel: {
    fontSize: typography.fontSize.xs,
    color: colors.inkSecondary,
    marginTop: 2,
    textAlign: 'center',
  },
  cardTitle: {
    fontSize: typography.fontSize.md,
    fontWeight: typography.fontWeight.bold,
    color: colors.ink,
    marginBottom: spacing.sm,
  },
  actions: {
    gap: spacing.sm,
  },
});
