import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { isValidEmail } from '@ftw/api-client';
import { colors, spacing, typography } from '@ftw/ui-tokens';
import {
  Banner,
  ModalSheet,
  PrimaryButton,
  SecondaryButton,
  TextField,
} from '../../components/ui';
import { useApp } from '../../state/AppContext';

export function ForgotResetPasswordModal(props: { visible: boolean; onClose: () => void }) {
  const { apiClient, notify } = useApp();
  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [infoBanner, setInfoBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleRequest = async () => {
    setError(null);
    setInfoBanner(null);
    if (!isValidEmail(email)) {
      setError('Enter a valid email address.');
      return;
    }
    if (!apiClient.isConfigured()) {
      setError('No live HTTPS API server is configured.');
      return;
    }
    setBusy(true);
    try {
      const res = await apiClient.forgotPassword({ email: email.trim().toLowerCase() });
      const devNote = res.dev_token
        ? ` Local dev adapter (${res.adapter}) returned reset token: ${res.dev_token}`
        : ` Adapter: ${res.adapter}. ${res.message}`;
      setInfoBanner(`Request processed.${devNote}`);
      if (res.dev_token) setToken(res.dev_token);
      setStep('reset');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to request password reset.');
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async () => {
    setError(null);
    if (!token.trim()) {
      setError('Enter the password reset token.');
      return;
    }
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }
    setBusy(true);
    try {
      await apiClient.resetPassword({ token: token.trim(), new_password: newPassword });
      notify('success', 'Password reset complete. You can now sign in with your new password.');
      setEmail('');
      setToken('');
      setNewPassword('');
      setInfoBanner(null);
      setStep('request');
      props.onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset password.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalSheet
      visible={props.visible}
      title="Forgot / Reset Password"
      subtitle="Honest adapter notice — emails are only sent when SMTP is configured server-side."
      onClose={props.onClose}
    >
      {error ? <Banner tone="error" title="Reset failed" message={error} /> : null}
      {infoBanner ? <Banner tone="info" title="Server response" message={infoBanner} /> : null}

      {step === 'request' ? (
        <View style={{ gap: spacing.sm }}>
          <Text style={{ fontSize: typography.fontSize.sm, color: colors.inkSecondary }}>
            Enter your account email. In production with SMTP enabled, a reset link/token is sent.
            In local dev mode (`local_dev_no_smtp`), no email is transmitted.
          </Text>
          <TextField
            label="Account email"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            placeholder="name@example.com"
          />
          <PrimaryButton label="Request Reset Token" onPress={() => void handleRequest()} loading={busy} large />
          <SecondaryButton label="I already have a token" onPress={() => setStep('reset')} />
        </View>
      ) : (
        <View style={{ gap: spacing.sm }}>
          <TextField
            label="Reset token"
            value={token}
            onChangeText={setToken}
            autoCapitalize="none"
            placeholder="Paste reset token"
          />
          <TextField
            label="New password (min 8 chars)"
            value={newPassword}
            onChangeText={setNewPassword}
            secureTextEntry
            autoCapitalize="none"
          />
          <PrimaryButton label="Reset Password" onPress={() => void handleReset()} loading={busy} large />
          <SecondaryButton label="Back to email request" onPress={() => setStep('request')} />
        </View>
      )}
    </ModalSheet>
  );
}
