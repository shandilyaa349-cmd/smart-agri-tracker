import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { OrganizationMember, UserRole } from '@ftw/api-client';
import { colors, spacing, typography } from '@ftw/ui-tokens';
import {
  Banner,
  Card,
  ChipSelector,
  EmptyState,
  KeyValueRow,
  ModalSheet,
  PrimaryButton,
  SectionHeader,
  StatusBadge,
  TextField,
} from '../../components/ui';
import { useApp } from '../../state/AppContext';

const INVITE_ROLES: Array<{ value: UserRole; label: string }> = [
  { value: 'farmer', label: 'Farmer' },
  { value: 'fpo_manager', label: 'FPO Manager' },
  { value: 'exporter', label: 'Exporter' },
];

export function FpoMembersScreen() {
  const { apiClient, mode, user, notify } = useApp();
  const [members, setMembers] = useState<OrganizationMember[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<UserRole>('farmer');
  const [submitting, setSubmitting] = useState(false);

  const fpoOrg = user?.organizations.find((o) => o.role === 'fpo_manager') ?? user?.organizations[0];

  const loadMembers = useCallback(async () => {
    if (mode !== 'live' || !fpoOrg) {
      setMembers([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const list = await apiClient.listOrganizationMembers(fpoOrg.id);
      setMembers(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load organization members.');
    } finally {
      setLoading(false);
    }
  }, [apiClient, fpoOrg, mode]);

  useEffect(() => {
    void loadMembers();
  }, [loadMembers]);

  const handleInvite = async () => {
    if (!fpoOrg) return;
    if (!inviteEmail.trim().includes('@')) {
      notify('error', 'Enter a valid member email address.');
      return;
    }
    setSubmitting(true);
    try {
      await apiClient.inviteOrganizationMember(fpoOrg.id, {
        email: inviteEmail.trim().toLowerCase(),
        role: inviteRole,
      });
      notify('success', 'Member added to organization.');
      setInviteEmail('');
      setInviteOpen(false);
      await loadMembers();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Could not add member.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadMembers} />}
    >
      <SectionHeader
        title="FPO Members"
        subtitle={fpoOrg ? fpoOrg.name : 'Organization membership and consent-based aggregation.'}
        right={
          mode === 'live' && fpoOrg ? (
            <PrimaryButton label="+ Add Member" onPress={() => setInviteOpen(true)} />
          ) : undefined
        }
      />

      {mode !== 'live' ? (
        <EmptyState
          title="Offline Draft Mode"
          message="Sign in with an FPO manager account to manage organization members."
        />
      ) : !fpoOrg ? (
        <EmptyState
          title="No FPO organization linked"
          message="Your account is not currently linked to an organization."
        />
      ) : (
        <>
          {error ? <Banner tone="error" title="Could not load members" message={error} /> : null}
          {members.length === 0 && !loading ? (
            <EmptyState
              title="No members yet"
              message="Add registered farmer accounts to begin pooling lots with explicit consent."
            />
          ) : (
            members.map((m, i) => (
              <Card key={m.id ?? `${m.user_id}-${i}`}>
                <View style={styles.rowBetween}>
                  <Text style={styles.cardTitle}>{m.full_name ?? m.email ?? m.user_id}</Text>
                  <StatusBadge label={m.role} tone="info" />
                </View>
                {m.email ? <KeyValueRow label="Email" value={m.email} /> : null}
              </Card>
            ))
          )}
        </>
      )}

      <ModalSheet
        visible={inviteOpen}
        title="Add Organization Member"
        subtitle="Only registered accounts with matching permissions can be added."
        onClose={() => setInviteOpen(false)}
      >
        <TextField
          label="Member email *"
          value={inviteEmail}
          onChangeText={setInviteEmail}
          placeholder="member@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
        />
        <ChipSelector
          label="Role"
          options={INVITE_ROLES}
          selected={inviteRole}
          onSelect={setInviteRole}
        />
        <PrimaryButton label="Add Member" onPress={handleInvite} loading={submitting} large />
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
    marginBottom: spacing.xs,
  },
  cardTitle: { fontSize: typography.fontSize.md, fontWeight: typography.fontWeight.bold, color: colors.ink, flex: 1 },
});
