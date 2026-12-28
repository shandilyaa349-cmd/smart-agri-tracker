import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { DisputeRecord, NotificationItem, OrderRecord } from '@ftw/api-client';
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

export function NotificationsDisputesScreen(props: { onClose?: () => void }) {
  const { apiClient, mode, notify } = useApp();
  const [section, setSection] = useState<'notifications' | 'disputes'>('notifications');
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [disputes, setDisputes] = useState<DisputeRecord[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [disputeOpen, setDisputeOpen] = useState(false);
  const [orderId, setOrderId] = useState('');
  const [reason, setReason] = useState('quality_issue');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadAll = useCallback(async () => {
    if (mode !== 'live') {
      setNotifications([]);
      setDisputes([]);
      setOrders([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [n, d, o] = await Promise.all([
        apiClient.listNotifications(),
        apiClient.listDisputes(),
        apiClient.listOrders(),
      ]);
      setNotifications(n);
      setDisputes(d);
      setOrders(o);
      if (!orderId && o[0]?.id) setOrderId(o[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load alerts or disputes.');
    } finally {
      setLoading(false);
    }
  }, [apiClient, mode, orderId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const markRead = async (id: string) => {
    try {
      await apiClient.markNotificationRead(id);
      await loadAll();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Could not mark notification read.');
    }
  };

  const handleCreateDispute = async () => {
    if (!orderId.trim() || description.trim().length < 5) {
      notify('error', 'Select/enter an Order ID and provide a short description.');
      return;
    }
    setSubmitting(true);
    try {
      await apiClient.createDispute({
        order_id: orderId.trim(),
        reason: reason.trim() || 'other',
        description: description.trim(),
      });
      notify('success', 'Dispute record submitted for review.');
      setDescription('');
      setDisputeOpen(false);
      await loadAll();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Could not create dispute.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadAll} />}
    >
      {props.onClose ? (
        <SecondaryButton
          label="← Back"
          compact
          onPress={props.onClose}
          style={{ alignSelf: 'flex-start', marginBottom: spacing.md }}
        />
      ) : null}

      <SectionHeader
        title="Notifications & Disputes"
        subtitle="Trade alerts and manual dispute records (no escrow custody)."
      />

      <ChipSelector
        label="View"
        options={[
          { value: 'notifications', label: `Alerts (${notifications.length})` },
          { value: 'disputes', label: `Disputes (${disputes.length})` },
        ]}
        selected={section}
        onSelect={setSection}
      />

      {error ? <Banner tone="error" title="Load error" message={error} /> : null}

      {mode !== 'live' ? (
        <EmptyState
          title="Offline Draft Mode"
          message="Sign in to a live HTTPS API to inspect trade notifications or file disputes."
        />
      ) : section === 'notifications' ? (
        notifications.length === 0 && !loading ? (
          <EmptyState
            title="No notifications"
            message="Quote, order, and verification updates will appear here."
          />
        ) : (
          notifications.map((n) => (
            <Card key={n.id}>
              <View style={styles.rowBetween}>
                <Text style={styles.cardTitle}>{n.title ?? n.notification_type ?? 'Trade Alert'}</Text>
                <StatusBadge label={n.is_read ? 'Read' : 'Unread'} tone={n.is_read ? 'neutral' : 'info'} />
              </View>
              <Text style={styles.body}>{n.message ?? n.body ?? ''}</Text>
              <Text style={styles.meta}>{n.created_at.slice(0, 16).replace('T', ' ')}</Text>
              {!n.is_read ? (
                <SecondaryButton
                  label="Mark as Read"
                  compact
                  onPress={() => void markRead(n.id)}
                  style={{ marginTop: spacing.sm, alignSelf: 'flex-start' }}
                />
              ) : null}
            </Card>
          ))
        )
      ) : (
        <>
          <PrimaryButton
            label="+ File Dispute Record"
            onPress={() => setDisputeOpen(true)}
            style={{ marginBottom: spacing.md }}
          />
          {disputes.length === 0 && !loading ? (
            <EmptyState
              title="No disputes recorded"
              message="If a shipment weight or quality mismatch occurs, record a dispute here for review."
            />
          ) : (
            disputes.map((d) => (
              <Card key={d.id}>
                <View style={styles.rowBetween}>
                  <Text style={styles.cardTitle}>{d.reason}</Text>
                  <StatusBadge label={String(d.status)} tone={d.status === 'resolved' ? 'success' : 'warning'} />
                </View>
                <KeyValueRow label="Order" value={d.order_id.slice(0, 12)} />
                <Text style={styles.body}>{d.description}</Text>
                {d.resolution_notes ? (
                  <Text style={styles.meta}>Resolution: {d.resolution_notes}</Text>
                ) : null}
              </Card>
            ))
          )}
        </>
      )}

      <ModalSheet
        visible={disputeOpen}
        title="File Dispute Record"
        subtitle="Disputes are review records only — Farmer-to-World does not hold or freeze funds."
        onClose={() => setDisputeOpen(false)}
      >
        {orders.length > 0 ? (
          <ChipSelector
            label="Quick-select order"
            options={orders.slice(0, 4).map((o) => ({
              value: o.id,
              label: o.id.slice(0, 8),
            }))}
            selected={orderId}
            onSelect={setOrderId}
          />
        ) : null}
        <TextField label="Order ID *" value={orderId} onChangeText={setOrderId} autoCapitalize="none" />
        <TextField label="Reason *" value={reason} onChangeText={setReason} placeholder="e.g., weight_shortage" />
        <TextField
          label="Description *"
          value={description}
          onChangeText={setDescription}
          placeholder="Describe the discrepancy factually..."
          multiline
        />
        <PrimaryButton label="Submit Dispute" onPress={() => void handleCreateDispute()} loading={submitting} large />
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
  body: { fontSize: typography.fontSize.sm, color: colors.ink, marginTop: 4, lineHeight: typography.lineHeight.sm },
  meta: { fontSize: typography.fontSize.xs, color: colors.inkMuted, marginTop: 4 },
});
