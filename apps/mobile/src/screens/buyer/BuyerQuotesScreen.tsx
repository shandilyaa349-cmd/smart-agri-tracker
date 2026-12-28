import React, { useCallback, useEffect, useState } from 'react';
import { Alert, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { Quote } from '@ftw/api-client';
import { colors, spacing, typography } from '@ftw/ui-tokens';
import {
  Banner,
  Card,
  EmptyState,
  GhostDangerButton,
  KeyValueRow,
  PrimaryButton,
  SectionHeader,
  StatusBadge,
} from '../../components/ui';
import { useApp } from '../../state/AppContext';

export function BuyerQuotesScreen() {
  const { apiClient, mode, notify } = useApp();
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadQuotes = useCallback(async () => {
    if (mode !== 'live') {
      setQuotes([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const list = await apiClient.listQuotes();
      setQuotes(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load quotes.');
    } finally {
      setLoading(false);
    }
  }, [apiClient, mode]);

  useEffect(() => {
    void loadQuotes();
  }, [loadQuotes]);

  const confirmAccept = (q: Quote) => {
    Alert.alert(
      'Accept Quote',
      `Accept ${q.quantity} ${q.unit} at ${q.unit_price} ${q.currency_code}/${q.unit}?\n\nThis creates a manual order record only. Farmer-to-World does NOT provide escrow or payment custody.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Accept Quote',
          onPress: async () => {
            try {
              const ver = q.current_version ?? q.version ?? 1;
              const res = await apiClient.acceptQuote(q.id, `accept-${q.id}-v${ver}`);
              notify(
                'success',
                res.already_accepted
                  ? 'Quote was already accepted (idempotent check).'
                  : `Quote accepted. Order record ${res.order.id.slice(0, 8)} created.`
              );
              await loadQuotes();
            } catch (err) {
              notify('error', err instanceof Error ? err.message : 'Unable to accept quote.');
            }
          },
        },
      ]
    );
  };

  const handleReject = async (q: Quote) => {
    try {
      await apiClient.rejectQuote(q.id);
      notify('info', 'Quote rejected.');
      await loadQuotes();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to reject quote.');
    }
  };

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadQuotes} />}
    >
      <SectionHeader
        title="Quotes"
        subtitle="Compare versioned offers side by side. Accepting creates a manual order record."
      />

      <Banner
        tone="info"
        title="Record-only trade workflow"
        message="This app never holds money, offers escrow, or guarantees bank transfers. All payments occur directly between authorized parties."
      />

      {mode !== 'live' ? (
        <EmptyState
          title="Offline Draft Mode"
          message="Sign in to a live HTTPS API to review or accept quotes."
        />
      ) : (
        <>
          {error ? <Banner tone="error" title="Could not load quotes" message={error} /> : null}
          {quotes.length === 0 && !loading ? (
            <EmptyState
              title="No quotes yet"
              message="When sellers respond to your open RFQs, their offers appear here."
            />
          ) : (
            quotes.map((q) => (
              <Card key={q.id}>
                <View style={styles.rowBetween}>
                  <Text style={styles.cardTitle}>Quote v{q.current_version ?? q.version ?? 1}</Text>
                  <StatusBadge
                    label={String(q.status)}
                    tone={
                      q.status === 'accepted'
                        ? 'success'
                        : q.status === 'rejected'
                          ? 'error'
                          : 'info'
                    }
                  />
                </View>
                <KeyValueRow label="Quantity" value={`${q.quantity} ${q.unit}`} />
                <KeyValueRow label="Unit price" value={`${q.unit_price} ${q.currency_code} / ${q.unit}`} />
                {q.incoterm ? <KeyValueRow label="Incoterm" value={q.incoterm} /> : null}
                {q.valid_until ? <KeyValueRow label="Valid until" value={q.valid_until} /> : null}
                {q.notes ? <Text style={styles.notes}>{q.notes}</Text> : null}
                {q.status === 'submitted' || q.status === 'revised' ? (
                  <View style={styles.actions}>
                    <PrimaryButton label="Accept Quote" onPress={() => confirmAccept(q)} />
                    <GhostDangerButton label="Reject" onPress={() => void handleReject(q)} />
                  </View>
                ) : null}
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
  notes: { fontSize: typography.fontSize.sm, color: colors.inkSecondary, marginTop: spacing.xs },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md, alignItems: 'center' },
});
