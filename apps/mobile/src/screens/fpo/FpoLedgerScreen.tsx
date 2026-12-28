import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text } from 'react-native';
import type { PooledLot } from '@ftw/api-client';
import { colors, spacing, typography } from '@ftw/ui-tokens';
import {
  Banner,
  Card,
  EmptyState,
  KeyValueRow,
  SectionHeader,
} from '../../components/ui';
import { useApp } from '../../state/AppContext';

export function FpoLedgerScreen() {
  const { apiClient, mode } = useApp();
  const [pooledLots, setPooledLots] = useState<PooledLot[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (mode !== 'live') {
      setPooledLots([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const list = await apiClient.listPooledLots();
      setPooledLots(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load ledger.');
    } finally {
      setLoading(false);
    }
  }, [apiClient, mode]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadData} />}
    >
      <SectionHeader
        title="Member Reconciliation Ledger"
        subtitle="Farmer net receipt = accepted quantity × agreed farmer rate − disclosed deductions."
      />

      <Banner
        tone="info"
        title="Transparent accounting distinction"
        message="Gross buyer order value is NOT platform revenue. Payment statuses shown in records do NOT prove bank transfer."
      />

      {mode !== 'live' ? (
        <EmptyState
          title="Offline Draft Mode"
          message="Connect to a live HTTPS API to inspect pooled contribution reconciliation records."
        />
      ) : (
        <>
          {error ? <Banner tone="error" title="Could not load ledger" message={error} /> : null}
          {pooledLots.length === 0 && !loading ? (
            <EmptyState
              title="No ledger records yet"
              message="Add member contributions to a pooled lot to inspect transparent allocation records."
            />
          ) : (
            pooledLots.map((p) => (
              <Card key={p.id}>
                <Text style={styles.cardTitle}>{p.title}</Text>
                <KeyValueRow label="Crop" value={p.crop_name} />
                <KeyValueRow label="Total pooled" value={`${p.total_quantity} ${p.unit}`} />
                {(p.contributions ?? []).length === 0 ? (
                  <Text style={styles.emptyContrib}>No member contributions recorded yet.</Text>
                ) : (
                  (p.contributions ?? []).map((c) => (
                    <KeyValueRow
                      key={c.id}
                      label={`Lot ${c.lot_id.slice(0, 8)} (consent: ${c.consent_given ? 'yes' : 'no'})`}
                      value={`${c.quantity} ${p.unit}${c.agreed_farmer_rate ? ` @ ${c.agreed_farmer_rate}` : ''}`}
                    />
                  ))
                )}
              </Card>
            ))
          )}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  cardTitle: {
    fontSize: typography.fontSize.md,
    fontWeight: typography.fontWeight.bold,
    color: colors.ink,
    marginBottom: spacing.xs,
  },
  emptyContrib: {
    fontSize: typography.fontSize.xs,
    color: colors.inkMuted,
    marginTop: spacing.xs,
  },
});
