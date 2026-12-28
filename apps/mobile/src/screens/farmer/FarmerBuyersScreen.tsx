import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  validateQuoteForm,
  type CropLot,
  type MatchResponse,
  type RfqItem,
} from '@ftw/api-client';
import { colors, spacing, typography } from '@ftw/ui-tokens';
import {
  Banner,
  Card,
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
import { useApp } from '../../state/AppContext';
import { BlockUserModal, ReportContentModal } from '../shared/ReportBlockModals';

export function FarmerBuyersScreen() {
  const { apiClient, mode, user, blockedUserIds, notify } = useApp();
  const [rfqs, setRfqs] = useState<RfqItem[]>([]);
  const [myLots, setMyLots] = useState<CropLot[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [matchResult, setMatchResult] = useState<{ title: string; data: MatchResponse } | null>(null);
  const [quoteTarget, setQuoteTarget] = useState<RfqItem | null>(null);
  const [quoteQty, setQuoteQty] = useState('');
  const [quotePrice, setQuotePrice] = useState('');
  const [quoteCurrency, setQuoteCurrency] = useState('USD');
  const [quoteNotes, setQuoteNotes] = useState('');
  const [quoteErrors, setQuoteErrors] = useState<Record<string, string>>({});
  const [submittingQuote, setSubmittingQuote] = useState(false);

  const [reportTarget, setReportTarget] = useState<RfqItem | null>(null);
  const [blockTarget, setBlockTarget] = useState<{ userId: string; label: string } | null>(null);

  const loadData = useCallback(async () => {
    if (mode !== 'live') {
      setRfqs([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [rfqRes, lotRes] = await Promise.all([
        apiClient.listRfqs({ q: query.trim() || undefined, status: 'open', limit: 30 }),
        apiClient.listLots(),
      ]);
      setRfqs(rfqRes.items);
      setMyLots(lotRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load buyer RFQs.');
    } finally {
      setLoading(false);
    }
  }, [apiClient, mode, query]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const viewMatchesForMyFirstLot = async (lot: CropLot) => {
    try {
      const data = await apiClient.getMatchesForLot(lot.id);
      setMatchResult({ title: `Matches for ${lot.crop_name}`, data });
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to load matches.');
    }
  };

  const openQuoteModal = (rfq: RfqItem) => {
    setQuoteTarget(rfq);
    setQuoteQty(rfq.quantity_required);
    setQuotePrice(rfq.target_price_per_unit ?? '');
    setQuoteCurrency(rfq.currency_code || 'USD');
    setQuoteNotes('');
    setQuoteErrors({});
  };

  const submitQuote = async () => {
    if (!quoteTarget) return;
    const sellerOrgId = user?.organizations[0]?.id ?? myLots[0]?.organization_id;
    if (!sellerOrgId) {
      notify('error', 'No organization found for submitting a quote.');
      return;
    }
    const check = validateQuoteForm({
      quantity: quoteQty,
      unit: quoteTarget.unit,
      unit_price: quotePrice,
      currency_code: quoteCurrency,
    });
    setQuoteErrors(check.errors);
    if (!check.valid) return;

    setSubmittingQuote(true);
    try {
      const created = await apiClient.createQuote({
        rfq_id: quoteTarget.id,
        seller_organization_id: sellerOrgId,
        lot_id: myLots[0]?.id,
        quantity: quoteQty.trim(),
        unit: quoteTarget.unit,
        unit_price: quotePrice.trim(),
        currency_code: quoteCurrency.trim().toUpperCase(),
        notes: quoteNotes.trim() || undefined,
        idempotency_key: `quote-${quoteTarget.id}-${Date.now()}`,
      });
      await apiClient.submitQuote(created.id);
      notify('success', 'Quote submitted to buyer. Payment happens offline outside this app.');
      setQuoteTarget(null);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to submit quote.');
    } finally {
      setSubmittingQuote(false);
    }
  };

  const visibleRfqs = rfqs.filter((r) => !r.buyer_user_id || !blockedUserIds.has(r.buyer_user_id));

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadData} />}
    >
      <SectionHeader
        title="Buyer Requirements (RFQs)"
        subtitle="Real open purchase requirements. Deterministic rule-based matching only."
      />

      {mode !== 'live' ? (
        <EmptyState
          title="Offline Draft Mode"
          message="No fake or cached buyer data is shown. Connect to a live HTTPS API and sign in to view real buyer RFQs."
        />
      ) : (
        <>
          <TextField
            label="Search RFQs"
            value={query}
            onChangeText={setQuery}
            placeholder="Crop name or keyword..."
          />
          <SecondaryButton label="Search" onPress={() => void loadData()} style={{ marginBottom: spacing.md }} />

          {myLots.length > 0 ? (
            <Card>
              <Text style={styles.subhead}>Deterministic Match Check (no AI)</Text>
              <Text style={styles.helper}>
                Compare your synced lots against open RFQs using transparent rule-based fit reasons.
              </Text>
              <View style={styles.chipWrap}>
                {myLots.slice(0, 3).map((lot) => (
                  <SecondaryButton
                    key={lot.id}
                    label={`Match: ${lot.crop_name}`}
                    compact
                    onPress={() => void viewMatchesForMyFirstLot(lot)}
                  />
                ))}
              </View>
            </Card>
          ) : null}

          {error ? <Banner tone="error" title="Could not load RFQs" message={error} /> : null}

          {visibleRfqs.length === 0 && !loading ? (
            <EmptyState
              title="No matching buyer RFQs"
              message="There are currently no open RFQs matching your search."
            />
          ) : (
            visibleRfqs.map((rfq) => (
              <Card key={rfq.id}>
                <View style={styles.rowBetween}>
                  <Text style={styles.cardTitle}>{rfq.title}</Text>
                  <StatusBadge label={String(rfq.status)} tone="info" />
                </View>
                {rfq.is_synthetic ? (
                  <StatusBadge label="Synthetic fixture RFQ" tone="warning" style={{ marginBottom: spacing.xs }} />
                ) : null}
                <KeyValueRow
                  label="Crop"
                  value={`${rfq.crop_name}${rfq.grade_required ?? rfq.grade ? ` • ${rfq.grade_required ?? rfq.grade}` : ''}`}
                />
                <KeyValueRow label="Quantity" value={`${rfq.quantity_required} ${rfq.unit}`} />
                {rfq.target_price_per_unit ? (
                  <KeyValueRow
                    label="Target price"
                    value={`${rfq.target_price_per_unit} ${rfq.currency_code} / ${rfq.unit}`}
                  />
                ) : null}
                {rfq.destination_country ? (
                  <KeyValueRow label="Destination" value={rfq.destination_country} />
                ) : null}
                <View style={styles.actions}>
                  <PrimaryButton label="Submit Quote" onPress={() => openQuoteModal(rfq)} />
                  <GhostDangerButton label="Report" onPress={() => setReportTarget(rfq)} />
                  {rfq.buyer_user_id ? (
                    <GhostDangerButton
                      label="Block Buyer"
                      onPress={() =>
                        setBlockTarget({ userId: rfq.buyer_user_id!, label: rfq.title })
                      }
                    />
                  ) : null}
                </View>
              </Card>
            ))
          )}
        </>
      )}

      <ModalSheet
        visible={Boolean(matchResult)}
        title={matchResult?.title ?? 'Matches'}
        subtitle={
          matchResult
            ? `Engine: ${matchResult.data.engine} (AI used: ${String(matchResult.data.ai_used)})`
            : ''
        }
        onClose={() => setMatchResult(null)}
      >
        {matchResult && matchResult.data.matches.length === 0 ? (
          <Text style={{ color: colors.inkSecondary }}>No rule-based matches found yet.</Text>
        ) : (
          matchResult?.data.matches.map((m, idx) => (
            <Card key={m.rfq_id ?? m.id ?? String(idx)}>
              <View style={styles.rowBetween}>
                <Text style={styles.cardTitle}>{m.title ?? m.crop_name ?? `Match #${idx + 1}`}</Text>
                <StatusBadge label={`Score ${m.score}`} tone="success" />
              </View>
              {m.reasons.length > 0 ? (
                <Text style={styles.helper}>Reasons: {m.reasons.join(' • ')}</Text>
              ) : null}
              {m.missing_info.length > 0 ? (
                <Text style={styles.helper}>Missing info: {m.missing_info.join(' • ')}</Text>
              ) : null}
              {m.limitations.length > 0 ? (
                <Text style={styles.limitation}>Limitations: {m.limitations.join(' • ')}</Text>
              ) : null}
            </Card>
          ))
        )}
      </ModalSheet>

      <ModalSheet
        visible={Boolean(quoteTarget)}
        title="Submit Quote"
        subtitle={quoteTarget?.title}
        onClose={() => setQuoteTarget(null)}
      >
        <Banner
          tone="info"
          title="No escrow / direct record only"
          message="Farmer-to-World records quotes and orders only. It does not hold buyer funds or guarantee payment."
        />
        <TextField
          label={`Quantity (${quoteTarget?.unit ?? ''}) *`}
          value={quoteQty}
          onChangeText={setQuoteQty}
          keyboardType="decimal-pad"
          errorText={quoteErrors.quantity}
        />
        <TextField
          label="Unit price *"
          value={quotePrice}
          onChangeText={setQuotePrice}
          keyboardType="decimal-pad"
          errorText={quoteErrors.unit_price}
        />
        <TextField
          label="Currency code *"
          value={quoteCurrency}
          onChangeText={setQuoteCurrency}
          autoCapitalize="characters"
          errorText={quoteErrors.currency_code}
        />
        <TextField
          label="Notes / packaging / terms (optional)"
          value={quoteNotes}
          onChangeText={setQuoteNotes}
          multiline
        />
        <PrimaryButton label="Send Quote" onPress={submitQuote} loading={submittingQuote} large />
      </ModalSheet>

      {reportTarget ? (
        <ReportContentModal
          visible
          targetType="rfq"
          targetId={reportTarget.id}
          targetLabel={reportTarget.title}
          onClose={() => setReportTarget(null)}
        />
      ) : null}
      {blockTarget ? (
        <BlockUserModal
          visible
          userId={blockTarget.userId}
          userLabel={blockTarget.label}
          onClose={() => setBlockTarget(null)}
        />
      ) : null}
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
  cardTitle: {
    fontSize: typography.fontSize.md,
    fontWeight: typography.fontWeight.bold,
    color: colors.ink,
    flex: 1,
  },
  subhead: {
    fontSize: typography.fontSize.base,
    fontWeight: typography.fontWeight.bold,
    color: colors.ink,
  },
  helper: {
    fontSize: typography.fontSize.xs,
    color: colors.inkSecondary,
    marginTop: 4,
    lineHeight: typography.lineHeight.sm,
  },
  limitation: {
    fontSize: typography.fontSize.xs,
    color: colors.warningText,
    marginTop: 4,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.md,
    alignItems: 'center',
  },
});
