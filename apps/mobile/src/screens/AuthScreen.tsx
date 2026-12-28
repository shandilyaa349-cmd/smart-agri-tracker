import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { validateAuthCredentials, type RegistrableRole } from '@ftw/api-client';
import { brand, colors, radii, spacing, typography } from '@ftw/ui-tokens';
import {
  Banner,
  Card,
  ChipSelector,
  PrimaryButton,
  SecondaryButton,
  StatusBadge,
  TextField,
} from '../components/ui';
import { useApp, type WorkspaceRole } from '../state/AppContext';
import { ForgotResetPasswordModal } from './shared/ForgotResetPasswordModal';

const ROLE_OPTIONS: Array<{ value: RegistrableRole; label: string }> = [
  { value: 'farmer', label: 'Farmer' },
  { value: 'buyer', label: 'Buyer' },
  { value: 'fpo_manager', label: 'FPO Manager' },
  { value: 'exporter', label: 'Exporter' },
];

export function AuthScreen() {
  const {
    runtimeConfig,
    apiClient,
    login,
    register,
    enterOfflineDraftMode,
    sessionExpiredNotice,
    clearSessionExpiredNotice,
    pendingDraftCount,
    t,
  } = useApp();

  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [role, setRole] = useState<RegistrableRole>('farmer');
  const [fullName, setFullName] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [countryCode, setCountryCode] = useState('IN');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);

  const configError = apiClient.getConfigurationError();

  const handleSubmit = async () => {
    setFormError(null);
    clearSessionExpiredNotice();
    const validation = validateAuthCredentials({
      email,
      password,
      full_name: fullName,
      requireName: authMode === 'signup',
    });
    setFieldErrors(validation.errors);
    if (!validation.valid) return;

    if (!apiClient.isConfigured()) {
      setFormError(
        configError?.reason ??
          'No live HTTPS API URL is configured. Use Offline Draft Mode to save crop drafts locally.'
      );
      return;
    }

    setSubmitting(true);
    try {
      if (authMode === 'login') {
        await login(email, password);
      } else {
        await register({
          email,
          password,
          full_name: fullName,
          role,
          organization_name: organizationName.trim() || undefined,
          country_code: countryCode.trim().toUpperCase() || undefined,
        });
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const openOfflineWorkspace = () => {
    const ws: WorkspaceRole =
      role === 'fpo_manager' ? 'fpo' : role === 'buyer' ? 'buyer' : 'farmer';
    enterOfflineDraftMode(ws);
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.hero}>
          <StatusBadge
            label="Working title • Pilot v0.1.0"
            tone="info"
            symbolOverride="•"
            style={styles.workingBadge}
          />
          <Text accessibilityRole="header" style={styles.title}>
            {brand.workingTitle}
          </Text>
          <Text style={styles.tagline}>{brand.tagline}</Text>
          <Text style={styles.facilitatorNote}>
            Free core agricultural marketplace facilitator. No payment custody, no escrow, and no
            unverified government badges.
          </Text>
        </View>

        {sessionExpiredNotice ? (
          <Banner
            tone="warning"
            title="Session expired"
            message="Please sign in again to continue syncing with the server. Offline drafts remain saved."
            actionLabel="Dismiss"
            onAction={clearSessionExpiredNotice}
          />
        ) : null}

        {configError ? (
          <Banner
            tone="offline"
            title="API Configuration Notice"
            message={`${configError.reason} This build refuses to silently connect to localhost or private IPs. You can still use Offline Draft Mode on this device.`}
          />
        ) : (
          <Banner
            tone="success"
            title={runtimeConfig.isDev ? 'Connected (Development API)' : 'Connected (HTTPS API)'}
            message={`Server: ${apiClient.getBaseUrl()}`}
          />
        )}

        <Card>
          <View style={styles.modeSwitch}>
            <SecondaryButton
              label="Sign In"
              compact
              onPress={() => {
                setAuthMode('login');
                setFieldErrors({});
                setFormError(null);
              }}
              style={[styles.modeBtn, authMode === 'login' && styles.modeBtnActive]}
            />
            <SecondaryButton
              label="Create Account"
              compact
              onPress={() => {
                setAuthMode('signup');
                setFieldErrors({});
                setFormError(null);
              }}
              style={[styles.modeBtn, authMode === 'signup' && styles.modeBtnActive]}
            />
          </View>

          {formError ? <Banner tone="error" title="Unable to continue" message={formError} /> : null}

          <ChipSelector
            label={authMode === 'signup' ? 'Choose your role' : 'Workspace preview role'}
            options={ROLE_OPTIONS}
            selected={role}
            onSelect={setRole}
          />

          {authMode === 'signup' ? (
            <>
              <TextField
                label="Full name"
                value={fullName}
                onChangeText={setFullName}
                placeholder="Your full name"
                errorText={fieldErrors.full_name}
              />
              <TextField
                label="Farm / FPO / Company name (optional)"
                value={organizationName}
                onChangeText={setOrganizationName}
                placeholder="e.g., Nashik Growers Collective"
              />
              <TextField
                label="Country code (ISO-2)"
                value={countryCode}
                onChangeText={setCountryCode}
                placeholder="IN"
                autoCapitalize="characters"
              />
            </>
          ) : null}

          <TextField
            label="Email address"
            value={email}
            onChangeText={setEmail}
            placeholder="name@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            errorText={fieldErrors.email}
          />
          <TextField
            label="Password"
            value={password}
            onChangeText={setPassword}
            placeholder="Minimum 8 characters"
            secureTextEntry
            autoCapitalize="none"
            errorText={fieldErrors.password}
          />

          <PrimaryButton
            label={authMode === 'login' ? t('btn_sign_in') : t('btn_create_account')}
            onPress={handleSubmit}
            loading={submitting}
            disabled={!apiClient.isConfigured()}
            large
          />
          {authMode === 'login' ? (
            <SecondaryButton
              label={t('btn_forgot_password')}
              onPress={() => setForgotOpen(true)}
              style={{ marginTop: spacing.sm }}
            />
          ) : null}
        </Card>

        <Card style={styles.offlineCard}>
          <Text style={styles.offlineTitle}>Offline Draft Mode</Text>
          <Text style={styles.offlineText}>
            No internet or API server configured? You can draft crop lots locally on this device
            and queue them for sync once signed in. No fake buyer data or demo orders are shown.
            {pendingDraftCount > 0 ? ` (${pendingDraftCount} draft(s) queued locally.)` : ''}
          </Text>
          <SecondaryButton
            label={t('btn_offline_mode')}
            onPress={openOfflineWorkspace}
            style={{ marginTop: spacing.md }}
          />
        </Card>

        <ForgotResetPasswordModal visible={forgotOpen} onClose={() => setForgotOpen(false)} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.mistWhite },
  container: {
    padding: spacing.lg,
    paddingBottom: spacing.huge,
  },
  hero: {
    marginBottom: spacing.lg,
    paddingTop: spacing.sm,
  },
  workingBadge: {
    marginBottom: spacing.sm,
  },
  title: {
    fontSize: typography.fontSize.hero,
    fontWeight: typography.fontWeight.bold,
    color: colors.ink,
    lineHeight: typography.lineHeight.hero,
  },
  tagline: {
    fontSize: typography.fontSize.md,
    color: colors.forestGreenDark,
    fontWeight: typography.fontWeight.medium,
    marginTop: spacing.xs,
  },
  facilitatorNote: {
    fontSize: typography.fontSize.sm,
    color: colors.inkSecondary,
    marginTop: spacing.xs,
    lineHeight: typography.lineHeight.sm,
  },
  modeSwitch: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  modeBtn: {
    flex: 1,
    borderColor: colors.borderStrong,
  },
  modeBtnActive: {
    backgroundColor: colors.forestGreenMuted,
    borderColor: colors.forestGreen,
  },
  offlineCard: {
    backgroundColor: colors.surfaceSubtle,
    borderRadius: radii.lg,
  },
  offlineTitle: {
    fontSize: typography.fontSize.md,
    fontWeight: typography.fontWeight.bold,
    color: colors.ink,
  },
  offlineText: {
    fontSize: typography.fontSize.sm,
    color: colors.inkSecondary,
    marginTop: spacing.xs,
    lineHeight: typography.lineHeight.base,
  },
});
