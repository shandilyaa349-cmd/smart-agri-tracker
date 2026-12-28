import React, { useState } from 'react';
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { brand, colors, spacing, typography } from '@ftw/ui-tokens';
import {
  Banner,
  Card,
  ChipSelector,
  DangerButton,
  GhostDangerButton,
  KeyValueRow,
  ModalSheet,
  SecondaryButton,
  SectionHeader,
  StatusBadge,
  TextField,
} from '../../components/ui';
import { getPolicyUrls } from '../../config/env';
import { LOCALE_OPTIONS } from '../../i18n/translations';
import { useApp, type WorkspaceRole } from '../../state/AppContext';
import { TradeToolsScreen } from './TradeToolsScreen';
import { NotificationsDisputesScreen } from './NotificationsDisputesScreen';

export function ProfileScreen() {
  const {
    runtimeConfig,
    apiClient,
    mode,
    user,
    activeWorkspace,
    setActiveWorkspace,
    logout,
    deleteAccount,
    exitOfflineDraftMode,
    blocks,
    unblockUser,
    notify,
    locale,
    setLocale,
    t,
  } = useApp();

  const [blocksOpen, setBlocksOpen] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const policyUrls = getPolicyUrls(runtimeConfig);

  const openExternal = async (url: string | null, label: string) => {
    if (!url) {
      notify(
        'info',
        `${label} web URL pending owner domain setup (EXPO_PUBLIC_WEB_BASE_URL). Support contact: ${runtimeConfig.supportEmail}.`
      );
      return;
    }
    try {
      await Linking.openURL(url);
    } catch {
      notify('error', `Could not open ${label} URL.`);
    }
  };

  const handleConfirmDelete = async () => {
    setDeleteError(null);
    if (deleteConfirmText.trim() !== 'DELETE') {
      setDeleteError('Type DELETE exactly to confirm permanent account deletion.');
      return;
    }
    setDeleting(true);
    try {
      await deleteAccount(deletePassword || undefined);
      setDeleteOpen(false);
      setDeleteConfirmText('');
      setDeletePassword('');
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Unable to delete account.');
    } finally {
      setDeleting(false);
    }
  };

  const workspaceOptions: Array<{ value: WorkspaceRole; label: string }> = [
    { value: 'farmer', label: 'Farmer' },
    { value: 'buyer', label: 'Buyer' },
    { value: 'fpo', label: 'FPO' },
  ];

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <SectionHeader
        title="Profile & Settings"
        subtitle={`${brand.workingTitle} v0.1.0 (${brand.workingTitleNote})`}
        right={
          <StatusBadge
            label={mode === 'live' ? 'Live API' : 'Offline Draft Mode'}
            tone={mode === 'live' ? 'success' : 'offline'}
          />
        }
      />

      <Card>
        <Text style={styles.cardTitle}>Account</Text>
        {user ? (
          <>
            <KeyValueRow label="Name" value={user.full_name} />
            <KeyValueRow label="Email" value={user.email} />
            <KeyValueRow label="Roles" value={user.roles.join(', ')} />
            <KeyValueRow label="Country" value={user.country_code ?? '—'} />
            {user.is_synthetic ? (
              <StatusBadge label="Synthetic / reviewer test account" tone="warning" style={{ marginTop: spacing.xs }} />
            ) : null}
          </>
        ) : (
          <Text style={styles.helper}>
            Not signed in. You are currently in Offline Draft Mode (local device drafts only).
          </Text>
        )}
      </Card>

      <Card>
        <ChipSelector
          label={t('lbl_language')}
          options={LOCALE_OPTIONS.map((o) => ({
            value: o.value,
            label: `${o.label} • ${o.nativeLabel}`,
          }))}
          selected={locale}
          onSelect={(v) => void setLocale(v)}
        />
        <Text style={styles.helper}>{t('lbl_partial_i18n_note')}</Text>
      </Card>

      <Card>
        <ChipSelector
          label="Active workspace view"
          options={workspaceOptions}
          selected={activeWorkspace}
          onSelect={setActiveWorkspace}
        />
        <Text style={styles.helper}>
          Switching views never grants extra server permissions — all API access is strictly
          enforced by your account roles on the backend.
        </Text>
      </Card>

      <Card>
        <Text style={styles.cardTitle}>Tools & Trade Safety</Text>
        <View style={styles.stack}>
          <SecondaryButton label={t('btn_trade_tools')} onPress={() => setToolsOpen(true)} />
          <SecondaryButton label={t('btn_notifications_disputes')} onPress={() => setAlertsOpen(true)} />
        </View>
      </Card>

      <Card>
        <Text style={styles.cardTitle}>Connection & Security</Text>
        <KeyValueRow
          label="API Server"
          value={apiClient.isConfigured() ? apiClient.getBaseUrl() ?? '—' : 'Not configured'}
        />
        <KeyValueRow
          label="Build Mode"
          value={runtimeConfig.isDev ? 'Development' : 'Release (HTTPS enforced)'}
        />
        <KeyValueRow label="Token Storage" value="Android Keystore / SecureStore" />
        <KeyValueRow label="Permissions" value="INTERNET, ACCESS_NETWORK_STATE only" />
      </Card>

      <Card>
        <Text style={styles.cardTitle}>Legal, Policies & Support</Text>
        <View style={styles.stack}>
          <SecondaryButton label="Privacy Policy" onPress={() => void openExternal(policyUrls.privacy, 'Privacy Policy')} />
          <SecondaryButton label="Terms of Service" onPress={() => void openExternal(policyUrls.terms, 'Terms of Service')} />
          <SecondaryButton label="Help & Support" onPress={() => void openExternal(policyUrls.support, 'Support')} />
          <SecondaryButton label="Web Account Deletion Page" onPress={() => void openExternal(policyUrls.deleteAccount, 'Account Deletion')} />
          {mode === 'live' ? (
            <SecondaryButton label={`Blocked Users (${blocks.length})`} onPress={() => setBlocksOpen(true)} />
          ) : null}
        </View>
        <Text style={[styles.helper, { marginTop: spacing.sm }]}>
          Support contact: {runtimeConfig.supportEmail}
        </Text>
      </Card>

      <Card>
        <Text style={styles.cardTitle}>Session & Account Removal</Text>
        <View style={styles.stack}>
          {mode === 'live' ? (
            <>
              <SecondaryButton label={t('btn_sign_out')} onPress={() => void logout()} />
              <DangerButton label={t('btn_delete_account')} onPress={() => setDeleteOpen(true)} />
            </>
          ) : (
            <SecondaryButton label="Back to Sign In" onPress={exitOfflineDraftMode} />
          )}
        </View>
      </Card>

      <ModalSheet
        visible={toolsOpen}
        title="Trade Tools"
        subtitle="Deterministic local tools — no paid AI API required."
        onClose={() => setToolsOpen(false)}
      >
        <TradeToolsScreen />
      </ModalSheet>

      <ModalSheet
        visible={alertsOpen}
        title="Notifications & Disputes"
        subtitle="Trade alerts and manual dispute records."
        onClose={() => setAlertsOpen(false)}
      >
        <NotificationsDisputesScreen />
      </ModalSheet>

      <ModalSheet
        visible={blocksOpen}
        title="Blocked Users"
        subtitle="Manage users blocked from appearing in your marketplace feeds and messages."
        onClose={() => setBlocksOpen(false)}
      >
        {blocks.length === 0 ? (
          <Text style={styles.helper}>You have not blocked any users.</Text>
        ) : (
          blocks.map((b) => (
            <Card key={b.blocked_user_id}>
              <KeyValueRow label="User" value={b.blocked_user_name ?? b.blocked_user_id} />
              {b.reason ? <KeyValueRow label="Reason" value={b.reason} /> : null}
              <GhostDangerButton
                label="Unblock"
                onPress={() => void unblockUser(b.blocked_user_id)}
                style={{ marginTop: spacing.sm, alignSelf: 'flex-start' }}
              />
            </Card>
          ))
        )}
      </ModalSheet>

      <ModalSheet
        visible={deleteOpen}
        title="Delete Account"
        subtitle="Google Play compliant in-app account deletion"
        onClose={() => setDeleteOpen(false)}
      >
        <Banner
          tone="error"
          title="Permanent action"
          message="Your account will be deactivated and personally identifiable profile fields anonymized via /api/v1/auth/account. Local offline drafts and secure device tokens will be wiped immediately. Audit/ledger records required for legal traceability are retained without personal identifiers."
        />
        {deleteError ? <Banner tone="warning" title="Cannot delete yet" message={deleteError} /> : null}
        <TextField
          label="Type DELETE to confirm *"
          value={deleteConfirmText}
          onChangeText={setDeleteConfirmText}
          placeholder="DELETE"
          autoCapitalize="characters"
        />
        <TextField
          label="Current password (optional verification)"
          value={deletePassword}
          onChangeText={setDeletePassword}
          placeholder="Enter password if set"
          secureTextEntry
          autoCapitalize="none"
        />
        <DangerButton label="Permanently Delete My Account" onPress={handleConfirmDelete} loading={deleting} />
        <SecondaryButton label="Cancel" onPress={() => setDeleteOpen(false)} style={{ marginTop: spacing.sm }} />
      </ModalSheet>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  cardTitle: { fontSize: typography.fontSize.md, fontWeight: typography.fontWeight.bold, color: colors.ink, marginBottom: spacing.sm },
  helper: { fontSize: typography.fontSize.xs, color: colors.inkSecondary, lineHeight: typography.lineHeight.sm },
  stack: { gap: spacing.sm },
});
