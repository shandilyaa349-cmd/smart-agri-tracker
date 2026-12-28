import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  validateRfqForm,
  type LotUnit,
  type MatchResponse,
  type RfqItem,
} from '@ftw/api-client';
import { colors, spacing, typography } from '@ftw/ui-tokens';
import {
  Banner,
  Card,
  ChipSelector,
  EmptyState,
  KeyValueRow,
  ModalSheet,
  PrimaryButton,
  SecondaryButton,
  SectionHeader,
  StatusBadge,
  TextField,
} from '../../components/ui';
import { useApp } from '../../state/AppContext';

const UNIT_OPTIONS: Array<{ value: LotUnit; label: string }> = [
  { value: 'kg', label: 'kg' },
  { value: 'mt', label: 'mt (tonne)' },
  { value: 'crate', label: 'crate' },
  { value: 'box', label: 'box' },
];

export function BuyerRequestsScreen() {
  const { apiClient, mode, user, notify } = useApp();
  const [rfqs, setRfqs] = useState<RfqItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [cropName, setCropName] = useState('');
  const [grade, setGrade] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState<LotUnit>('mt');
  const [targetPrice, setTargetPrice] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [destination, setDestination] = useState('AE');
  const [notes, setNotes] = useState('');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [matchResult, setMatchResult] = useState<{ title: string; data: MatchResponse } | null>(null);

  const loadRfqs = useCallback(async () => {
    if (mode !== 'live') {
      setRfqs([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.listRfqs({ mine: true, limit: 30 });
      setRfqs(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load your RFQs.');
    } finally {
      setLoading(false);
    }
  }, [apiClient, mode]);

  useEffect(() => {
    void loadRfqs();
  }, [loadRfqs]);

  const handleCreate = async () => {
    const check = validateRfqForm({
      title,
      crop_name: cropName,
      quantity_required: quantity,
      unit,
      target_price_per_unit: targetPrice,
      currency_code: currency,
      destination_country: destination,
    });
    setFormErrors(check.errors);
    if (!check.valid) return;

    const orgId = user?.organizations[0]?.id;
    if (!orgId) {
      notify('error', 'No organization linked to this account. Join or create an organization first.');
      return;
    }

    setSubmitting(true);
    try {
      await apiClient.createRfq({
        organization_id: orgId,
        title: title.trim(),
        crop_name: cropName.trim(),
        category_slug: 'fresh-fruits',
        grade_required: grade.trim() || 'any',
        quantity_required: quantity.trim(),
        unit,
        target_price_per_unit: targetPrice.trim() || undefined,
        currency_code: currency.trim().toUpperCase() || 'USD',
        destination_country: destination.trim().toUpperCase(),
        description: notes.trim() || undefined,
      });
      notify('success', 'RFQ posted.');
      setFormOpen(false);
      setTitle('');
      setCropName('');
      setGrade('');
      setQuantity('');
      setTargetPrice('');
      setNotes('');
      await loadRfqs();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Could not post RFQ.');
    } finally {
      setSubmitting(false);
    }
  };

  const viewMatches = async (rfq: RfqItem) => {
    try {
      const data = await apiClient.getMatchesForRfq(rfq.id);
      setMatchResult({ title: `Matches for ${rfq.title}`, data });
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to load matches.');
    }
  };

  const closeRfq = async (rfqId: string) => {
    try {
      await apiClient.closeRfq(rfqId);
      notify('info', 'RFQ closed.');
      await loadRfqs();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Could not close RFQ.');
    }
  };

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadRfqs} />}
    >
      <SectionHeader
        title="My Requests (RFQs)"
        subtitle="Post structured purchase requirements and inspect deterministic lot matches."
        right={mode === 'live' ? <PrimaryButton label="+ Post RFQ" onPress={() => setFormOpen(true)} /> : undefined}
      />

      {mode !== 'live' ? (
        <EmptyState
          title="Offline Draft Mode"
          message="Sign in to a live HTTPS API to post or manage buyer RFQs."
        />
      ) : (
        <>
          {error ? <Banner tone="error" title="Could not load RFQs" message={error} /> : null}
          {rfqs.length === 0 && !loading ? (
            <EmptyState
              title="No RFQs posted yet"
              message="Post your first agricultural requirement so verified growers and FPOs can quote."
              actionLabel="Post RFQ"
              onAction={() => setFormOpen(true)}
            />
          ) : (
            rfqs.map((rfq) => {
              const gradeLabel = rfq.grade_required ?? rfq.grade;
              return (
                <Card key={rfq.id}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.cardTitle}>{rfq.title}</Text>
                    <StatusBadge
                      label={String(rfq.status)}
                      tone={rfq.status === 'closed' ? 'neutral' : 'info'}
                    />
                  </View>
                  <KeyValueRow label="Crop" value={`${rfq.crop_name}${gradeLabel ? ` • ${gradeLabel}` : ''}`} />
                  <KeyValueRow label="Required" value={`${rfq.quantity_required} ${rfq.unit}`} />
                  {rfq.destination_country ? (
                    <KeyValueRow label="Destination" value={rfq.destination_country} />
                  ) : null}
                  <View style={styles.actions}>
                    <SecondaryButton label="View Matches" compact onPress={() => void viewMatches(rfq)} />
                    {rfq.status !== 'closed' ? (
                      <SecondaryButton label="Close RFQ" compact onPress={() => void closeRfq(rfq.id)} />
                    ) : null}
                  </View>
                </Card>
              );
            })
          )}
        </>
      )}

      <ModalSheet
        visible={formOpen}
        title="Post Purchase Requirement"
        subtitle="Specify crop, grade, exact decimal quantity, and unit."
        onClose={() => setFormOpen(false)}
      >
        <TextField
          label="Requirement title *"
          value={title}
          onChangeText={setTitle}
          placeholder="e.g., Grade A Banana Monthly Supply"
          errorText={formErrors.title}
        />
        <TextField
          label="Crop name *"
          value={cropName}
          onChangeText={setCropName}
          placeholder="e.g., G9 Cavendish Banana"
          errorText={formErrors.crop_name}
        />
        <TextField label="Grade" value={grade} onChangeText={setGrade} placeholder="Export Grade A" />
        <TextField
          label="Quantity required *"
          value={quantity}
          onChangeText={setQuantity}
          placeholder="20"
          keyboardType="decimal-pad"
          errorText={formErrors.quantity_required}
        />
        <ChipSelector label="Unit *" options={UNIT_OPTIONS} selected={unit} onSelect={setUnit} />
        <TextField
          label="Target price per unit (optional)"
          value={targetPrice}
          onChangeText={setTargetPrice}
          keyboardType="decimal-pad"
          errorText={formErrors.target_price_per_unit}
        />
        <TextField
          label="Currency code"
          value={currency}
          onChangeText={setCurrency}
          autoCapitalize="characters"
          errorText={formErrors.currency_code}
        />
        <TextField
          label="Destination country (ISO-2) *"
          value={destination}
          onChangeText={setDestination}
          placeholder="AE"
          autoCapitalize="characters"
          errorText={formErrors.destination_country}
        />
        <TextField label="Description / notes (optional)" value={notes} onChangeText={setNotes} multiline />
        <PrimaryButton label="Post RFQ" onPress={handleCreate} loading={submitting} large />
      </ModalSheet>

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
          <Text style={{ color: colors.inkSecondary }}>No matching lots available right now.</Text>
        ) : (
          matchResult?.data.matches.map((m, idx) => (
            <Card key={m.lot_id ?? m.id ?? String(idx)}>
              <View style={styles.rowBetween}>
                <Text style={styles.cardTitle}>{m.crop_name ?? m.title ?? `Candidate #${idx + 1}`}</Text>
                <StatusBadge label={`Score ${m.score}`} tone="success" />
              </View>
              {m.reasons.length > 0 ? <Text style={styles.helper}>Reasons: {m.reasons.join(' • ')}</Text> : null}
              {m.missing_info.length > 0 ? (
                <Text style={styles.helper}>Missing: {m.missing_info.join(' • ')}</Text>
              ) : null}
              {m.limitations.length > 0 ? (
                <Text style={styles.limitation}>Limitations: {m.limitations.join(' • ')}</Text>
              ) : null}
            </Card>
          ))
        )}
      </ModalSheet>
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
  cardTitle: { fontSize: typography.fontSize.md, fontWeight: typography.fontWeight.bold, color: colors.ink, flex: 1 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md },
  helper: { fontSize: typography.fontSize.xs, color: colors.inkSecondary, marginTop: 4 },
  limitation: { fontSize: typography.fontSize.xs, color: colors.warningText, marginTop: 4 },
});
