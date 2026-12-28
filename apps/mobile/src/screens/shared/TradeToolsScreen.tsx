import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import type {
  AiComplianceChecklistResponse,
  AiCropDraftResponse,
  AiLandedCostResponse,
  LotUnit,
} from '@ftw/api-client';
import { colors, radii, spacing, typography } from '@ftw/ui-tokens';
import {
  Banner,
  Card,
  ChipSelector,
  KeyValueRow,
  PrimaryButton,
  SecondaryButton,
  SectionHeader,
  StatusBadge,
  TextField,
} from '../../components/ui';
import { useApp } from '../../state/AppContext';

type ToolTab = 'landed_cost' | 'compliance' | 'assisted_draft';

const UNIT_OPTIONS: Array<{ value: LotUnit; label: string }> = [
  { value: 'kg', label: 'kg' },
  { value: 'mt', label: 'mt' },
  { value: 'crate', label: 'crate' },
  { value: 'box', label: 'box' },
];

export function TradeToolsScreen(props: { onClose?: () => void }) {
  const { apiClient, mode, t, saveDraft, notify } = useApp();
  const [activeTool, setActiveTool] = useState<ToolTab>('landed_cost');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Landed-cost estimator state
  const [lcQty, setLcQty] = useState('20');
  const [lcUnit, setLcUnit] = useState<LotUnit>('mt');
  const [lcFob, setLcFob] = useState('320');
  const [lcCurrency, setLcCurrency] = useState('USD');
  const [lcFreight, setLcFreight] = useState('1400');
  const [lcInsurance, setLcInsurance] = useState('120');
  const [lcDutyPct, setLcDutyPct] = useState('0');
  const [lcResult, setLcResult] = useState<AiLandedCostResponse | null>(null);

  // Compliance checklist state
  const [ccCrop, setCcCrop] = useState('G9 Cavendish Banana');
  const [ccOrigin, setCcOrigin] = useState('IN');
  const [ccDest, setCcDest] = useState('AE');
  const [ccResult, setCcResult] = useState<AiComplianceChecklistResponse | null>(null);

  // Assisted crop draft state (text-based deterministic parser, ZERO camera/mic permissions)
  const [draftText, setDraftText] = useState('');
  const [draftCountry, setDraftCountry] = useState('IN');
  const [draftResult, setDraftResult] = useState<AiCropDraftResponse | null>(null);

  const runLandedCost = async () => {
    setError(null);
    if (mode !== 'live') {
      setError('Connect to a live HTTPS API and sign in to run server-backed calculations.');
      return;
    }
    setBusy(true);
    try {
      const res = await apiClient.aiLandedCost({
        quantity: lcQty.trim(),
        unit: lcUnit,
        fob_unit_price: lcFob.trim(),
        currency_code: lcCurrency.trim().toUpperCase() || 'USD',
        freight_total: lcFreight.trim() || undefined,
        insurance_total: lcInsurance.trim() || undefined,
        duty_pct: lcDutyPct.trim() || undefined,
      });
      setLcResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to calculate landed cost.');
    } finally {
      setBusy(false);
    }
  };

  const runCompliance = async () => {
    setError(null);
    if (mode !== 'live') {
      setError('Connect to a live HTTPS API and sign in to fetch the compliance checklist.');
      return;
    }
    setBusy(true);
    try {
      const res = await apiClient.aiComplianceChecklist({
        crop_name: ccCrop.trim(),
        origin_country: ccOrigin.trim().toUpperCase() || 'IN',
        destination_country: ccDest.trim().toUpperCase() || 'AE',
      });
      setCcResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate checklist.');
    } finally {
      setBusy(false);
    }
  };

  const runAssistedDraft = async () => {
    setError(null);
    if (draftText.trim().length < 5) {
      setError('Enter a short description such as "5 mt G9 banana Jalgaon Grade A 320 USD".');
      return;
    }
    if (mode !== 'live') {
      setError('Connect to a live HTTPS API to parse text into a structured draft.');
      return;
    }
    setBusy(true);
    try {
      const res = await apiClient.aiCropDraft({
        text: draftText.trim(),
        default_country: draftCountry.trim().toUpperCase() || 'IN',
      });
      setDraftResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to parse draft text.');
    } finally {
      setBusy(false);
    }
  };

  const saveAssistedAsOfflineDraft = async () => {
    const d = (draftResult?.draft ?? {}) as Record<string, unknown>;
    const rawUnit = String(d.unit ?? 'mt');
    const unit: LotUnit =
      rawUnit === 'kg' || rawUnit === 'mt' || rawUnit === 'crate' || rawUnit === 'box'
        ? rawUnit
        : 'mt';
    await saveDraft({
      queueForSync: false,
      payload: {
        crop_name: String(d.crop_name ?? 'Draft crop'),
        variety: d.variety ? String(d.variety) : '',
        category_slug: d.category_slug ? String(d.category_slug) : 'fresh-fruits',
        grade: d.grade ? String(d.grade) : 'Standard',
        quantity_total: d.quantity_total ? String(d.quantity_total) : '1',
        unit,
        price_per_unit: d.price_per_unit ? String(d.price_per_unit) : '',
        currency_code: d.currency_code ? String(d.currency_code) : 'INR',
        harvest_date: '',
        expiry_date: '',
        origin_country: d.origin_country ? String(d.origin_country) : draftCountry || 'IN',
        origin_region: d.origin_region ? String(d.origin_region) : '',
        packaging: '',
        min_order_quantity: '',
      },
    });
    notify('offline', 'Saved as local offline draft (NOT published). Review it in My Crop.');
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {props.onClose ? (
        <SecondaryButton
          label="← Back"
          compact
          onPress={props.onClose}
          style={{ alignSelf: 'flex-start', marginBottom: spacing.md }}
        />
      ) : null}

      <SectionHeader
        title="Trade Tools"
        subtitle="Deterministic helpers — no paid AI API required."
      />

      <Banner
        tone="info"
        title="Deterministic local engine"
        message={t('lbl_no_paid_ai')}
      />

      <ChipSelector
        label="Choose tool"
        options={[
          { value: 'landed_cost', label: 'Landed Cost' },
          { value: 'compliance', label: 'Compliance' },
          { value: 'assisted_draft', label: 'Assisted Draft' },
        ]}
        selected={activeTool}
        onSelect={(v) => {
          setError(null);
          setActiveTool(v);
        }}
      />

      {error ? <Banner tone="error" title="Tool request issue" message={error} /> : null}

      {activeTool === 'landed_cost' ? (
        <Card>
          <Text style={styles.cardTitle}>Landed-Cost Estimator</Text>
          <TextField label="Quantity" value={lcQty} onChangeText={setLcQty} keyboardType="decimal-pad" />
          <ChipSelector label="Unit" options={UNIT_OPTIONS} selected={lcUnit} onSelect={setLcUnit} />
          <TextField label="FOB unit price" value={lcFob} onChangeText={setLcFob} keyboardType="decimal-pad" />
          <TextField label="Currency (ISO-4217)" value={lcCurrency} onChangeText={setLcCurrency} autoCapitalize="characters" />
          <TextField label="Freight total" value={lcFreight} onChangeText={setLcFreight} keyboardType="decimal-pad" />
          <TextField label="Insurance total" value={lcInsurance} onChangeText={setLcInsurance} keyboardType="decimal-pad" />
          <TextField label="Duty (%)" value={lcDutyPct} onChangeText={setLcDutyPct} keyboardType="decimal-pad" />
          <PrimaryButton label="Calculate Estimate" onPress={() => void runLandedCost()} loading={busy} large />

          {lcResult ? (
            <View style={styles.resultBox}>
              <StatusBadge label="Human review required" tone="warning" style={{ marginBottom: spacing.xs }} />
              <KeyValueRow label="Engine" value={`${lcResult.provider} (AI: ${String(lcResult.ai_used)})`} />
              {lcResult.total_landed_cost ? (
                <KeyValueRow
                  label="Est. Total"
                  value={`${lcResult.total_landed_cost} ${lcResult.currency_code ?? lcCurrency}`}
                />
              ) : null}
              {lcResult.landed_cost_per_unit ? (
                <KeyValueRow
                  label="Est. Per Unit"
                  value={`${lcResult.landed_cost_per_unit} ${lcResult.currency_code ?? lcCurrency} / ${lcUnit}`}
                />
              ) : null}
              <Text style={styles.mono}>{JSON.stringify(lcResult.breakdown ?? lcResult, null, 2)}</Text>
            </View>
          ) : null}
        </Card>
      ) : null}

      {activeTool === 'compliance' ? (
        <Card>
          <Text style={styles.cardTitle}>Export Compliance Checklist</Text>
          <TextField label="Crop name" value={ccCrop} onChangeText={setCcCrop} />
          <TextField label="Origin country (ISO-2)" value={ccOrigin} onChangeText={setCcOrigin} autoCapitalize="characters" />
          <TextField label="Destination country (ISO-2)" value={ccDest} onChangeText={setCcDest} autoCapitalize="characters" />
          <PrimaryButton label="Generate Checklist" onPress={() => void runCompliance()} loading={busy} large />

          {ccResult ? (
            <View style={styles.resultBox}>
              <StatusBadge label="Verify with official authorities" tone="warning" style={{ marginBottom: spacing.xs }} />
              <Text style={styles.helper}>
                This checklist is informational only — NOT a government certificate or legal approval.
              </Text>
              {(ccResult.checklist ?? []).map((item, idx) => (
                <Text key={String(idx)} style={styles.listItem}>
                  • {typeof item === 'string' ? item : JSON.stringify(item)}
                </Text>
              ))}
            </View>
          ) : null}
        </Card>
      ) : null}

      {activeTool === 'assisted_draft' ? (
        <Card>
          <Text style={styles.cardTitle}>Text-Assisted Crop Draft</Text>
          <Text style={styles.helper}>
            Paste or type crop details (for example using your keyboard&apos;s built-in dictation). No
            microphone, camera, or storage permission is requested. Drafts are NEVER auto-published.
          </Text>
          <TextField
            label="Describe your crop lot"
            value={draftText}
            onChangeText={setDraftText}
            placeholder="e.g., 5 mt G9 Cavendish banana, Export Grade A, Jalgaon, 320 USD per mt"
            multiline
          />
          <TextField
            label="Default origin country (ISO-2)"
            value={draftCountry}
            onChangeText={setDraftCountry}
            autoCapitalize="characters"
          />
          <PrimaryButton label="Parse into Draft" onPress={() => void runAssistedDraft()} loading={busy} large />

          {draftResult ? (
            <View style={styles.resultBox}>
              <StatusBadge label="Review required — NOT published" tone="warning" style={{ marginBottom: spacing.xs }} />
              <Text style={styles.mono}>{JSON.stringify(draftResult.draft ?? draftResult, null, 2)}</Text>
              {draftResult.prompt_injection_warnings?.length > 0 ? (
                <Banner
                  tone="warning"
                  title="Input safety notice"
                  message={draftResult.prompt_injection_warnings.join('; ')}
                />
              ) : null}
              <SecondaryButton
                label="Save as Offline Draft for Review"
                onPress={() => void saveAssistedAsOfflineDraft()}
                style={{ marginTop: spacing.sm }}
              />
            </View>
          ) : null}
        </Card>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  cardTitle: { fontSize: typography.fontSize.md, fontWeight: typography.fontWeight.bold, color: colors.ink, marginBottom: spacing.sm },
  helper: { fontSize: typography.fontSize.xs, color: colors.inkSecondary, marginBottom: spacing.sm, lineHeight: typography.lineHeight.sm },
  resultBox: {
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
  },
  mono: {
    marginTop: spacing.xs,
    fontSize: 11,
    color: colors.ink,
    lineHeight: 16,
  },
  listItem: {
    fontSize: typography.fontSize.sm,
    color: colors.ink,
    marginTop: 4,
    lineHeight: typography.lineHeight.sm,
  },
});
