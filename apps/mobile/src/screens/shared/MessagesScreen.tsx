import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { Conversation, Message } from '@ftw/api-client';
import { colors, radii, spacing, typography } from '@ftw/ui-tokens';
import {
  Banner,
  Card,
  EmptyState,
  GhostDangerButton,
  PrimaryButton,
  SecondaryButton,
  SectionHeader,
  TextField,
} from '../../components/ui';
import { useApp } from '../../state/AppContext';
import { BlockUserModal, ReportContentModal } from './ReportBlockModals';

export function MessagesScreen() {
  const { apiClient, mode, user, blockedUserIds, notify } = useApp();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selected, setSelected] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draftMsg, setDraftMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reportTarget, setReportTarget] = useState<Message | null>(null);
  const [blockTarget, setBlockTarget] = useState<{ userId: string; label: string } | null>(null);

  const loadConversations = useCallback(async () => {
    if (mode !== 'live') {
      setConversations([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const list = await apiClient.listConversations();
      setConversations(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load conversations.');
    } finally {
      setLoading(false);
    }
  }, [apiClient, mode]);

  const loadMessages = useCallback(
    async (conv: Conversation) => {
      setLoading(true);
      setError(null);
      try {
        const list = await apiClient.listMessages(conv.id);
        setMessages(list);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load messages.');
      } finally {
        setLoading(false);
      }
    },
    [apiClient]
  );

  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  const handleOpen = (conv: Conversation) => {
    setSelected(conv);
    void loadMessages(conv);
  };

  const handleSend = async () => {
    if (!selected || !draftMsg.trim()) return;
    setSending(true);
    try {
      await apiClient.sendMessage(selected.id, draftMsg.trim());
      setDraftMsg('');
      await loadMessages(selected);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Message could not be sent.');
    } finally {
      setSending(false);
    }
  };

  if (selected) {
    const visibleMessages = messages.filter((m) => !blockedUserIds.has(m.sender_user_id));
    return (
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={() => void loadMessages(selected)} />
        }
      >
        <SecondaryButton
          label="← Back to Inbox"
          compact
          onPress={() => {
            setSelected(null);
            setMessages([]);
          }}
          style={{ alignSelf: 'flex-start', marginBottom: spacing.md }}
        />
        <SectionHeader
          title={selected.subject ?? 'Conversation'}
          subtitle="Participant-isolated thread. Report abuse or block senders anytime."
        />
        {error ? <Banner tone="error" title="Could not load messages" message={error} /> : null}
        {visibleMessages.length === 0 && !loading ? (
          <EmptyState title="No messages yet" message="Write the first message below." />
        ) : (
          visibleMessages.map((m) => {
            const isMine = user?.id === m.sender_user_id;
            return (
              <Card
                key={m.id}
                style={[styles.msgCard, isMine ? styles.msgMine : styles.msgOther]}
              >
                <Text style={styles.msgSender}>
                  {isMine ? 'You' : m.sender_name ?? 'Participant'} •{' '}
                  {m.created_at.slice(0, 16).replace('T', ' ')}
                </Text>
                <Text style={styles.msgBody}>{m.body}</Text>
                {!isMine ? (
                  <View style={styles.msgSafety}>
                    <GhostDangerButton label="Report" onPress={() => setReportTarget(m)} />
                    <GhostDangerButton
                      label="Block User"
                      onPress={() =>
                        setBlockTarget({
                          userId: m.sender_user_id,
                          label: m.sender_name ?? 'Message sender',
                        })
                      }
                    />
                  </View>
                ) : null}
              </Card>
            );
          })
        )}

        <TextField
          label="Reply"
          value={draftMsg}
          onChangeText={setDraftMsg}
          placeholder="Write your message..."
          multiline
        />
        <PrimaryButton label="Send Message" onPress={handleSend} loading={sending} large />

        {reportTarget ? (
          <ReportContentModal
            visible
            targetType="message"
            targetId={reportTarget.id}
            targetLabel="Reported message"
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

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadConversations} />}
    >
      <SectionHeader
        title="Messages"
        subtitle="Direct trade inquiries isolated strictly to conversation participants."
      />
      {mode !== 'live' ? (
        <EmptyState
          title="Offline Draft Mode"
          message="Connect and sign in to view or send messages."
        />
      ) : (
        <>
          {error ? <Banner tone="error" title="Could not load inbox" message={error} /> : null}
          {conversations.length === 0 && !loading ? (
            <EmptyState
              title="No conversations yet"
              message="Start an inquiry from a crop listing or respond to an open buyer RFQ."
            />
          ) : (
            conversations.map((c) => (
              <Card key={c.id}>
                <Text style={styles.cardTitle}>{c.subject ?? `Thread ${c.id.slice(0, 8)}`}</Text>
                <Text style={styles.meta}>
                  Created {c.created_at.slice(0, 10)}
                </Text>
                <SecondaryButton
                  label="Open Thread"
                  compact
                  onPress={() => handleOpen(c)}
                  style={{ marginTop: spacing.sm, alignSelf: 'flex-start' }}
                />
              </Card>
            ))
          )}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  cardTitle: { fontSize: typography.fontSize.md, fontWeight: typography.fontWeight.bold, color: colors.ink },
  meta: { fontSize: typography.fontSize.xs, color: colors.inkMuted, marginTop: 2 },
  msgCard: { borderRadius: radii.md },
  msgMine: { backgroundColor: colors.forestGreenMuted, borderColor: colors.successBorder },
  msgOther: { backgroundColor: colors.surfaceWhite },
  msgSender: { fontSize: typography.fontSize.xs, color: colors.inkMuted, marginBottom: 4 },
  msgBody: { fontSize: typography.fontSize.base, color: colors.ink, lineHeight: typography.lineHeight.base },
  msgSafety: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
});
