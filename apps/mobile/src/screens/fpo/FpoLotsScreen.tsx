import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  isPositiveDecimalString,
  type CollectionEvent,
  type LotUnit,
  type PooledLot,
  type QualityInspection,
} from '@ftw/api-client';
import { colors, radii, spacing, touchTarget, typography } from '@ftw/ui-tokens';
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

export function FpoLotsScreen() {
  const { apiClient, mode, user, notify } = useApp();
  const [pooledLots, setPooledLots] = useState<PooledLot[]>([]);
  const [collections, setCollections] = useState<CollectionEvent[]>([]);
  const [inspections, setInspections] = useState<QualityInspection[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [cropName, setCropName] = useState('');
  const [grade, setGrade] = useState('');
  const [unit, setUnit] = useState<LotUnit>('mt');
  const [submitting, setSubmitting] = useState(false);

  const [contribTarget, setContribTarget] = useState<PooledLot | null>(null);
  const [lotId, setLotId] = useState('');
  const [contribQty, setContribQty] = useState('');
  const [farmerRate, setFarmerRate] = useState('');
  const [consentGiven, setConsentGiven] = useState(false);

  const fpoOrg = user?.organizations.find((o) => o.role === 'fpo_manager') ?? user?.organizations[0];

  const loadPooledLots = useCallback(async () => {
    if (mode !== 'live') {
      setPooledLots([]);
      setCollections([]);
      setInspections([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [list, colList, inspList] = await Promise.all([
        apiClient.listPooledLots(),
        apiClient.listCollections().catch(() => []),
        apiClient.listInspections().catch(() => []),
      ]);
      setPooledLots(list);
      setCollections(colList);
      setInspections(inspList);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load pooled lots.');
    } finally {
      setLoading(false);
    }
  }, [apiClient, mode]);

  useEffect(() => {
    void loadPooledLots();
  }, [loadPooledLots]);

  const handleCreatePool = async () => {
    if (!fpoOrg?.id) {
      notify('error', 'No FPO organization linked to this account.');
      return;
    }
    if (title.trim().length < 3 || cropName.trim().length < 2) {
      notify('error', 'Enter a pool title and crop name.');
      return;
    }
    setSubmitting(true);
    try {
      await apiClient.createPooledLot({
        organization_id: fpoOrg.id,
        title: title.trim(),
        crop_name: cropName.trim(),
        category_slug: 'fresh-fruits',
        grade: grade.trim() || 'Standard',
        unit,
      });
      notify('success', 'Pooled lot created.');
      setTitle('');
      setCropName('');
      setGrade('');
      setCreateOpen(false);
      await loadPooledLots();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Could not create pooled lot.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddContribution = async () => {
    if (!contribTarget) return;
    if (!consentGiven) {
      notify('error', 'Explicit farmer consent is required before pooling a member lot.');
      return;
    }
    if (!lotId.trim() || !isPositiveDecimalString(contribQty)) {
      notify('error', 'Enter a valid lot ID and quantity greater than 0.');
      return;
    }
    setSubmitting(true);
    try {
      await apiClient.addPooledLotContribution(contribTarget.id, {
        lot_id: lotId.trim(),
        quantity: contribQty.trim(),
        consent_given: true,
        agreed_farmer_rate: farmerRate.trim() || undefined,
      });
      notify('success', 'Contribution pooled with farmer consent.');
      setLotId('');
      setContribQty('');
      setFarmerRate('');
      setConsentGiven(false);
      setContribTarget(null);
      await loadPooledLots();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Pooling failed (check stock availability).');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadPooledLots} />}
    >
      <SectionHeader
        title="Pooled Lots"
        subtitle="Aggregate member lots with explicit consent and server-side anti-oversell checks."
        right={
          mode === 'live' ? (
            <PrimaryButton label="+ New Pool" onPress={() => setCreateOpen(true)} />
          ) : undefined
        }
      />

      {mode !== 'live' ? (
        <EmptyState
          title="Offline Draft Mode"
          message="Connect to a live HTTPS API to manage FPO pooled lots."
        />
      ) : (
        <>
          {error ? <Banner tone="error" title="Could not load pooled lots" message={error} /> : null}
          {pooledLots.length === 0 && !loading ? (
            <EmptyState
              title="No pooled lots yet"
              message="Create a pooled lot to combine supply across consented member farmers."
            />
          ) : (
            pooledLots.map((p) => (
              <Card key={p.id}>
                <View style={styles.rowBetween}>
                  <Text style={styles.cardTitle}>{p.title}</Text>
                  <StatusBadge label={p.status} tone="info" />
                </View>
                <KeyValueRow label="Crop / Grade" value={`${p.crop_name}${p.grade ? ` • ${p.grade}` : ''}`} />
                <KeyValueRow label="Pooled quantity" value={`${p.total_quantity} ${p.unit}`} />
                <KeyValueRow label="Contributions" value={String(p.contributions?.length ?? 0)} />
                <SecondaryButton
                  label="Add Consented Contribution"
                  compact
                  onPress={() => {
                    setConsentGiven(false);
                    setContribTarget(p);
                  }}
                  style={{ marginTop: spacing.md }}
                />
              </Card>
            ))
          )}

          <SectionHeader
            title="Collections & Grading Summary"
            subtitle="Measured hub weights and assigned quality inspection records."
          />
          <Card>
            <KeyValueRow label="Collection events" value={String(collections.length)} />
            <KeyValueRow label="Quality inspections" value={String(inspections.length)} />
            <KeyValueRow
              label="Inspections passed"
              value={String(inspections.filter((i) => i.passed).length)}
            />
          </Card>
          {collections.slice(0, 3).map((c) => (
            <Card key={c.id}>
              <KeyValueRow label="Hub" value={c.center_name} />
              <KeyValueRow label="Measured weight" value={`${c.measured_weight} ${c.unit}`} />
              {c.moisture_pct ? <KeyValueRow label="Moisture" value={`${c.moisture_pct}%`} /> : null}
            </Card>
          ))}
          {inspections.slice(0, 3).map((insp) => (
            <Card key={insp.id}>
              <View style={styles.rowBetween}>
                <Text style={styles.cardTitle}>Inspector: {insp.inspector_name}</Text>
                <StatusBadge
                  label={insp.passed ? 'Passed' : 'Failed'}
                  tone={insp.passed ? 'success' : 'error'}
                />
              </View>
              <KeyValueRow label="Grade assigned" value={insp.grade_assigned} />
              {insp.defect_notes ? <KeyValueRow label="Notes" value={insp.defect_notes} /> : null}
            </Card>
          ))}
        </>
      )}

      <ModalSheet
        visible={createOpen}
        title="Create Pooled Lot"
        subtitle="Pools never double-count member inventory."
        onClose={() => setCreateOpen(false)}
      >
        <TextField label="Pool title *" value={title} onChangeText={setTitle} placeholder="e.g., Export Lot Cluster A" />
        <TextField label="Crop name *" value={cropName} onChangeText={setCropName} placeholder="e.g., G9 Cavendish Banana" />
        <TextField label="Grade" value={grade} onChangeText={setGrade} placeholder="Export Grade A" />
        <ChipSelector label="Unit *" options={UNIT_OPTIONS} selected={unit} onSelect={setUnit} />
        <PrimaryButton label="Create Pooled Lot" onPress={handleCreatePool} loading={submitting} large />
      </ModalSheet>

      <ModalSheet
        visible={Boolean(contribTarget)}
        title="Add Member Contribution"
        subtitle={contribTarget?.title}
        onClose={() => setContribTarget(null)}
      >
        <Banner
          tone="warning"
          title="Anti-oversell & consent check"
          message="Allocations are checked transactionally by the backend so pooled quantities can never exceed available stock."
        />
        <TextField
          label="Member Lot ID *"
          value={lotId}
          onChangeText={setLotId}
          placeholder="UUID of member crop lot"
          autoCapitalize="none"
        />
        <TextField
          label={`Quantity (${contribTarget?.unit ?? ''}) *`}
          value={contribQty}
          onChangeText={setContribQty}
          keyboardType="decimal-pad"
          placeholder="e.g., 5.0"
        />
        <TextField
          label="Agreed farmer rate (optional)"
          value={farmerRate}
          onChangeText={setFarmerRate}
          keyboardType="decimal-pad"
        />

        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: consentGiven }}
          onPress={() => setConsentGiven((v) => !v)}
          style={[styles.consentRow, consentGiven && styles.consentRowChecked]}
        >
          <Text style={styles.consentBox}>{consentGiven ? '☑' : '☐'}</Text>
          <Text style={styles.consentText}>
            I confirm the contributing farmer gave explicit consent to pool this quantity at the
            disclosed terms.
          </Text>
        </Pressable>

        <PrimaryButton
          label="Add Contribution"
          onPress={handleAddContribution}
          loading={submitting}
          disabled={!consentGiven}
          large
        />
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
  consentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    minHeight: touchTarget.comfortable,
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surfaceWhite,
    marginBottom: spacing.md,
  },
  consentRowChecked: {
    borderColor: colors.forestGreen,
    backgroundColor: colors.forestGreenMuted,
  },
  consentBox: {
    fontSize: 20,
    color: colors.forestGreenDark,
  },
  consentText: {
    flex: 1,
    fontSize: typography.fontSize.sm,
    color: colors.ink,
    lineHeight: typography.lineHeight.sm,
  },
});
