import React, { useState } from 'react';
import { Text, View } from 'react-native';
import type { ReportReason, ReportTargetType } from '@ftw/api-client';
import {
  Banner,
  ChipSelector,
  DangerButton,
  ModalSheet,
  PrimaryButton,
  SecondaryButton,
  TextField,
} from '../../components/ui';
import { useApp } from '../../state/AppContext';
import { spacing, colors, typography } from '@ftw/ui-tokens';

const REPORT_REASONS: Array<{ value: ReportReason; label: string }> = [
  { value: 'spam', label: 'Spam' },
  { value: 'fraud', label: 'Fraud / Scam' },
  { value: 'misleading_claim', label: 'Misleading claim' },
  { value: 'inappropriate', label: 'Inappropriate' },
  { value: 'harassment', label: 'Harassment' },
  { value: 'other', label: 'Other' },
];

export function ReportContentModal(props: {
  visible: boolean;
  targetType: ReportTargetType;
  targetId: string;
  targetLabel: string;
  onClose: () => void;
}) {
  const { apiClient, mode, notify } = useApp();
  const [reason, setReason] = useState<ReportReason>('misleading_claim');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    setError(null);
    if (mode !== 'live') {
      setError('Reporting requires a live connected API server. Sign in when online to submit.');
      return;
    }
    setSubmitting(true);
    try {
      await apiClient.createReport({
        target_type: props.targetType,
        target_id: props.targetId,
        reason,
        details: details.trim() || undefined,
      });
      notify('success', 'Report submitted for moderator review.');
      setDetails('');
      props.onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit report.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalSheet
      visible={props.visible}
      title="Report content"
      subtitle={props.targetLabel}
      onClose={props.onClose}
    >
      <Text style={{ fontSize: typography.fontSize.sm, color: colors.inkSecondary, marginBottom: spacing.md }}>
        Reports go to the platform moderation queue. No automated penalties are applied without review.
      </Text>
      {error ? <Banner tone="error" title="Could not submit report" message={error} /> : null}
      <ChipSelector
        label="Reason"
        options={[...REPORT_REASONS]}
        selected={reason}
        onSelect={setReason}
      />
      <TextField
        label="Additional details (optional)"
        value={details}
        onChangeText={setDetails}
        placeholder="Describe what seems wrong..."
        multiline
      />
      <PrimaryButton label="Submit Report" onPress={handleSubmit} loading={submitting} large />
      <SecondaryButton label="Cancel" onPress={props.onClose} style={{ marginTop: spacing.sm }} />
    </ModalSheet>
  );
}

export function BlockUserModal(props: {
  visible: boolean;
  userId: string;
  userLabel: string;
  onClose: () => void;
  onBlocked?: () => void;
}) {
  const { blockUser, mode } = useApp();
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleBlock = async () => {
    setError(null);
    if (mode !== 'live') {
      setError('Blocking requires a live connected API server.');
      return;
    }
    setSubmitting(true);
    try {
      await blockUser(props.userId, reason.trim() || undefined);
      setReason('');
      props.onBlocked?.();
      props.onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to block user.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalSheet
      visible={props.visible}
      title="Block user"
      subtitle={props.userLabel}
      onClose={props.onClose}
    >
      <Text style={{ fontSize: typography.fontSize.base, color: colors.ink, marginBottom: spacing.md }}>
        Blocking stops this user from appearing in your active lists or messaging you. You can unblock
        them anytime from Profile → Blocked Users.
      </Text>
      {error ? <Banner tone="error" title="Could not block user" message={error} /> : null}
      <TextField
        label="Reason (optional, private)"
        value={reason}
        onChangeText={setReason}
        placeholder="Why are you blocking this user?"
      />
      <View style={{ gap: spacing.sm }}>
        <DangerButton label="Confirm Block User" onPress={handleBlock} loading={submitting} />
        <SecondaryButton label="Cancel" onPress={props.onClose} />
      </View>
    </ModalSheet>
  );
}
