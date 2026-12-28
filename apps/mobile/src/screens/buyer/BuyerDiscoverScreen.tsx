import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { PublicListing } from '@ftw/api-client';
import { colors, spacing, typography } from '@ftw/ui-tokens';
import {
  Banner,
  Card,
  ChipSelector,
  EmptyState,
  GhostDangerButton,
  KeyValueRow,
  PrimaryButton,
  SecondaryButton,
  SectionHeader,
  StatusBadge,
  TextField,
} from '../../components/ui';
import { useApp } from '../../state/AppContext';
import { BlockUserModal, ReportContentModal } from '../shared/ReportBlockModals';

const CATEGORIES = [
  { value: '', label: 'All' },
  { value: 'fresh-fruits', label: 'Fruits' },
  { value: 'grains-rice', label: 'Grains' },
  { value: 'vegetables', label: 'Vegetables' },
  { value: 'spices', label: 'Spices' },
] as const;

export function BuyerDiscoverScreen(props: { onNavigateTab: (tab: string) => void }) {
  const { apiClient, mode, blockedUserIds, notify } = useApp();
  const [listings, setListings] = useState<PublicListing[]>([]);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reportTarget, setReportTarget] = useState<PublicListing | null>(null);
  const [blockTarget, setBlockTarget] = useState<{ userId: string; label: string } | null>(null);

  const loadListings = useCallback(async () => {
    if (mode !== 'live') {
      setListings([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.listListings({
        q: query.trim() || undefined,
        category: category || undefined,
        limit: 30,
      });
      setListings(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load listings.');
    } finally {
      setLoading(false);
    }
  }, [apiClient, category, mode, query]);

  useEffect(() => {
    void loadListings();
  }, [loadListings]);

  const startInquiry = async (listing: PublicListing) => {
    const qty = listing.available_quantity ?? listing.quantity_available ?? '—';
    const sellerOrgId = listing.seller_organization_id ?? listing.organization_id;
    if (!listing.seller_user_id && !sellerOrgId) {
      props.onNavigateTab('messages');
      return;
    }
    try {
      await apiClient.createConversation({
        participant_user_id: listing.seller_user_id,
        participant_org_id: listing.seller_user_id ? undefined : sellerOrgId,
        subject: `Inquiry: ${listing.title}`,
        listing_id: listing.id,
        initial_message: `Hello, I am interested in "${listing.title}" (${qty} ${listing.unit}).`,
      });
      notify('success', 'Conversation started in Messages.');
      props.onNavigateTab('messages');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to start inquiry.');
    }
  };

  const visibleListings = listings.filter(
    (l) => !l.seller_user_id || !blockedUserIds.has(l.seller_user_id)
  );

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadListings} />}
    >
      <SectionHeader
        title="Discover Produce"
        subtitle="Moderated public crop listings from registered farms and FPOs."
      />

      {mode !== 'live' ? (
        <EmptyState
          title="Offline Draft Mode"
          message="No fake inventory is displayed. Connect and sign in to search moderated live listings."
        />
      ) : (
        <>
          <TextField
            label="Search crop or variety"
            value={query}
            onChangeText={setQuery}
            placeholder="e.g., banana, rice, turmeric"
          />
          <ChipSelector
            label="Category"
            options={[...CATEGORIES]}
            selected={category}
            onSelect={setCategory}
          />
          <SecondaryButton label="Apply Filters" onPress={() => void loadListings()} style={{ marginBottom: spacing.md }} />

          {error ? <Banner tone="error" title="Could not load listings" message={error} /> : null}

          {visibleListings.length === 0 && !loading ? (
            <EmptyState
              title="No listings found"
              message="Try clearing your search filter or post an RFQ in My Requests."
            />
          ) : (
            visibleListings.map((item) => (
              <Card key={item.id}>
                <View style={styles.rowBetween}>
                  <Text style={styles.cardTitle}>{item.title}</Text>
                  <StatusBadge label={item.moderation_status} tone="success" />
                </View>
                {item.is_synthetic ? (
                  <StatusBadge label="Synthetic fixture listing" tone="warning" style={{ marginBottom: spacing.xs }} />
                ) : null}
                <KeyValueRow
                  label="Crop / Grade"
                  value={`${item.crop_name}${item.grade ? ` • ${item.grade}` : ''}`}
                />
                <KeyValueRow
                  label="Available"
                  value={`${item.available_quantity ?? item.quantity_available ?? '—'} ${item.unit}`}
                />
                {item.price_per_unit ? (
                  <KeyValueRow
                    label="Indicative price"
                    value={`${item.price_per_unit} ${item.currency_code} / ${item.unit}`}
                  />
                ) : null}
                {item.origin_region || item.origin_country ? (
                  <KeyValueRow
                    label="Origin"
                    value={[item.origin_region, item.origin_country].filter(Boolean).join(', ')}
                  />
                ) : null}
                <View style={styles.actions}>
                  <PrimaryButton label="Inquire" onPress={() => void startInquiry(item)} />
                  <GhostDangerButton label="Report Listing" onPress={() => setReportTarget(item)} />
                  {item.seller_user_id ? (
                    <GhostDangerButton
                      label="Block Seller"
                      onPress={() =>
                        setBlockTarget({
                          userId: item.seller_user_id!,
                          label: item.seller_name ?? item.title,
                        })
                      }
                    />
                  ) : null}
                </View>
              </Card>
            ))
          )}
        </>
      )}

      {reportTarget ? (
        <ReportContentModal
          visible
          targetType="listing"
          targetId={reportTarget.id}
          targetLabel={reportTarget.title}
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

const styles = StyleSheet.create({
  container: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  cardTitle: {
    fontSize: typography.fontSize.md,
    fontWeight: typography.fontWeight.bold,
    color: colors.ink,
    flex: 1,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.md,
    alignItems: 'center',
  },
});
