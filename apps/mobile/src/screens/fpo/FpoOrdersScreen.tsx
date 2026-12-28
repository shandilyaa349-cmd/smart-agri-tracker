import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { OrderRecord } from '@ftw/api-client';
import { colors, spacing, typography } from '@ftw/ui-tokens';
import {
  Banner,
  Card,
  EmptyState,
  KeyValueRow,
  SectionHeader,
  StatusBadge,
} from '../../components/ui';
import { useApp } from '../../state/AppContext';

export function FpoOrdersScreen() {
  const { apiClient, mode } = useApp();
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    if (mode !== 'live') {
      setOrders([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const list = await apiClient.listOrders();
      setOrders(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load order records.');
    } finally {
      setLoading(false);
    }
  }, [apiClient, mode]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadOrders} />}
    >
      <SectionHeader
        title="Orders (Manual Records)"
        subtitle="Trade status records only. No escrow or payment custody."
      />

      <Banner
        tone="info"
        title="Payment disclaimer"
        message="Order statuses are manual records entered by authorized parties — they are NOT proof of bank transfer, escrow, or insured delivery."
      />

      {mode !== 'live' ? (
        <EmptyState
          title="Offline Draft Mode"
          message="Sign in to a live HTTPS API to inspect order records."
        />
      ) : (
        <>
          {error ? <Banner tone="error" title="Could not load orders" message={error} /> : null}
          {orders.length === 0 && !loading ? (
            <EmptyState
              title="No order records yet"
              message="Accepted quotes create manual order records here."
            />
          ) : (
            orders.map((o) => (
              <Card key={o.id}>
                <View style={styles.rowBetween}>
                  <Text style={styles.cardTitle}>Order {o.id.slice(0, 8)}</Text>
                  <StatusBadge label={String(o.status)} tone="info" />
                </View>
                <KeyValueRow label="Quantity" value={`${o.quantity} ${o.unit}`} />
                <KeyValueRow label="Recorded total" value={`${o.total_amount} ${o.currency_code}`} />
                <KeyValueRow label="Escrow" value={o.is_escrow ? 'Yes' : 'No (record only)'} />
                <KeyValueRow label="Created" value={o.created_at.slice(0, 10)} />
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
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  cardTitle: { fontSize: typography.fontSize.md, fontWeight: typography.fontWeight.bold, color: colors.ink },
});
